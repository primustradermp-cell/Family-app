import { supabase } from './supabase';

export const MEMORIES_BUCKET = 'family-memories';

// Single PUT upload to Cloudflare R2 supports up to 5 GiB (5,000 MB)
const CONFIGURED_MAX_MB = Number(import.meta.env.VITE_MAX_MEMORY_UPLOAD_MB) || 4096;
export const MAX_MEMORY_UPLOAD_BYTES = CONFIGURED_MAX_MB * 1024 * 1024;

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
const R2_EDGE_FUNCTION_URL = `${SUPABASE_URL}/functions/v1/r2-memories`;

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

async function getFreshAccessToken() {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.auth.getSession();
  if (error || !data?.session?.access_token) {
    throw new Error('Your sign-in session expired. Please sign in again.');
  }
  return data.session.access_token;
}

/**
 * Calls the private `r2-memories` Supabase Edge Function using the user's own JWT.
 */
async function callR2Signer(payload) {
  const accessToken = await getFreshAccessToken();

  let response;
  try {
    response = await fetch(R2_EDGE_FUNCTION_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new Error(
      'Could not reach the r2-memories Edge Function. Make sure it is deployed in Supabase.'
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(
        'Deploy the r2-memories Edge Function in Supabase to enable Cloudflare R2 storage.'
      );
    }
    throw new Error(
      data?.error || `Storage authorisation failed (HTTP ${response.status}).`
    );
  }

  return data;
}

function putFileToPresignedUrl({ fileOrBlob, signedUrl, mimeType, onProgress }) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', signedUrl);
    xhr.setRequestHeader('Content-Type', mimeType || 'application/octet-stream');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct, event.loaded, event.total);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100, fileOrBlob.size, fileOrBlob.size);
        resolve();
      } else {
        reject(
          new Error(
            xhr.status === 403
              ? 'Cloudflare R2 rejected the upload signature. Double-check your R2 keys and bucket name.'
              : `Cloudflare R2 upload failed (HTTP ${xhr.status}).`
          )
        );
      }
    };

    xhr.onerror = () => {
      reject(
        new Error(
          'Upload blocked or connection lost. Check your internet connection and R2 CORS settings.'
        )
      );
    };

    xhr.onabort = () => {
      reject(new Error('Upload was interrupted.'));
    };

    // Send raw, untouched File bytes directly — zero compression or re-encoding
    xhr.send(fileOrBlob);
  });
}

/**
 * Uploads the ORIGINAL untouched photo or 4K video bytes directly to private Cloudflare R2.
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
    throw new Error(`File exceeds the maximum upload size (${CONFIGURED_MAX_MB} MB).`);
  }

  const { signedUrl } = await callR2Signer({
    action: 'sign-put',
    householdId,
    memoryId,
    storagePath,
  });

  if (!signedUrl) {
    throw new Error('Could not obtain a secure upload URL.');
  }

  return putFileToPresignedUrl({
    fileOrBlob: file,
    signedUrl,
    mimeType,
    onProgress,
  });
}

/**
 * Uploads a SEPARATE lightweight thumbnail/poster derivative to private Cloudflare R2.
 * Never replaces the original file; failures are swallowed gracefully so original upload succeeds.
 */
export async function uploadSeparateThumbnail({
  blob,
  contentType,
  householdId,
  memoryId,
  thumbnailPath,
}) {
  if (!blob || !isValidMemoryPath(thumbnailPath, householdId, memoryId)) {
    return null;
  }

  try {
    const { signedUrl } = await callR2Signer({
      action: 'sign-put',
      householdId,
      memoryId,
      storagePath: thumbnailPath,
    });
    if (!signedUrl) return null;

    await putFileToPresignedUrl({
      fileOrBlob: blob,
      signedUrl,
      mimeType: contentType || 'image/webp',
    });
    return thumbnailPath;
  } catch {
    return null;
  }
}

/**
 * Safety-gated short-lived (60s) presigned R2 URL for an ORIGINAL full-resolution photo or video.
 * Server verifies household membership AND database record before signing.
 */
export async function createValidatedOriginalSignedUrl(
  memory,
  householdId,
  expiresInSeconds = 60
) {
  if (!memory || !householdId) {
    throw new Error('Authorised household session required.');
  }
  if (memory.household_id !== householdId) {
    throw new Error('Access denied: memory does not belong to your household.');
  }
  if (!isValidMemoryPath(memory.storage_path, householdId, memory.id)) {
    throw new Error('Access denied: invalid storage path.');
  }

  const { signedUrl } = await callR2Signer({
    action: 'sign-get',
    householdId,
    memoryId: memory.id,
    storagePath: memory.storage_path,
    expiresIn: expiresInSeconds,
  });

  if (!signedUrl) {
    throw new Error('Unable to generate secure media link.');
  }

  return signedUrl;
}

/**
 * Batch-signs private grid thumbnail URLs from Cloudflare R2 in a single verified request.
 */
export async function createValidatedThumbnailUrlMap(
  memories,
  householdId,
  expiresInSeconds = 300
) {
  if (!householdId || !memories?.length) {
    return new Map();
  }

  const memoryIds = memories
    .filter((m) => m.household_id === householdId && m.id)
    .map((m) => m.id);

  if (!memoryIds.length) return new Map();

  try {
    const { urls } = await callR2Signer({
      action: 'sign-get-batch',
      householdId,
      memoryIds,
      expiresIn: expiresInSeconds,
    });

    const map = new Map();
    if (urls && typeof urls === 'object') {
      for (const [id, url] of Object.entries(urls)) {
        if (url) map.set(id, url);
      }
    }
    return map;
  } catch {
    return new Map();
  }
}

/**
 * Downloads the exact ORIGINAL untouched file from Cloudflare R2 and opens the
 * iOS Share Sheet ("Save Image" / "Save Video") where supported, falling back to download.
 */
export async function saveOriginalMemoryToDevice(memory, householdId) {
  const signedUrl = await createValidatedOriginalSignedUrl(memory, householdId, 90);

  const response = await fetch(signedUrl);
  if (!response.ok) {
    throw new Error('Could not retrieve the original file from private storage.');
  }

  const blob = await response.blob();
  const filename = memory.original_filename || 'family-memory';
  const mimeType = memory.mime_type || blob.type || 'application/octet-stream';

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
    if (err?.name === 'AbortError') {
      return { method: 'cancelled' };
    }
  }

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

/**
 * Quietly asks the private r2-memories Edge Function to purge memories
 * soft-deleted more than 5 days ago from both Supabase and Cloudflare R2.
 */
export async function purgeExpiredRemovedMemories(householdId) {
  if (!householdId || !UUID_REGEX.test(householdId)) return { purgedCount: 0 };
  try {
    const result = await callR2Signer({
      action: 'purge-expired',
      householdId,
    });
    return { purgedCount: result?.purgedCount || 0 };
  } catch {
    return { purgedCount: 0 };
  }
}
