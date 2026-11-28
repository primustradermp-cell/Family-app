import { toDateKey } from './dates';

export const PRESET_ALBUMS = [
  'Kids',
  'Holidays',
  'Everyday',
  'Family',
  'Special Moments',
];

const IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'heic',
  'heif',
  'webp',
  'gif',
  'avif',
  'dng',
  'tif',
  'tiff',
]);

const VIDEO_EXTENSIONS = new Set([
  'mov',
  'mp4',
  'm4v',
  'webm',
  '3gp',
  'mkv',
]);

const EXTENSION_MIME_FALLBACK = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  heif: 'image/heif',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  dng: 'image/x-adobe-dng',
  tif: 'image/tiff',
  tiff: 'image/tiff',
  mov: 'video/quicktime',
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  webm: 'video/webm',
  '3gp': 'video/3gpp',
  mkv: 'video/x-matroska',
};

export function getFileExtension(filename = '') {
  const parts = filename.split('.');
  if (parts.length < 2) return '';
  return parts.pop().toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Validates whether a File is a supported photo or video and preserves its true MIME type.
 */
export function detectMediaInfo(file) {
  if (!file) return null;
  const ext = getFileExtension(file.name);
  const rawType = (file.type || '').toLowerCase().trim();

  if (rawType.startsWith('image/') || IMAGE_EXTENSIONS.has(ext)) {
    return {
      mediaType: 'image',
      extension: ext || 'jpg',
      mimeType: rawType || EXTENSION_MIME_FALLBACK[ext] || 'image/jpeg',
    };
  }

  if (rawType.startsWith('video/') || VIDEO_EXTENSIONS.has(ext)) {
    return {
      mediaType: 'video',
      extension: ext || 'mp4',
      mimeType: rawType || EXTENSION_MIME_FALLBACK[ext] || 'video/mp4',
    };
  }

  return null;
}

/**
 * Lightweight, read-only JPEG EXIF DateTimeOriginal parser.
 * Reads only the first 128 KB slice so large files are never loaded into memory,
 * and NEVER modifies the original File.
 */
async function extractJpegExifDate(file) {
  try {
    const slice = file.slice(0, 131072);
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return null;
    }

    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      // APP1 EXIF segment
      if (marker === 0xffe1) {
        const segmentLength = view.getUint16(offset, false);
        const exifHeaderOffset = offset + 2;
        if (exifHeaderOffset + 6 > view.byteLength) return null;

        const isExif =
          view.getUint32(exifHeaderOffset, false) === 0x45786966 &&
          view.getUint16(exifHeaderOffset + 4, false) === 0x0000;

        if (!isExif) {
          offset += segmentLength;
          continue;
        }

        const tiffStart = exifHeaderOffset + 6;
        const littleEndian = view.getUint16(tiffStart, false) === 0x4949;
        const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
        const ifd0 = tiffStart + firstIfdOffset;

        const readAscii = (start, count) => {
          if (start < 0 || start + count > view.byteLength) return null;
          let out = '';
          for (let i = 0; i < count; i++) {
            const code = view.getUint8(start + i);
            if (code === 0) break;
            out += String.fromCharCode(code);
          }
          return out.trim();
        };

        const parseExifDateString = (raw) => {
          if (!raw) return null;
          const match = raw.match(/^(\d{4}):(\d{2}):(\d{2})/);
          if (!match) return null;
          const [, y, m, d] = match;
          const year = Number(y);
          if (year < 1990 || year > 2100) return null;
          return `${y}-${m}-${d}`;
        };

        const scanIfd = (ifdOffset) => {
          if (ifdOffset + 2 > view.byteLength) return { date: null, exifSubIfd: null };
          const entries = view.getUint16(ifdOffset, littleEndian);
          let foundDate = null;
          let exifSubIfd = null;

          for (let i = 0; i < entries; i++) {
            const entryOffset = ifdOffset + 2 + i * 12;
            if (entryOffset + 12 > view.byteLength) break;
            const tag = view.getUint16(entryOffset, littleEndian);
            const count = view.getUint32(entryOffset + 4, littleEndian);
            const valueOffset = view.getUint32(entryOffset + 8, littleEndian);

            if (tag === 0x8769) {
              exifSubIfd = tiffStart + valueOffset;
            } else if (tag === 0x9003 || tag === 0x9004 || tag === 0x0132) {
              const str = readAscii(tiffStart + valueOffset, Math.min(count, 32));
              const parsed = parseExifDateString(str);
              if (parsed && (!foundDate || tag === 0x9003)) {
                foundDate = parsed;
              }
            }
          }

          return { date: foundDate, exifSubIfd };
        };

        const rootResult = scanIfd(ifd0);
        if (rootResult.exifSubIfd) {
          const subResult = scanIfd(rootResult.exifSubIfd);
          if (subResult.date) return subResult.date;
        }
        if (rootResult.date) return rootResult.date;
        return null;
      }

      if ((marker & 0xff00) !== 0xff00) break;
      const size = view.getUint16(offset, false);
      if (size < 2) break;
      offset += size;
    }
  } catch {
    return null;
  }
  return null;
}

function probeImageDimensions(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const dims = {
        width: img.naturalWidth || null,
        height: img.naturalHeight || null,
      };
      URL.revokeObjectURL(url);
      resolve(dims);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({ width: null, height: null });
    };
    img.src = url;
  });
}

function probeVideoMetadata(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve(result);
    };

    const timeout = setTimeout(
      () => finish({ width: null, height: null, durationSeconds: null }),
      6000
    );

    video.onloadedmetadata = () => {
      clearTimeout(timeout);
      const duration =
        Number.isFinite(video.duration) && video.duration > 0
          ? Math.round(video.duration * 10) / 10
          : null;
      finish({
        width: video.videoWidth || null,
        height: video.videoHeight || null,
        durationSeconds: duration,
      });
    };

    video.onerror = () => {
      clearTimeout(timeout);
      finish({ width: null, height: null, durationSeconds: null });
    };

    video.src = url;
  });
}

/**
 * Extracts read-only metadata without touching the original File bytes.
 */
export async function extractOriginalMetadata(file, mediaType) {
  let captureDate = null;

  if (mediaType === 'image') {
    const ext = getFileExtension(file.name);
    if (ext === 'jpg' || ext === 'jpeg' || file.type === 'image/jpeg') {
      captureDate = await extractJpegExifDate(file);
    }
  }

  if (!captureDate && file.lastModified) {
    const modifiedDate = new Date(file.lastModified);
    if (!Number.isNaN(modifiedDate.getTime()) && modifiedDate.getFullYear() >= 2000) {
      captureDate = toDateKey(modifiedDate);
    }
  }

  if (mediaType === 'image') {
    const { width, height } = await probeImageDimensions(file);
    return { captureDate, width, height, durationSeconds: null };
  }

  const { width, height, durationSeconds } = await probeVideoMetadata(file);
  return { captureDate, width, height, durationSeconds };
}

/**
 * Generates a SEPARATE lightweight thumbnail/poster blob for grid browsing ONLY.
 * NEVER modifies, replaces, or degrades the original File.
 * Returns null gracefully if the browser cannot decode the format (e.g. HEIC on desktop).
 */
export async function generateSeparateThumbnailBlob(file, mediaType) {
  const MAX_THUMB = 520;

  if (mediaType === 'image') {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        try {
          const w = img.naturalWidth;
          const h = img.naturalHeight;
          if (!w || !h) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          const scale = Math.min(1, MAX_THUMB / Math.max(w, h));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(w * scale));
          canvas.height = Math.max(1, Math.round(h * scale));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(url);
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);

          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve({ blob, ext: 'webp', contentType: 'image/webp' });
              } else {
                canvas.toBlob(
                  (jpgBlob) =>
                    resolve(
                      jpgBlob ? { blob: jpgBlob, ext: 'jpg', contentType: 'image/jpeg' } : null
                    ),
                  'image/jpeg',
                  0.78
                );
              }
            },
            'image/webp',
            0.78
          );
        } catch {
          URL.revokeObjectURL(url);
          resolve(null);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }

  // Video poster frame capture
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      resolve(result);
    };

    const timeout = setTimeout(() => finish(null), 7000);

    video.onloadedmetadata = () => {
      const targetTime =
        Number.isFinite(video.duration) && video.duration > 0.4
          ? Math.min(0.8, video.duration / 4)
          : 0.05;
      try {
        video.currentTime = targetTime;
      } catch {
        clearTimeout(timeout);
        finish(null);
      }
    };

    video.onseeked = () => {
      clearTimeout(timeout);
      try {
        const w = video.videoWidth;
        const h = video.videoHeight;
        if (!w || !h) {
          finish(null);
          return;
        }
        const scale = Math.min(1, MAX_THUMB / Math.max(w, h));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(w * scale));
        canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(null);
          return;
        }
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(
          (blob) => {
            if (blob) {
              finish({ blob, ext: 'webp', contentType: 'image/webp' });
            } else {
              canvas.toBlob(
                (jpgBlob) =>
                  finish(
                    jpgBlob ? { blob: jpgBlob, ext: 'jpg', contentType: 'image/jpeg' } : null
                  ),
                'image/jpeg',
                0.78
              );
            }
          },
          'image/webp',
          0.78
        );
      } catch {
        finish(null);
      }
    };

    video.onerror = () => {
      clearTimeout(timeout);
      finish(null);
    };

    video.src = url;
  });
}

export function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return '';
  const total = Math.round(seconds);
  const mins = Math.floor(total / 60);
  const secs = String(total % 60).padStart(2, '0');
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = String(mins % 60).padStart(2, '0');
    return `${hrs}:${remMins}:${secs}`;
  }
  return `${mins}:${secs}`;
}

export function formatResolutionTag(width, height, mediaType) {
  if (!width || !height) return '';
  const longEdge = Math.max(width, height);
  const shortEdge = Math.min(width, height);

  if (mediaType === 'video') {
    if (longEdge >= 3800 || shortEdge >= 2100) return '4K';
    if (shortEdge >= 1080) return '1080p';
    if (shortEdge >= 720) return '720p';
    return `${width}×${height}`;
  }

  const mp = (width * height) / 1_000_000;
  if (mp >= 1) return `${Math.round(mp)} MP`;
  return `${width}×${height}`;
}
