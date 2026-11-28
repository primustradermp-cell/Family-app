import { useCallback, useRef, useState } from 'react';
import { getTodayKey } from '../lib/dates';
import {
  detectMediaInfo,
  extractOriginalMetadata,
  generateSeparateThumbnailBlob,
} from '../lib/mediaMetadata';
import {
  buildOriginalStoragePath,
  buildThumbnailStoragePath,
  generateMemoryId,
  MAX_MEMORY_UPLOAD_BYTES,
  uploadOriginalMemoryFile,
  uploadSeparateThumbnail,
} from '../lib/memoryStorage';
import { supabase } from '../lib/supabase';

export function useMemoryUpload({ householdId, userId, onMemorySaved }) {
  const [items, setItems] = useState([]);
  const fileMapRef = useRef(new Map());

  const updateItem = useCallback((memoryId, patch) => {
    setItems((prev) =>
      prev.map((item) => (item.id === memoryId ? { ...item, ...patch } : item))
    );
  }, []);

  const processSingleItem = useCallback(
    async (item) => {
      if (!supabase || !householdId || !userId) {
        updateItem(item.id, {
          status: 'failed',
          error: 'Sign-in session is not active.',
        });
        return false;
      }

      const file = fileMapRef.current.get(item.id);
      let storageUploaded = item.storageUploaded;
      let thumbnailPath = item.thumbnailPath || null;
      let metadata = item.extractedMetadata || null;

      try {
        // Step 1: Extract read-only metadata without altering the original File
        if (!metadata && file) {
          updateItem(item.id, { status: 'preparing', error: null });
          metadata = await extractOriginalMetadata(file, item.mediaType);
          updateItem(item.id, { extractedMetadata: metadata });
        }

        // Step 2: Upload ORIGINAL untouched bytes directly to private Storage
        if (!storageUploaded) {
          if (!file) {
            throw new Error('Original file is no longer selected. Please choose it again.');
          }
          updateItem(item.id, { status: 'uploading', progress: 0, error: null });

          await uploadOriginalMemoryFile({
            file,
            householdId,
            memoryId: item.id,
            storagePath: item.storagePath,
            mimeType: item.mimeType,
            onProgress: (pct) => {
              updateItem(item.id, { progress: pct });
            },
          });

          storageUploaded = true;
          updateItem(item.id, { storageUploaded: true, progress: 100 });
        }

        // Step 3: Optionally generate & upload a SEPARATE lightweight thumbnail for grid speed
        // Never touches or replaces the original file in storagePath
        if (!thumbnailPath && file) {
          const thumb = await generateSeparateThumbnailBlob(file, item.mediaType);
          if (thumb?.blob) {
            const candidateThumbPath = buildThumbnailStoragePath(
              householdId,
              item.id,
              thumb.ext
            );
            thumbnailPath = await uploadSeparateThumbnail({
              blob: thumb.blob,
              contentType: thumb.contentType,
              householdId,
              memoryId: item.id,
              thumbnailPath: candidateThumbPath,
            });
            if (thumbnailPath) {
              updateItem(item.id, { thumbnailPath });
            }
          }
        }

        // Step 4: Save metadata row in public.memories (only AFTER Storage upload confirmed)
        updateItem(item.id, { status: 'saving', error: null });

        const resolvedMemoryDate =
          item.chosenDate || metadata?.captureDate || getTodayKey();

        const record = {
          id: item.id,
          household_id: householdId,
          storage_path: item.storagePath,
          thumbnail_path: thumbnailPath,
          original_filename: item.originalFilename,
          caption: item.caption || null,
          memory_date: resolvedMemoryDate,
          album: item.album || null,
          media_type: item.mediaType,
          mime_type: item.mimeType,
          file_size: item.fileSize,
          width: metadata?.width ?? null,
          height: metadata?.height ?? null,
          duration_seconds: metadata?.durationSeconds ?? null,
          uploaded_by: userId,
        };

        const { data, error: insertError } = await supabase
          .from('memories')
          .insert(record)
          .select()
          .single();

        if (insertError) {
          // 23505 = duplicate primary key / storage_path (already saved on prior attempt)
          if (insertError.code !== '23505') {
            throw insertError;
          }
        }

        // Release raw File reference from memory once safely persisted
        fileMapRef.current.delete(item.id);
        updateItem(item.id, {
          status: 'completed',
          progress: 100,
          error: null,
        });

        if (data) {
          onMemorySaved?.(data);
        }
        return true;
      } catch (err) {
        updateItem(item.id, {
          status: 'failed',
          storageUploaded,
          error: err?.message || 'Upload failed. Tap retry to try again.',
        });
        return false;
      }
    },
    [householdId, userId, updateItem, onMemorySaved]
  );

  const startUploads = useCallback(
    async ({ files, caption = '', memoryDate = '', album = '' }) => {
      if (!householdId || !userId) {
        return { started: 0, error: new Error('Household access not verified.') };
      }

      const rawFiles = Array.from(files || []);
      if (!rawFiles.length) {
        return { started: 0, error: new Error('Please choose at least one photo or video.') };
      }

      const batch = [];
      const rejected = [];

      for (const file of rawFiles) {
        const info = detectMediaInfo(file);
        if (!info) {
          rejected.push(`"${file.name}" is not a supported photo or video format.`);
          continue;
        }
        if (file.size <= 0) {
          rejected.push(`"${file.name}" is empty.`);
          continue;
        }
        if (file.size > MAX_MEMORY_UPLOAD_BYTES) {
          rejected.push(`"${file.name}" exceeds the configured size limit.`);
          continue;
        }

        const memoryId = generateMemoryId();
        const storagePath = buildOriginalStoragePath(householdId, memoryId, file.name);

        fileMapRef.current.set(memoryId, file);

        batch.push({
          id: memoryId,
          originalFilename: file.name,
          storagePath,
          thumbnailPath: null,
          mediaType: info.mediaType,
          mimeType: info.mimeType,
          fileSize: file.size,
          caption: caption.trim() || null,
          chosenDate: memoryDate || null,
          album: album.trim() || null,
          status: 'queued',
          progress: 0,
          storageUploaded: false,
          extractedMetadata: null,
          error: null,
        });
      }

      if (!batch.length) {
        return {
          started: 0,
          error: new Error(rejected[0] || 'No supported photos or videos selected.'),
        };
      }

      setItems((prev) => [...batch, ...prev]);

      // Process sequentially so large 4K video uploads don't saturate mobile bandwidth/RAM
      let succeeded = 0;
      for (const item of batch) {
        const ok = await processSingleItem(item);
        if (ok) succeeded += 1;
      }

      return {
        started: batch.length,
        succeeded,
        rejected,
        error: null,
      };
    },
    [householdId, userId, processSingleItem]
  );

  const retryItem = useCallback(
    async (memoryId) => {
      const target = items.find((i) => i.id === memoryId);
      if (!target) return;
      await processSingleItem(target);
    },
    [items, processSingleItem]
  );

  const dismissItem = useCallback((memoryId) => {
    fileMapRef.current.delete(memoryId);
    setItems((prev) => prev.filter((item) => item.id !== memoryId));
  }, []);

  const clearCompleted = useCallback(() => {
    setItems((prev) => prev.filter((item) => item.status !== 'completed'));
  }, []);

  const isUploading = items.some((i) =>
    ['queued', 'preparing', 'uploading', 'saving'].includes(i.status)
  );

  return {
    items,
    isUploading,
    startUploads,
    retryItem,
    dismissItem,
    clearCompleted,
  };
}
