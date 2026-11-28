/**
 * User-scoped instant preview cache for Family Hub.
 * Caches ONLY lightweight UI metadata + hero banner / grid thumbnail blobs
 * so cold launches on iPhone paint immediately without waiting on network waterfalls.
 * Never caches original 4K videos, and wipes completely on sign-out or revoked access.
 */

const META_PREFIX = 'family-hub-cache-v1:';
const MEDIA_CACHE_NAME = 'family-hub-previews-v1';
const MAX_CACHED_BLOB_BYTES = 1.5 * 1024 * 1024; // Only cache lightweight previews (<= 1.5 MB)

function toCacheRequestUrl(householdId, path) {
  return `https://preview-cache.familyhub.local/${encodeURIComponent(
    householdId
  )}/${encodeURIComponent(path)}`;
}

export function readCachedJson(key) {
  try {
    const raw = localStorage.getItem(`${META_PREFIX}${key}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function writeCachedJson(key, value) {
  try {
    localStorage.setItem(`${META_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Ignore quota errors in private browsing
  }
}

/**
 * Retrieves a locally cached preview image as an object URL (instant, <10ms).
 */
export async function getCachedPreviewObjectUrl(householdId, path) {
  if (typeof caches === 'undefined' || !householdId || !path) return null;
  try {
    const cache = await caches.open(MEDIA_CACHE_NAME);
    const match = await cache.match(toCacheRequestUrl(householdId, path));
    if (!match) return null;
    const blob = await match.blob();
    if (!blob || blob.size === 0) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

/**
 * Fetches a lightweight preview image from its signed URL and stores the blob
 * locally in the Cache API keyed by householdId + storagePath (survives signed URL expiry).
 */
export async function warmPreviewCache(householdId, path, signedUrl) {
  if (typeof caches === 'undefined' || !householdId || !path || !signedUrl) return;
  try {
    const cache = await caches.open(MEDIA_CACHE_NAME);
    const cacheKey = toCacheRequestUrl(householdId, path);

    const existing = await cache.match(cacheKey);
    if (existing) return;

    const response = await fetch(signedUrl);
    if (!response.ok) return;

    const contentType = response.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return;

    const blob = await response.blob();
    if (!blob || blob.size === 0 || blob.size > MAX_CACHED_BLOB_BYTES) return;

    await cache.put(
      cacheKey,
      new Response(blob, {
        headers: { 'Content-Type': contentType || 'image/jpeg' },
      })
    );
  } catch {
    // Best-effort cache warm; never interrupts normal display
  }
}

/**
 * Removes a single cached preview when a photo/memory is deleted.
 */
export async function evictCachedPreview(householdId, path) {
  if (typeof caches === 'undefined' || !householdId || !path) return;
  try {
    const cache = await caches.open(MEDIA_CACHE_NAME);
    await cache.delete(toCacheRequestUrl(householdId, path));
  } catch {
    // Ignore
  }
}

/**
 * Wipes all cached metadata and preview image blobs (called on sign-out or revoked access).
 */
export async function clearInstantCache() {
  try {
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(META_PREFIX)) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      localStorage.removeItem(k);
    }
  } catch {
    // Ignore
  }

  if (typeof caches !== 'undefined') {
    try {
      await caches.delete(MEDIA_CACHE_NAME);
    } catch {
      // Ignore
    }
  }
}
