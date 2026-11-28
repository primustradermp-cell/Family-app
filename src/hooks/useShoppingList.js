import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  mergeSuggestionPool,
  readSuggestionHistory,
  recordSuggestions,
} from '../lib/suggestionHistory';

const COLLECTED_RETENTION_MS = 60 * 60 * 1000; // 1 hour

function sortItems(list) {
  return [...list].sort((a, b) => {
    if (a.is_collected !== b.is_collected) {
      return a.is_collected ? 1 : -1;
    }
    if (a.is_collected && b.is_collected) {
      return (b.collected_at || b.updated_at || '').localeCompare(
        a.collected_at || a.updated_at || ''
      );
    }
    return (a.created_at || '').localeCompare(b.created_at || '');
  });
}

function upsertById(list, item) {
  const idx = list.findIndex((existing) => existing.id === item.id);
  if (idx === -1) return sortItems([...list, item]);
  const next = [...list];
  next[idx] = item;
  return sortItems(next);
}

function isExpiredCollected(item, nowMs) {
  if (!item.is_collected) return false;
  const ts = Date.parse(item.collected_at || item.updated_at || '');
  if (Number.isNaN(ts)) return false;
  return nowMs - ts >= COLLECTED_RETENTION_MS;
}

export function useShoppingList(householdId, userId) {
  const [items, setItems] = useState([]);
  const [historyNames, setHistoryNames] = useState(() =>
    readSuggestionHistory(householdId, 'shopping')
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(Boolean(householdId));
  const [setupRequired, setSetupRequired] = useState(false);
  const [error, setError] = useState(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    setHistoryNames(readSuggestionHistory(householdId, 'shopping'));
  }, [householdId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Re-check 1-hour expiry every minute so collected items disappear automatically
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const purgeExpiredCollected = useCallback(async () => {
    if (!supabase || !householdId) return;
    const cutoffIso = new Date(Date.now() - COLLECTED_RETENTION_MS).toISOString();
    await supabase
      .from('shopping_items')
      .delete()
      .eq('household_id', householdId)
      .eq('is_collected', true)
      .lte('collected_at', cutoffIso);
  }, [householdId]);

  const fetchItems = useCallback(
    async ({ silent = false } = {}) => {
      if (!supabase || !householdId) {
        setItems([]);
        setLoading(false);
        return;
      }

      if (!silent) setLoading(true);
      setError(null);

      try {
        const { data, error: fetchError } = await supabase
          .from('shopping_items')
          .select('*')
          .eq('household_id', householdId)
          .order('created_at', { ascending: true });

        if (fetchError) {
          const msg = fetchError.message || '';
          if (
            fetchError.code === '42P01' ||
            fetchError.code === 'PGRST205' ||
            msg.includes('shopping_items')
          ) {
            if (mountedRef.current) {
              setSetupRequired(true);
              setItems([]);
            }
            return;
          }
          throw fetchError;
        }

        if (!mountedRef.current) return;
        setSetupRequired(false);

        const now = Date.now();
        const rows = data ?? [];
        if (rows.length > 0) {
          setHistoryNames(
            recordSuggestions(
              householdId,
              'shopping',
              rows.map((row) => row.name)
            )
          );
        }
        const hasExpired = rows.some((row) => isExpiredCollected(row, now));
        if (hasExpired) {
          purgeExpiredCollected();
        }

        setItems(sortItems(rows.filter((row) => !isExpiredCollected(row, now))));
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err?.message || 'Could not load shopping list.');
      } finally {
        if (mountedRef.current && !silent) setLoading(false);
      }
    },
    [householdId, purgeExpiredCollected]
  );

  useEffect(() => {
    if (!supabase || !householdId) {
      setItems([]);
      setLoading(false);
      return;
    }

    fetchItems();

    const channel = supabase
      .channel(`family-shopping-${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shopping_items',
          filter: `household_id=eq.${householdId}`,
        },
        (payload) => {
          if (!mountedRef.current) return;
          if ((payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') && payload.new) {
            setItems((prev) => upsertById(prev, payload.new));
            if (payload.new.name) {
              setHistoryNames(recordSuggestions(householdId, 'shopping', payload.new.name));
            }
          } else if (payload.eventType === 'DELETE' && payload.old?.id) {
            setItems((prev) => prev.filter((item) => item.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
        fetchItems({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', handleResume);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      supabase.removeChannel(channel);
    };
  }, [householdId, fetchItems]);

  const addItem = useCallback(
    async (name) => {
      if (!supabase || !householdId || !userId) {
        return { error: new Error('Not connected to your household.') };
      }
      const trimmed = name.trim();
      if (!trimmed) return { error: new Error('Please enter an item.') };

      const { data, error: insertError } = await supabase
        .from('shopping_items')
        .insert({
          household_id: householdId,
          added_by: userId,
          name: trimmed,
          is_collected: false,
          collected_at: null,
        })
        .select()
        .single();

      if (insertError) return { error: insertError };
      if (data && mountedRef.current) {
        setItems((prev) => upsertById(prev, data));
        setHistoryNames(recordSuggestions(householdId, 'shopping', data.name || trimmed));
      }
      return { data, error: null };
    },
    [householdId, userId]
  );

  const toggleCollected = useCallback(
    async (item) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      const nextCollected = !item.is_collected;
      const nextCollectedAt = nextCollected ? new Date().toISOString() : null;
      const optimistic = {
        ...item,
        is_collected: nextCollected,
        collected_at: nextCollectedAt,
      };

      setItems((prev) => upsertById(prev, optimistic));

      const { data, error: updateError } = await supabase
        .from('shopping_items')
        .update({
          is_collected: nextCollected,
          collected_at: nextCollectedAt,
        })
        .eq('id', item.id)
        .eq('household_id', householdId)
        .select()
        .single();

      if (updateError) {
        if (mountedRef.current) {
          setItems((prev) => upsertById(prev, item));
        }
        return { error: updateError };
      }

      if (data && mountedRef.current) {
        setItems((prev) => upsertById(prev, data));
      }
      return { data, error: null };
    },
    [householdId]
  );

  const deleteItem = useCallback(
    async (itemId) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      let previousItem = null;
      setItems((prev) => {
        previousItem = prev.find((i) => i.id === itemId) || null;
        return prev.filter((i) => i.id !== itemId);
      });

      const { error: deleteError } = await supabase
        .from('shopping_items')
        .delete()
        .eq('id', itemId)
        .eq('household_id', householdId);

      if (deleteError) {
        if (mountedRef.current && previousItem) {
          setItems((prev) => upsertById(prev, previousItem));
        }
        return { error: deleteError };
      }
      return { error: null };
    },
    [householdId]
  );

  const clearCollectedNow = useCallback(async () => {
    if (!supabase || !householdId) return { error: null };
    setItems((prev) => prev.filter((item) => !item.is_collected));

    const { error: deleteError } = await supabase
      .from('shopping_items')
      .delete()
      .eq('household_id', householdId)
      .eq('is_collected', true);

    if (deleteError) {
      fetchItems({ silent: true });
      return { error: deleteError };
    }
    return { error: null };
  }, [householdId, fetchItems]);

  const { pendingItems, collectedItems } = useMemo(() => {
    const pending = [];
    const collected = [];
    for (const item of items) {
      if (isExpiredCollected(item, nowMs)) continue;
      if (item.is_collected) collected.push(item);
      else pending.push(item);
    }
    return { pendingItems: pending, collectedItems: collected };
  }, [items, nowMs]);

  const suggestions = useMemo(
    () =>
      mergeSuggestionPool(
        items.map((item) => item.name),
        historyNames
      ),
    [items, historyNames]
  );

  return {
    pendingItems,
    collectedItems,
    suggestions,
    loading,
    setupRequired,
    error,
    addItem,
    toggleCollected,
    deleteItem,
    clearCollectedNow,
  };
}
