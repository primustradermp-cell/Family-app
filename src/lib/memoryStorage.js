import * as tus from 'tus-js-client';
import { supabase } from './supabase';

export const MEMORIES_BUCKET = 'family-memories';

// Files >= 6 MB automatically use Supabase TUS resumable chunked uploads
const TUS_THRESHOLD_BYTES = 6 * 1024 * 1024;
const TUS_CHUNK_SIZE = 6 * 1024 * 1024;

// Default UI safety cap (configurable via VITE_MAX_MEMORY_UPLOAD_MB;
// note Supabase Free tier enforces 50 MB max per file at the Storage server)
const CONFIGURED_MAX_MB = Number(import.meta.env.VITE_MAX_MEMORY_UPLOAD_MB) || 2048;
export const MAX_MEMORY_UPLOAD_BYTES = CONFIGURED_MAX_MB * 1024 * 1024;

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();

export function generateMemoryId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Preserves the original filename and extension while removing unsafe path characters.
 */
export function sanitizeStorageFilename(originalFilename = 'memory') {
  const base = originalFilename.split(/[/\\]/).pop() || 'memory';
  const cleaned = base
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^_+/, '')
    .slice(0, 120);
  return cleaned || 'memory';
}

/**
 * Constructs deterministic private storage path: HOUSEHOLD_UUID/MEMORY_UUID/FILENAME
 */
export function buildOriginalStoragePath(householdId, memoryId, originalFilename) {
  if (!UUID_REGEX.test(householdId) || !UUID_REGEX.test(memoryId)) {
    throw new Error('Invalid household or memory identifier.');
  }
  const safeName = sanitizeStorageFilename(originalFilename);
  return `${householdId}/${memoryId}/${safeName}`;
}

export function buildThumbnailStoragePath(householdId, memoryId, ext = 'webp') {
  if (!UUID_REGEX.test(householdId) || !UUID_REGEX.test(memoryId)) {
    throw new Error('Invalid household or memory identifier.');
  }
  const safeExt = ext === 'jpg' ? 'jpg' : 'webp';
  return `${householdId}/${memoryId}/thumbnail.${safeExt}`;
}

/**
 * Safety gate validator: ensures a storage path strictly belongs to the verified household & memory.
 */
export function isValidMemoryPath(storagePath, householdId, memoryId) {
  if (!storagePath || !UUID_REGEX.test(householdId) || !UUID_REGEX.test(memoryId)) {
    return false;
  }
  if (storagePath.includes('..') || storagePath.startsWith('/')) {
    return false;
  }
  return storagePath.startsWith(`${householdId}/${memoryId}/`);
}

function getTusEndpoint() {
  try {
    const parsed = new URL(SUPABASE_URL);
    // Supabase recommends the direct storage hostname for TUS resumable uploads
    const storageHost = parsed.hostname.endsWith('.supabase.co')
      ? parsed.hostname.replace('.supabase.co', '.storage.supabase.co')
      : parsed.hostname;
    return `${parsed.protocol}//${storageHost}/storage/v1/upload/resumable`;
  } catch {
    return `${SUPABASE_URL}/storage/v1/upload/resumable`;
  }
}

async function getFreshAccessToken() {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.auth.getSession();
  if (error || !data?.session?.access_token) {
    throw new Error('Your sign-in session expired. Please sign in again.');
  }
  return data.session.access_token;
}

function friendlyUploadError(status, responseText) {
  if (status === 413 || /exceeded the maximum allowed size|payload too large/i.test(responseText || '')) {
    return new Error(
      'This file exceeds your Supabase Storage file size limit (50 MB on Supabase Free tier; upgrade to Supabase Pro for large 4K videos up to 50 GB).'
    );
  }
  if (status === 401 || status === 403) {
    return new Error('Permission denied for private household storage. Please check your sign-in.');
  }
  if (status === 404 || /bucket not found/i.test(responseText || '')) {
    return new Error('The private family-memories storage bucket has not been created yet.');
  }
  return new Error(responseText || `Upload failed (HTTP ${status || 'network error'}).`);
}

function uploadViaXhr({ file, storagePath, mimeType, accessToken, onProgress }) {
  return new Promise((resolve, reject) => {
    const encodedPath = storagePath
      .split('/')
      .map((seg) => encodeURIComponent(seg))
      .join('/');

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${SUPABASE_URL}/storage/v1/object/${MEMORIES_BUCKET}/${encodedPath}`);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
    xhr.setRequestHeader('Content-Type', mimeType || 'application/octet-stream');
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('cache-control', '3600');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct, event.loaded, event.total);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100, file.size, file.size);
        resolve();
      } else if (xhr.status === 409) {
        // Object already exists at deterministic path (safe idempotent retry)
        onProgress?.(100, file.size, file.size);
        resolve();
      } else {
        reject(friendlyUploadError(xhr.status, xhr.responseText));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Network error while uploading. Please check your connection and retry.'));
    };

    xhr.onabort = () => {
      reject(new Error('Upload was interrupted.'));
    };

    // Send raw, untouched File bytes directly — zero compression or conversion
    xhr.send(file);
  });
}

function uploadViaTus({ file, storagePath, mimeType, accessToken, onProgress }) {
  return new Promise((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint: getTusEndpoint(),
      retryDelays: [0, 3000, 5000, 10000, 20000],
      headers: {
        authorization: `Bearer ${accessToken}`,
        apikey: SUPABASE_ANON_KEY,
        'x-upsert': 'false',
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      metadata: {
        bucketName: MEMORIES_BUCKET,
        objectName: storagePath,
        contentType: mimeType || 'application/octet-stream',
        cacheControl: '3600',
      },
      chunkSize: TUS_CHUNK_SIZE,
      onError: (err) => {
        const status = err?.originalResponse?.getStatus?.() || 0;
        const body = err?.originalResponse?.getBody?.() || err?.message || '';
        if (status === 409) {
          onProgress?.(100, file.size, file.size);
          resolve();
          return;
        }
        reject(friendlyUploadError(status, body));
      },
      onProgress: (bytesUploaded, bytesTotal) => {
        if (bytesTotal > 0 && typeof onProgress === 'function') {
          const pct = Math.min(99, Math.round((bytesUploaded / bytesTotal) * 100));
          onProgress(pct, bytesUploaded, bytesTotal);
        }
      },
      onSuccess: () => {
        onProgress?.(100, file.size, file.size);
        resolve();
      },
    });

    // Resume interrupted uploads automatically where browser storage supports it
    upload
      .findPreviousUploads()
      .then((previousUploads) => {
        if (previousUploads.length > 0) {
          upload.resumeFromPreviousUpload(previousUploads[0]);
        }
        upload.start();
      })
      .catch(() => {
        upload.start();
      });
  });
}

/**
 * Uploads the ORIGINAL untouched photo or video bytes directly to private Supabase Storage.
 * Uses TUS resumable chunked uploads for large files (>= 6 MB) and XHR progress for smaller files.
 */
export async function uploadOriginalMemoryFile({
  file,
  householdId,
  memoryId,
  storagePath,
  mimeType,
  onProgress,
}) {
  if (!isValidMemoryPath(storagePath, householdId, memoryId)) {
    throw new Error('Blocked unsafe storage path.');
  }
  if (file.size > MAX_MEMORY_UPLOAD_BYTES) {
    throw new Error(`File exceeds the configured maximum upload size (${CONFIGURED_MAX_MB} MB).`);
  }

  const accessToken = await getFreshAccessToken();

  if (file.size >= TUS_THRESHOLD_BYTES) {
    return uploadViaTus({ file, storagePath, mimeType, accessToken, onProgress });
  }
  return uploadViaXhr({ file, storagePath, mimeType, accessToken, onProgress });
}

/**
 * Uploads a SEPARATE lightweight thumbnail/poster derivative.
 * Never replaces the original file; failures are swallowed gracefully so original upload succeeds.
 */
export async function uploadSeparateThumbnail({
  blob,
  contentType,
  householdId,
  memoryId,
  thumbnailPath,
}) {
  if (!supabase || !blob || !isValidMemoryPath(thumbnailPath, householdId, memoryId)) {
    return null;
  }

  const { error } = await supabase.storage
    .from(MEMORIES_BUCKET)
    .upload(thumbnailPath, blob, {
      contentType: contentType || 'image/webp',
      cacheControl: '3600',
      upsert: true,
    });

  if (error) return null;
  return thumbnailPath;
}

/**
 * Safety-gated short-lived signed URL for an ORIGINAL full-resolution photo or video.
 * Never uses getPublicUrl() and never accepts arbitrary browser paths.
 */
export async function createValidatedOriginalSignedUrl(
  memory,
  householdId,
  expiresInSeconds = 60
) {
  if (!supabase || !memory || !householdId) {
    throw new Error('Authorised household session required.');
  }
  if (memory.household_id !== householdId) {
    throw new Error('Access denied: memory does not belong to your household.');
  }
  if (!isValidMemoryPath(memory.storage_path, householdId, memory.id)) {
    throw new Error('Access denied: invalid storage path.');
  }

  // Confirm active auth session before signing
  await getFreshAccessToken();

  const { data, error } = await supabase.storage
    .from(MEMORIES_BUCKET)
    .createSignedUrl(memory.storage_path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(error?.message || 'Unable to generate secure media link.');
  }

  return data.signedUrl;
}

/**
 * Batch-signs private grid thumbnail URLs only (never downloads 4K videos for grid browsing).
 */
export async function createValidatedThumbnailUrlMap(
  memories,
  householdId,
  expiresInSeconds = 300
) {
  if (!supabase || !householdId || !memories?.length) {
    return new Map();
  }

  const pathsToSign = [];
  const memoryIdByPath = new Map();

  for (const memory of memories) {
    if (memory.household_id !== householdId) continue;

    if (
      memory.thumbnail_path &&
      isValidMemoryPath(memory.thumbnail_path, householdId, memory.id)
    ) {
      pathsToSign.push(memory.thumbnail_path);
      memoryIdByPath.set(memory.thumbnail_path, memory.id);
    } else if (
      memory.media_type === 'image' &&
      memory.file_size <= 8 * 1024 * 1024 &&
      isValidMemoryPath(memory.storage_path, householdId, memory.id)
    ) {
      // Lightweight fallback for small browser-displayable images uploaded without a separate thumbnail
      pathsToSign.push(memory.storage_path);
      memoryIdByPath.set(memory.storage_path, memory.id);
    }
  }

  if (!pathsToSign.length) return new Map();

  const { data, error } = await supabase.storage
    .from(MEMORIES_BUCKET)
    .createSignedUrls(pathsToSign, expiresInSeconds);

  if (error || !data) return new Map();

  const urlByMemoryId = new Map();
  for (const item of data) {
    const memoryId = memoryIdByPath.get(item.path);
    if (memoryId && item.signedUrl) {
      urlByMemoryId.set(memoryId, item.signedUrl);
    }
  }
  return urlByMemoryId;
}

/**
 * Downloads the exact ORIGINAL file (never thumbnail, never compressed) and opens the
 * iOS Share Sheet ("Save Image" / "Save Video") where supported, falling back to download.
 */
export async function saveOriginalMemoryToDevice(memory, householdId) {
  const signedUrl = await createValidatedOriginalSignedUrl(memory, householdId, 90);

  const response = await fetch(signedUrl);
  if (!response.ok) {
    throw new Error('Could not retrieve the original file from private storage.');
  }

  const blob = await response.blob();
  const filename = memory.original_filename || `family-memory`;
  const mimeType = memory.mime_type || blob.type || 'application/octet-stream';

  // Prefer native Web Share API with File on iOS Safari & installed PWAs
  try {
    if (typeof File !== 'undefined' && typeof navigator?.share === 'function') {
      const shareFile = new File([blob], filename, { type: mimeType });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [shareFile] })) {
        await navigator.share({
          files: [shareFile],
          title: memory.caption || filename,
        });
        return { method: 'share' };
      }
    }
  } catch (err) {
    // User cancelling the iOS share sheet is not an error
    if (err?.name === 'AbortError') {
      return { method: 'cancelled' };
    }
    // Otherwise fall through to direct browser download
  }

  // Standard direct file download fallback (Desktop & non-file-share browsers)
  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
  return { method: 'download' };
}
