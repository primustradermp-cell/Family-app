import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  mergeSuggestionPool,
  readSuggestionHistory,
  recordSuggestions,
} from '../lib/suggestionHistory';

function sortReminders(list) {
  return [...list].sort((a, b) => {
    // Active items first, completed items second
    if (a.is_completed !== b.is_completed) {
      return a.is_completed ? 1 : -1;
    }

    // For completed items, most recently completed first
    if (a.is_completed && b.is_completed) {
      return (b.updated_at || '').localeCompare(a.updated_at || '');
    }

    // Pinned active items at the top
    if (a.is_pinned !== b.is_pinned) {
      return a.is_pinned ? -1 : 1;
    }

    // Items with due dates sorted earliest first
    if (a.due_date && !b.due_date) return -1;
    if (!a.due_date && b.due_date) return 1;
    if (a.due_date && b.due_date) {
      const dueCompare = a.due_date.localeCompare(b.due_date);
      if (dueCompare !== 0) return dueCompare;
    }

    // Newest created first
    return (b.created_at || '').localeCompare(a.created_at || '');
  });
}

function upsertById(list, item) {
  const index = list.findIndex((existing) => existing.id === item.id);
  if (index === -1) return sortReminders([item, ...list]);
  const next = [...list];
  next[index] = item;
  return sortReminders(next);
}

const ARCHIVE_AFTER_MS = 24 * 60 * 60 * 1000;

export function useReminders(householdId, userId) {
  const [reminders, setReminders] = useState([]);
  const [historyTitles, setHistoryTitles] = useState(() =>
    readSuggestionHistory(householdId, 'reminders')
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loading, setLoading] = useState(Boolean(householdId));
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [realtimeStatus, setRealtimeStatus] = useState('connecting');
  const mountedRef = useRef(true);

  useEffect(() => {
    setHistoryTitles(readSuggestionHistory(householdId, 'reminders'));
  }, [householdId]);

  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchReminders = useCallback(
    async ({ silent = false } = {}) => {
      if (!supabase || !householdId) {
        setReminders([]);
        setLoading(false);
        setHasLoaded(false);
        return;
      }

      if (!silent) setLoading(true);
      setError(null);

      try {
        const { data, error: fetchError } = await supabase
          .from('reminders')
          .select('*')
          .eq('household_id', householdId)
          .order('is_pinned', { ascending: false })
          .order('created_at', { ascending: false });

        if (fetchError) throw fetchError;
        if (!mountedRef.current) return;

        const rows = data ?? [];
        if (rows.length > 0) {
          setHistoryTitles(
            recordSuggestions(
              householdId,
              'reminders',
              rows.map((row) => row.title)
            )
          );
        }
        setReminders(sortReminders(rows));
        setHasLoaded(true);
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err?.message || 'Could not load household reminders.');
      } finally {
        if (mountedRef.current && !silent) setLoading(false);
      }
    },
    [householdId]
  );

  useEffect(() => {
    if (!supabase || !householdId) {
      setReminders([]);
      setLoading(false);
      setHasLoaded(false);
      setRealtimeStatus('connecting');
      return;
    }

    fetchReminders();
    setRealtimeStatus('connecting');

    const channel = supabase
      .channel(`family-reminders-${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'reminders',
          filter: `household_id=eq.${householdId}`,
        },
        (payload) => {
          if (!mountedRef.current) return;
          if (payload.eventType === 'INSERT' && payload.new) {
            setReminders((prev) => upsertById(prev, payload.new));
            if (payload.new.title) {
              setHistoryTitles(recordSuggestions(householdId, 'reminders', payload.new.title));
            }
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            setReminders((prev) => upsertById(prev, payload.new));
            if (payload.new.title) {
              setHistoryTitles(recordSuggestions(householdId, 'reminders', payload.new.title));
            }
          } else if (payload.eventType === 'DELETE' && payload.old?.id) {
            setReminders((prev) => prev.filter((item) => item.id !== payload.old.id));
          }
        }
      )
      .subscribe((status) => {
        if (!mountedRef.current) return;
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('subscribed');
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          setRealtimeStatus('reconnecting');
        }
      });

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        fetchReminders({ silent: true });
      }
    };
    const handleOnline = () => fetchReminders({ silent: true });

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('online', handleOnline);
      supabase.removeChannel(channel);
    };
  }, [householdId, fetchReminders]);

  const addReminder = useCallback(
    async ({ title, category = null, due_date = null, is_pinned = false }) => {
      if (!supabase || !householdId || !userId) {
        return { error: new Error('Not connected to your household.') };
      }

      const trimmed = title.trim();
      if (!trimmed) {
        return { error: new Error('Please enter a reminder.') };
      }

      const { data, error: insertError } = await supabase
        .from('reminders')
        .insert({
          household_id: householdId,
          created_by: userId,
          title: trimmed,
          category: category || null,
          due_date: due_date || null,
          is_pinned: Boolean(is_pinned),
          is_completed: false,
        })
        .select()
        .single();

      if (insertError) {
        return { error: insertError };
      }

      if (data && mountedRef.current) {
        setReminders((prev) => upsertById(prev, data));
        setHistoryTitles(recordSuggestions(householdId, 'reminders', data.title || trimmed));
      }
      return { data, error: null };
    },
    [householdId, userId]
  );

  const toggleComplete = useCallback(
    async (reminder) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      const nextCompleted = !reminder.is_completed;
      const optimistic = {
        ...reminder,
        is_completed: nextCompleted,
        updated_at: new Date().toISOString(),
      };

      setReminders((prev) => upsertById(prev, optimistic));

      const { data, error: updateError } = await supabase
        .from('reminders')
        .update({ is_completed: nextCompleted })
        .eq('id', reminder.id)
        .eq('household_id', householdId)
        .select()
        .single();

      if (updateError) {
        if (mountedRef.current) {
          setReminders((prev) => upsertById(prev, reminder));
        }
        return { error: updateError };
      }

      if (data && mountedRef.current) {
        setReminders((prev) => upsertById(prev, data));
      }
      return { data, error: null };
    },
    [householdId]
  );

  const togglePin = useCallback(
    async (reminder) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      const nextPinned = !reminder.is_pinned;
      const optimistic = { ...reminder, is_pinned: nextPinned };

      setReminders((prev) => upsertById(prev, optimistic));

      const { data, error: updateError } = await supabase
        .from('reminders')
        .update({ is_pinned: nextPinned })
        .eq('id', reminder.id)
        .eq('household_id', householdId)
        .select()
        .single();

      if (updateError) {
        if (mountedRef.current) {
          setReminders((prev) => upsertById(prev, reminder));
        }
        return { error: updateError };
      }

      if (data && mountedRef.current) {
        setReminders((prev) => upsertById(prev, data));
      }
      return { data, error: null };
    },
    [householdId]
  );

  const updateReminder = useCallback(
    async (reminderId, { title, category, due_date }) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      const updates = {
        title: title.trim(),
        category: category || null,
        due_date: due_date || null,
      };

      const { data, error: updateError } = await supabase
        .from('reminders')
        .update(updates)
        .eq('id', reminderId)
        .eq('household_id', householdId)
        .select()
        .single();

      if (updateError) {
        return { error: updateError };
      }

      if (data && mountedRef.current) {
        setReminders((prev) => upsertById(prev, data));
        setHistoryTitles(recordSuggestions(householdId, 'reminders', data.title || updates.title));
      }
      return { data, error: null };
    },
    [householdId]
  );

  const deleteReminder = useCallback(
    async (reminderId) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      let previousItem = null;
      setReminders((prev) => {
        previousItem = prev.find((item) => item.id === reminderId) || null;
        return prev.filter((item) => item.id !== reminderId);
      });

      const { error: deleteError } = await supabase
        .from('reminders')
        .delete()
        .eq('id', reminderId)
        .eq('household_id', householdId);

      if (deleteError) {
        if (mountedRef.current && previousItem) {
          setReminders((prev) => upsertById(prev, previousItem));
        }
        return { error: deleteError };
      }

      return { error: null };
    },
    [householdId]
  );

  const activeReminders = useMemo(
    () => reminders.filter((item) => !item.is_completed),
    [reminders]
  );

  const { completedReminders, archivedReminders } = useMemo(() => {
    const recent = [];
    const archived = [];

    for (const item of reminders) {
      if (!item.is_completed) continue;
      const completedAt = Date.parse(item.updated_at || item.created_at || '');
      const ageMs = Number.isNaN(completedAt) ? 0 : nowMs - completedAt;

      if (ageMs >= ARCHIVE_AFTER_MS) {
        archived.push(item);
      } else {
        recent.push(item);
      }
    }

    return { completedReminders: recent, archivedReminders: archived };
  }, [reminders, nowMs]);

  const suggestions = useMemo(
    () =>
      mergeSuggestionPool(
        reminders.map((item) => item.title),
        historyTitles
      ),
    [reminders, historyTitles]
  );

  return {
    reminders,
    activeReminders,
    completedReminders,
    archivedReminders,
    suggestions,
    loading,
    hasLoaded,
    error,
    realtimeStatus,
    refetch: fetchReminders,
    addReminder,
    toggleComplete,
    togglePin,
    updateReminder,
    deleteReminder,
  };
}
