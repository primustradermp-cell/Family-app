import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export function useMemoryRealtime({
  householdId,
  enabled = true,
  onInsert,
  onUpdate,
  onReconnect,
}) {
  const [realtimeStatus, setRealtimeStatus] = useState('connecting');

  useEffect(() => {
    if (!supabase || !householdId || !enabled) {
      setRealtimeStatus('connecting');
      return;
    }

    let isMounted = true;
    setRealtimeStatus('connecting');

    const channel = supabase
      .channel(`family-memories-${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'memories',
          filter: `household_id=eq.${householdId}`,
        },
        (payload) => {
          if (!isMounted) return;
          if (payload.eventType === 'INSERT' && payload.new) {
            onInsert?.(payload.new);
          } else if (payload.eventType === 'UPDATE' && payload.new) {
            onUpdate?.(payload.new);
          }
        }
      )
      .subscribe((status) => {
        if (!isMounted) return;
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('subscribed');
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setRealtimeStatus('reconnecting');
        }
      });

    const handleResume = () => {
      if (document.visibilityState === 'visible') {
        onReconnect?.();
      }
    };
    const handleOnline = () => onReconnect?.();

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('online', handleOnline);

    return () => {
      isMounted = false;
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('online', handleOnline);
      supabase.removeChannel(channel);
    };
  }, [householdId, enabled, onInsert, onUpdate, onReconnect]);

  return { realtimeStatus };
}
