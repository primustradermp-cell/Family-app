import { useCallback, useEffect, useRef, useState } from 'react';
import {
  evictCachedPreview,
  getCachedPreviewObjectUrl,
  readCachedJson,
  warmPreviewCache,
  writeCachedJson,
} from '../lib/instantCache';
import { supabase } from '../lib/supabase';

const BUCKET = 'household-photos';
const SIGNED_URL_TTL_SECONDS = 3600; // 1 hour
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.82;
const MAX_RAW_BYTES = 10 * 1024 * 1024; // 10 MB

function generateFileId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Resizes & compresses camera-roll photos client-side into a crisp, lightweight JPEG.
 * Falls back cleanly to the original file if the browser cannot decode onto canvas.
 */
async function compressImageForBanner(file) {
  try {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = objectUrl;
      });

      const { naturalWidth: w, naturalHeight: h } = img;
      if (!w || !h) return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };

      const scale = Math.min(1, MAX_DIMENSION / Math.max(w, h));
      const targetW = Math.max(1, Math.round(w * scale));
      const targetH = Math.max(1, Math.round(h * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };

      ctx.drawImage(img, 0, 0, targetW, targetH);

      const blob = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', JPEG_QUALITY)
      );

      if (!blob) {
        return { blob: file, ext: 'jpg', contentType: file.type || 'image/jpeg' };
      }

      return { blob, ext: 'jpg', contentType: 'image/jpeg' };
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  } catch {
    const ext = file.name?.split('.').pop()?.toLowerCase() || 'jpg';
    return { blob: file, ext, contentType: file.type || 'image/jpeg' };
  }
}

export function usePhotos(householdId, userId) {
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [uploading, setUploading] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [error, setError] = useState(null);
  const mountedRef = useRef(true);
  const localUrlMapRef = useRef(new Map());

  useEffect(() => {
    mountedRef.current = true;
    const urls = localUrlMapRef.current;
    return () => {
      mountedRef.current = false;
      for (const objUrl of urls.values()) {
        URL.revokeObjectURL(objUrl);
      }
      urls.clear();
    };
  }, []);

  // Hydrate hero banner immediately from local Cache API on cold open (<10ms)
  useEffect(() => {
    if (!householdId) return;
    let cancelled = false;

    const cachedRows = readCachedJson(`banner-photos:${householdId}`);
    if (!Array.isArray(cachedRows) || !cachedRows.length) return;

    Promise.all(
      cachedRows.map(async (row) => {
        let objUrl = localUrlMapRef.current.get(row.storage_path);
        if (!objUrl) {
          objUrl = await getCachedPreviewObjectUrl(householdId, row.storage_path);
          if (objUrl) localUrlMapRef.current.set(row.storage_path, objUrl);
        }
        return objUrl ? { ...row, signedUrl: objUrl } : null;
      })
    ).then((hydrated) => {
      if (cancelled || !mountedRef.current) return;
      const ready = hydrated.filter(Boolean);
      if (ready.length) {
        setPhotos((prev) => (prev.length ? prev : ready));
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [householdId]);

  const fetchPhotos = useCallback(
    async ({ silent = false } = {}) => {
      if (!supabase || !householdId) {
        setPhotos([]);
        setLoading(false);
        return;
      }

      if (!silent && !localUrlMapRef.current.size) setLoading(true);
      setError(null);

      try {
        const { data, error: fetchError } = await supabase
          .from('household_photos')
          .select('*')
          .eq('household_id', householdId)
          .order('created_at', { ascending: false });

        if (fetchError) {
          const msg = fetchError.message || '';
          if (
            fetchError.code === '42P01' ||
            fetchError.code === 'PGRST205' ||
            msg.includes('household_photos')
          ) {
            if (mountedRef.current) {
              setSetupRequired(true);
              setPhotos([]);
            }
            return;
          }
          throw fetchError;
        }

        if (!mountedRef.current) return;
        setSetupRequired(false);

        const rows = data ?? [];
        writeCachedJson(`banner-photos:${householdId}`, rows);

        if (!rows.length) {
          setPhotos([]);
          return;
        }

        const paths = rows.map((row) => row.storage_path);
        const { data: signedList, error: signError } = await supabase.storage
          .from(BUCKET)
          .createSignedUrls(paths, SIGNED_URL_TTL_SECONDS);

        if (signError) throw signError;
        if (!mountedRef.current) return;

        const urlByPath = new Map();
        for (const entry of signedList ?? []) {
          if (entry.path && entry.signedUrl) {
            urlByPath.set(entry.path, entry.signedUrl);
          }
        }

        const enriched = rows
          .map((row) => {
            const remoteUrl = urlByPath.get(row.storage_path) || null;
            const localUrl = localUrlMapRef.current.get(row.storage_path) || null;
            if (remoteUrl) {
              // Warm local preview cache in background for instant next app launch
              warmPreviewCache(householdId, row.storage_path, remoteUrl);
            }
            return {
              ...row,
              signedUrl: localUrl || remoteUrl,
            };
          })
          .filter((row) => Boolean(row.signedUrl));

        setPhotos(enriched);
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err?.message || 'Could not load family photos.');
      } finally {
        if (mountedRef.current && !silent) setLoading(false);
      }
    },
    [householdId]
  );

  useEffect(() => {
    if (!supabase || !householdId) {
      setPhotos([]);
      setLoading(false);
      return;
    }

    fetchPhotos();

    const channel = supabase
      .channel(`family-photos-${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'household_photos',
          filter: `household_id=eq.${householdId}`,
        },
        () => {
          fetchPhotos({ silent: true });
        }
      )
      .subscribe();

    // Refresh signed URLs quietly every 45 minutes or when tab returns to foreground
    const refreshTimer = setInterval(() => fetchPhotos({ silent: true }), 45 * 60 * 1000);
    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        fetchPhotos({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleResume);

    return () => {
      clearInterval(refreshTimer);
      document.removeEventListener('visibilitychange', handleResume);
      supabase.removeChannel(channel);
    };
  }, [householdId, fetchPhotos]);

  const uploadPhotos = useCallback(
    async (fileList, caption = '') => {
      if (!supabase || !householdId || !userId) {
        return { error: new Error('Not connected to your household.') };
      }
      if (setupRequired) {
        return {
          error: new Error(
            'Run supabase/add-family-photos.sql in Supabase first to enable private photo storage.'
          ),
        };
      }

      const files = Array.from(fileList || []).filter((f) => f && f.size > 0);
      if (!files.length) {
        return { error: new Error('Please choose at least one photo.') };
      }

      setUploading(true);
      let uploadedCount = 0;
      let lastError = null;
      const trimmedCaption = caption.trim() || null;

      try {
        for (const file of files) {
          const { blob, ext, contentType } = await compressImageForBanner(file);
          if (blob.size > MAX_RAW_BYTES) {
            lastError = new Error(`"${file.name}" is larger than 10 MB.`);
            continue;
          }

          const storagePath = `${householdId}/${generateFileId()}.${ext}`;
          const { error: uploadError } = await supabase.storage
            .from(BUCKET)
            .upload(storagePath, blob, {
              contentType,
              cacheControl: '3600',
              upsert: false,
            });

          if (uploadError) {
            lastError = uploadError;
            continue;
          }

          const { error: insertError } = await supabase
            .from('household_photos')
            .insert({
              household_id: householdId,
              storage_path: storagePath,
              caption: files.length === 1 ? trimmedCaption : trimmedCaption,
              created_by: userId,
            });

          if (insertError) {
            // Roll back uploaded storage object if DB insert fails
            await supabase.storage.from(BUCKET).remove([storagePath]);
            lastError = insertError;
            continue;
          }

          uploadedCount += 1;
        }

        if (uploadedCount > 0) {
          await fetchPhotos({ silent: true });
        }

        if (uploadedCount === 0 && lastError) {
          return { uploadedCount: 0, error: lastError };
        }
        return { uploadedCount, error: lastError };
      } finally {
        if (mountedRef.current) setUploading(false);
      }
    },
    [householdId, userId, setupRequired, fetchPhotos]
  );

  const updateCaption = useCallback(
    async (photoId, caption) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      const trimmed = caption.trim() || null;
      const { error: updateError } = await supabase
        .from('household_photos')
        .update({ caption: trimmed })
        .eq('id', photoId)
        .eq('household_id', householdId);

      if (updateError) {
        return { error: updateError };
      }

      if (mountedRef.current) {
        setPhotos((prev) =>
          prev.map((p) => (p.id === photoId ? { ...p, caption: trimmed } : p))
        );
      }
      return { error: null };
    },
    [householdId]
  );

  const deletePhoto = useCallback(
    async (photo) => {
      if (!supabase || !householdId || !photo) {
        return { error: new Error('Not connected to your household.') };
      }

      const { error: dbError } = await supabase
        .from('household_photos')
        .delete()
        .eq('id', photo.id)
        .eq('household_id', householdId);

      if (dbError) {
        return { error: dbError };
      }

      // Remove binary from private storage bucket and local preview cache
      await supabase.storage.from(BUCKET).remove([photo.storage_path]);
      await evictCachedPreview(householdId, photo.storage_path);
      const oldObjUrl = localUrlMapRef.current.get(photo.storage_path);
      if (oldObjUrl) {
        URL.revokeObjectURL(oldObjUrl);
        localUrlMapRef.current.delete(photo.storage_path);
      }

      if (mountedRef.current) {
        setPhotos((prev) => {
          const next = prev.filter((item) => item.id !== photo.id);
          writeCachedJson(
            `banner-photos:${householdId}`,
            next.map(({ signedUrl: _s, ...rest }) => rest)
          );
          return next;
        });
      }
      return { error: null };
    },
    [householdId]
  );

  return {
    photos,
    loading,
    uploading,
    setupRequired,
    error,
    refetch: fetchPhotos,
    uploadPhotos,
    updateCaption,
    deletePhoto,
  };
}
