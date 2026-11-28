import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PRESET_ALBUMS } from '../lib/mediaMetadata';
import {
  createValidatedThumbnailUrlMap,
  purgeExpiredRemovedMemories,
} from '../lib/memoryStorage';
import { supabase } from '../lib/supabase';
import { useMemoryRealtime } from './useMemoryRealtime';

const PAGE_SIZE = 36;
export const REMOVED_RETENTION_DAYS = 5;
const REMOVED_RETENTION_MS = REMOVED_RETENTION_DAYS * 24 * 60 * 60 * 1000;

function isWithinRemovedRetention(memory) {
  if (!memory?.deleted_at) return false;
  const deletedAtMs = Date.parse(memory.deleted_at);
  if (Number.isNaN(deletedAtMs)) return true;
  return Date.now() - deletedAtMs < REMOVED_RETENTION_MS;
}

function sortMemoriesChronologically(list) {
  return [...list].sort((a, b) => {
    const dateCmp = (b.memory_date || '').localeCompare(a.memory_date || '');
    if (dateCmp !== 0) return dateCmp;
    return (b.uploaded_at || '').localeCompare(a.uploaded_at || '');
  });
}

function upsertMemory(list, item) {
  const idx = list.findIndex((m) => m.id === item.id);
  if (idx === -1) return sortMemoriesChronologically([item, ...list]);
  const next = [...list];
  next[idx] = item;
  return sortMemoriesChronologically(next);
}

export function useMemories(householdId, activeAlbum = 'All Memories') {
  const [memories, setMemories] = useState([]);
  const [removedMemories, setRemovedMemories] = useState([]);
  const [thumbnailUrls, setThumbnailUrls] = useState(() => new Map());
  const [totalCount, setTotalCount] = useState(0);
  const [customAlbums, setCustomAlbums] = useState([]);
  const [loading, setLoading] = useState(Boolean(householdId));
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [setupRequired, setSetupRequired] = useState(false);
  const [error, setError] = useState(null);

  const mountedRef = useRef(true);
  const pageRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const signThumbnailsForList = useCallback(
    async (items) => {
      if (!householdId || !items?.length) return;
      const signedMap = await createValidatedThumbnailUrlMap(items, householdId, 300);
      if (!mountedRef.current || !signedMap.size) return;

      setThumbnailUrls((prev) => {
        const next = new Map(prev);
        for (const [id, url] of signedMap.entries()) {
          next.set(id, url);
        }
        return next;
      });
    },
    [householdId]
  );

  const fetchAlbums = useCallback(async () => {
    if (!supabase || !householdId) return;
    const { data, error: albumError } = await supabase
      .from('memories')
      .select('album')
      .eq('household_id', householdId)
      .is('deleted_at', null)
      .not('album', 'is', null);

    if (albumError || !data || !mountedRef.current) return;
    const unique = new Set();
    for (const row of data) {
      const name = row.album?.trim();
      if (name && !PRESET_ALBUMS.includes(name)) {
        unique.add(name);
      }
    }
    setCustomAlbums([...unique].sort((a, b) => a.localeCompare(b)));
  }, [householdId]);

  const fetchRemoved = useCallback(async () => {
    if (!supabase || !householdId) return;
    const cutoffIso = new Date(Date.now() - REMOVED_RETENTION_MS).toISOString();

    const { data, error: removedError } = await supabase
      .from('memories')
      .select('*')
      .eq('household_id', householdId)
      .not('deleted_at', 'is', null)
      .gt('deleted_at', cutoffIso)
      .order('deleted_at', { ascending: false })
      .limit(50);

    if (removedError || !data || !mountedRef.current) return;
    const activeRemoved = data.filter(isWithinRemovedRetention);
    setRemovedMemories(activeRemoved);
    signThumbnailsForList(activeRemoved);
  }, [householdId, signThumbnailsForList]);

  const fetchPage = useCallback(
    async ({ page = 0, append = false, silent = false } = {}) => {
      if (!supabase || !householdId) {
        setMemories([]);
        setTotalCount(0);
        setLoading(false);
        return;
      }

      if (!silent) {
        if (append) setLoadingMore(true);
        else setLoading(true);
      }
      setError(null);

      try {
        const from = page * PAGE_SIZE;
        const to = from + PAGE_SIZE - 1;

        let query = supabase
          .from('memories')
          .select('*', { count: 'exact' })
          .eq('household_id', householdId)
          .is('deleted_at', null)
          .order('memory_date', { ascending: false })
          .order('uploaded_at', { ascending: false })
          .range(from, to);

        if (activeAlbum && activeAlbum !== 'All Memories') {
          query = query.eq('album', activeAlbum);
        }

        const { data, count, error: fetchError } = await query;

        if (fetchError) {
          const msg = fetchError.message || '';
          if (
            fetchError.code === '42P01' ||
            fetchError.code === 'PGRST205' ||
            msg.includes('public.memories') ||
            msg.includes('table \'public.memories\'')
          ) {
            if (mountedRef.current) {
              setSetupRequired(true);
              setMemories([]);
              setTotalCount(0);
            }
            return;
          }
          throw fetchError;
        }

        if (!mountedRef.current) return;
        setSetupRequired(false);

        const rows = data ?? [];
        pageRef.current = page;
        setTotalCount(count ?? rows.length);
        setHasLoaded(true);

        if (append) {
          setMemories((prev) => {
            const byId = new Map(prev.map((m) => [m.id, m]));
            for (const row of rows) byId.set(row.id, row);
            return sortMemoriesChronologically([...byId.values()]);
          });
        } else {
          setMemories(sortMemoriesChronologically(rows));
        }

        await signThumbnailsForList(rows);
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err?.message || 'Could not load your family memories.');
      } finally {
        if (mountedRef.current && !silent) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [householdId, activeAlbum, signThumbnailsForList]
  );

  // Initial load & reload when album filter changes
  useEffect(() => {
    if (!householdId) {
      setMemories([]);
      setRemovedMemories([]);
      setTotalCount(0);
      setLoading(false);
      setHasLoaded(false);
      return;
    }

    fetchPage({ page: 0, append: false });
    fetchAlbums();
    fetchRemoved();
  }, [householdId, activeAlbum, fetchPage, fetchAlbums, fetchRemoved]);

  // Quietly purge any memories soft-deleted more than 5 days ago once per household load
  useEffect(() => {
    if (!householdId || setupRequired) return;
    purgeExpiredRemovedMemories(householdId).then(({ purgedCount }) => {
      if (purgedCount > 0 && mountedRef.current) {
        fetchRemoved();
      }
    });
  }, [householdId, setupRequired, fetchRemoved]);

  // Periodically refresh expiring private thumbnail signed URLs (every 4 min)
  useEffect(() => {
    if (!householdId || !memories.length) return;
    const timer = setInterval(() => {
      signThumbnailsForList(memories);
    }, 4 * 60 * 1000);
    return () => clearInterval(timer);
  }, [householdId, memories, signThumbnailsForList]);

  const handleRealtimeInsert = useCallback(
    (newRow) => {
      if (newRow.deleted_at) {
        setRemovedMemories((prev) => [newRow, ...prev.filter((m) => m.id !== newRow.id)]);
        return;
      }

      fetchAlbums();

      const matchesAlbum =
        !activeAlbum || activeAlbum === 'All Memories' || newRow.album === activeAlbum;

      if (matchesAlbum) {
        setMemories((prev) => {
          const exists = prev.some((m) => m.id === newRow.id);
          if (!exists) setTotalCount((c) => c + 1);
          return upsertMemory(prev, newRow);
        });
        signThumbnailsForList([newRow]);
      }
    },
    [activeAlbum, fetchAlbums, signThumbnailsForList]
  );

  const handleRealtimeUpdate = useCallback(
    (updatedRow) => {
      fetchAlbums();

      if (updatedRow.deleted_at) {
        setMemories((prev) => {
          const existed = prev.some((m) => m.id === updatedRow.id);
          if (existed) setTotalCount((c) => Math.max(0, c - 1));
          return prev.filter((m) => m.id !== updatedRow.id);
        });
        setRemovedMemories((prev) => [
          updatedRow,
          ...prev.filter((m) => m.id !== updatedRow.id),
        ]);
        return;
      }

      // Active or restored memory
      setRemovedMemories((prev) => prev.filter((m) => m.id !== updatedRow.id));

      const matchesAlbum =
        !activeAlbum || activeAlbum === 'All Memories' || updatedRow.album === activeAlbum;

      if (matchesAlbum) {
        setMemories((prev) => {
          const existed = prev.some((m) => m.id === updatedRow.id);
          if (!existed) setTotalCount((c) => c + 1);
          return upsertMemory(prev, updatedRow);
        });
        signThumbnailsForList([updatedRow]);
      } else {
        setMemories((prev) => {
          const existed = prev.some((m) => m.id === updatedRow.id);
          if (existed) setTotalCount((c) => Math.max(0, c - 1));
          return prev.filter((m) => m.id !== updatedRow.id);
        });
      }
    },
    [activeAlbum, fetchAlbums, signThumbnailsForList]
  );

  const handleRealtimeReconnect = useCallback(() => {
    fetchPage({ page: 0, append: false, silent: true });
    fetchAlbums();
    fetchRemoved();
  }, [fetchPage, fetchAlbums, fetchRemoved]);

  const { realtimeStatus } = useMemoryRealtime({
    householdId,
    enabled: Boolean(householdId && !setupRequired),
    onInsert: handleRealtimeInsert,
    onUpdate: handleRealtimeUpdate,
    onReconnect: handleRealtimeReconnect,
  });

  const loadMore = useCallback(() => {
    if (loadingMore || memories.length >= totalCount) return;
    fetchPage({ page: pageRef.current + 1, append: true });
  }, [loadingMore, memories.length, totalCount, fetchPage]);

  const updateMemory = useCallback(
    async (memoryId, { caption, album, memory_date }) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      const updates = {
        caption: caption?.trim() || null,
        album: album?.trim() || null,
      };
      if (memory_date) {
        updates.memory_date = memory_date;
      }

      const { data, error: updateError } = await supabase
        .from('memories')
        .update(updates)
        .eq('id', memoryId)
        .eq('household_id', householdId)
        .select()
        .single();

      if (updateError) {
        return { error: updateError };
      }

      if (data && mountedRef.current) {
        handleRealtimeUpdate(data);
      }
      return { data, error: null };
    },
    [householdId, handleRealtimeUpdate]
  );

  // Soft delete ONLY — never erases original files from Storage
  const softDeleteMemory = useCallback(
    async (memory) => {
      if (!supabase || !householdId || !memory) {
        return { error: new Error('Not connected to your household.') };
      }

      const { data, error: deleteError } = await supabase
        .from('memories')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', memory.id)
        .eq('household_id', householdId)
        .select()
        .single();

      if (deleteError) {
        return { error: deleteError };
      }

      if (data && mountedRef.current) {
        handleRealtimeUpdate(data);
      }
      return { data, error: null };
    },
    [householdId, handleRealtimeUpdate]
  );

  const restoreMemory = useCallback(
    async (memory) => {
      if (!supabase || !householdId || !memory) {
        return { error: new Error('Not connected to your household.') };
      }

      const { data, error: restoreError } = await supabase
        .from('memories')
        .update({ deleted_at: null })
        .eq('id', memory.id)
        .eq('household_id', householdId)
        .select()
        .single();

      if (restoreError) {
        return { error: restoreError };
      }

      if (data && mountedRef.current) {
        handleRealtimeUpdate(data);
      }
      return { data, error: null };
    },
    [householdId, handleRealtimeUpdate]
  );

  const allAlbums = useMemo(
    () => ['All Memories', ...PRESET_ALBUMS, ...customAlbums],
    [customAlbums]
  );

  const hasMore = memories.length < totalCount;

  return {
    memories,
    removedMemories,
    thumbnailUrls,
    totalCount,
    allAlbums,
    loading,
    loadingMore,
    hasLoaded,
    hasMore,
    setupRequired,
    error,
    realtimeStatus,
    loadMore,
    refetch: handleRealtimeReconnect,
    updateMemory,
    softDeleteMemory,
    restoreMemory,
  };
}
