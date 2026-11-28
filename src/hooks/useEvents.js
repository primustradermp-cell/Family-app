import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  mergeSuggestionPool,
  readSuggestionHistory,
  recordSuggestions,
} from '../lib/suggestionHistory';

function sortEvents(list) {
  return [...list].sort((a, b) => {
    const dateCompare = (a.event_date || '').localeCompare(b.event_date || '');
    if (dateCompare !== 0) return dateCompare;

    // All-day events appear first for the day, followed by timed events in order
    if (!a.event_time && b.event_time) return -1;
    if (a.event_time && !b.event_time) return 1;
    if (a.event_time && b.event_time) {
      const timeCompare = a.event_time.localeCompare(b.event_time);
      if (timeCompare !== 0) return timeCompare;
    }

    return (a.created_at || '').localeCompare(b.created_at || '');
  });
}

function upsertById(list, item) {
  const index = list.findIndex((existing) => existing.id === item.id);
  if (index === -1) return sortEvents([...list, item]);
  const next = [...list];
  next[index] = item;
  return sortEvents(next);
}

export function useEvents(householdId, userId) {
  const [events, setEvents] = useState([]);
  const [historyTitles, setHistoryTitles] = useState(() =>
    readSuggestionHistory(householdId, 'events')
  );
  const [loading, setLoading] = useState(Boolean(householdId));
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState(null);
  const [realtimeStatus, setRealtimeStatus] = useState('connecting');
  const mountedRef = useRef(true);

  useEffect(() => {
    setHistoryTitles(readSuggestionHistory(householdId, 'events'));
  }, [householdId]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const fetchEvents = useCallback(
    async ({ silent = false } = {}) => {
      if (!supabase || !householdId) {
        setEvents([]);
        setLoading(false);
        setHasLoaded(false);
        return;
      }

      if (!silent) setLoading(true);
      setError(null);

      try {
        const { data, error: fetchError } = await supabase
          .from('events')
          .select('*')
          .eq('household_id', householdId)
          .order('event_date', { ascending: true })
          .order('event_time', { ascending: true, nullsFirst: true });

        if (fetchError) throw fetchError;
        if (!mountedRef.current) return;

        const rows = data ?? [];
        if (rows.length > 0) {
          setHistoryTitles(
            recordSuggestions(
              householdId,
              'events',
              rows.map((row) => row.title)
            )
          );
        }
        setEvents(sortEvents(rows));
        setHasLoaded(true);
      } catch (err) {
        if (!mountedRef.current) return;
        setError(err?.message || 'Could not load family events.');
      } finally {
        if (mountedRef.current && !silent) setLoading(false);
      }
    },
    [householdId]
  );

  useEffect(() => {
    if (!supabase || !householdId) {
      setEvents([]);
      setLoading(false);
      setHasLoaded(false);
      setRealtimeStatus('connecting');
      return;
    }

    fetchEvents();
    setRealtimeStatus('connecting');

    const channel = supabase
      .channel(`family-events-${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'events',
          filter: `household_id=eq.${householdId}`,
        },
        (payload) => {
          if (!mountedRef.current) return;
          if (payload.eventType === 'INSERT' && payload.new) {
            setEvents((prev) => upsertById(prev, payload.new));
            if (payload.new.title) {
              setHistoryTitles(recordSuggestions(householdId, 'events', payload.new.title));
            }
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            setEvents((prev) => upsertById(prev, payload.new));
            if (payload.new.title) {
              setHistoryTitles(recordSuggestions(householdId, 'events', payload.new.title));
            }
          } else if (payload.eventType === 'DELETE' && payload.old?.id) {
            setEvents((prev) => prev.filter((item) => item.id !== payload.old.id));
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
        fetchEvents({ silent: true });
      }
    };
    const handleOnline = () => fetchEvents({ silent: true });

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('online', handleOnline);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('online', handleOnline);
      supabase.removeChannel(channel);
    };
  }, [householdId, fetchEvents]);

  const addEvent = useCallback(
    async ({ title, event_date, event_time, category, notes }) => {
      if (!supabase || !householdId || !userId) {
        return { error: new Error('Not connected to your household.') };
      }

      const payload = {
        household_id: householdId,
        created_by: userId,
        title: title.trim(),
        event_date,
        event_time: event_time || null,
        category: category || null,
        notes: notes?.trim() || null,
      };

      const { data, error: insertError } = await supabase
        .from('events')
        .insert(payload)
        .select()
        .single();

      if (insertError) {
        return { error: insertError };
      }

      if (data && mountedRef.current) {
        setEvents((prev) => upsertById(prev, data));
        setHistoryTitles(recordSuggestions(householdId, 'events', data.title || payload.title));
      }
      return { data, error: null };
    },
    [householdId, userId]
  );

  const updateEvent = useCallback(
    async (eventId, { title, event_date, event_time, category, notes }) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      const updates = {
        title: title.trim(),
        event_date,
        event_time: event_time || null,
        category: category || null,
        notes: notes?.trim() || null,
      };

      const { data, error: updateError } = await supabase
        .from('events')
        .update(updates)
        .eq('id', eventId)
        .eq('household_id', householdId)
        .select()
        .single();

      if (updateError) {
        return { error: updateError };
      }

      if (data && mountedRef.current) {
        setEvents((prev) => upsertById(prev, data));
        setHistoryTitles(recordSuggestions(householdId, 'events', data.title || updates.title));
      }
      return { data, error: null };
    },
    [householdId]
  );

  const deleteEvent = useCallback(
    async (eventId) => {
      if (!supabase || !householdId) {
        return { error: new Error('Not connected to your household.') };
      }

      const { error: deleteError } = await supabase
        .from('events')
        .delete()
        .eq('id', eventId)
        .eq('household_id', householdId);

      if (deleteError) {
        return { error: deleteError };
      }

      if (mountedRef.current) {
        setEvents((prev) => prev.filter((item) => item.id !== eventId));
      }
      return { error: null };
    },
    [householdId]
  );

  const suggestions = useMemo(
    () =>
      mergeSuggestionPool(
        events.map((item) => item.title),
        historyTitles
      ),
    [events, historyTitles]
  );

  return {
    events,
    suggestions,
    loading,
    hasLoaded,
    error,
    realtimeStatus,
    refetch: fetchEvents,
    addEvent,
    updateEvent,
    deleteEvent,
  };
}
