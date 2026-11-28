import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearInstantCache,
  readCachedJson,
  writeCachedJson,
} from '../lib/instantCache';
import { getDefaultNameFromUser } from '../lib/members';
import { supabase } from '../lib/supabase';

export function useHousehold(user) {
  const userId = user?.id ?? null;
  const initialCached = userId ? readCachedJson(`household:${userId}`) : null;

  const [household, setHousehold] = useState(initialCached?.household ?? null);
  const [membership, setMembership] = useState(initialCached?.membership ?? null);
  const [members, setMembers] = useState(initialCached?.members ?? []);
  const [supportsDisplayName, setSupportsDisplayName] = useState(true);
  const [loading, setLoading] = useState(Boolean(userId && !initialCached?.household));
  const [error, setError] = useState(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadAllMembers = useCallback(
    async (householdId, hasDisplayNameColumn) => {
      if (!supabase || !householdId) return;

      const columns = hasDisplayNameColumn
        ? 'id, household_id, user_id, role, display_name'
        : 'id, household_id, user_id, role';

      const { data, error: membersError } = await supabase
        .from('household_members')
        .select(columns)
        .eq('household_id', householdId)
        .order('created_at', { ascending: true });

      if (!membersError && data && mountedRef.current) {
        setMembers(data);
        if (userId) {
          const prev = readCachedJson(`household:${userId}`);
          if (prev) {
            writeCachedJson(`household:${userId}`, { ...prev, members: data });
          }
        }
      }
    },
    [userId]
  );

  const fetchHousehold = useCallback(async () => {
    if (!supabase || !userId) {
      setHousehold(null);
      setMembership(null);
      setMembers([]);
      setLoading(false);
      setError(null);
      return;
    }

    const cached = readCachedJson(`household:${userId}`);
    if (cached?.household) {
      setHousehold(cached.household);
      setMembership(cached.membership ?? null);
      setMembers(cached.members ?? []);
      setLoading(false);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      let hasDisplayNameColumn = true;
      let { data, error: queryError } = await supabase
        .from('household_members')
        .select('id, household_id, user_id, role, display_name, households ( id, name )')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();

      // Graceful fallback if the optional display_name migration hasn't been run yet
      if (queryError && (queryError.code === '42703' || queryError.message?.includes('display_name'))) {
        hasDisplayNameColumn = false;
        const fallback = await supabase
          .from('household_members')
          .select('id, household_id, user_id, role, households ( id, name )')
          .eq('user_id', userId)
          .limit(1)
          .maybeSingle();
        data = fallback.data;
        queryError = fallback.error;
      }

      if (queryError) {
        throw queryError;
      }

      if (!mountedRef.current) return;
      setSupportsDisplayName(hasDisplayNameColumn);

      if (!data || !data.households) {
        setHousehold(null);
        setMembership(null);
        setMembers([]);
        await clearInstantCache();
      } else {
        const linkedHousehold = Array.isArray(data.households)
          ? data.households[0]
          : data.households;

        const nextMembership = {
          id: data.id,
          household_id: data.household_id,
          user_id: data.user_id,
          role: data.role,
          display_name: data.display_name ?? null,
        };

        setHousehold(linkedHousehold ?? null);
        setMembership(nextMembership);
        writeCachedJson(`household:${userId}`, {
          household: linkedHousehold ?? null,
          membership: nextMembership,
          members: readCachedJson(`household:${userId}`)?.members ?? [],
        });

        // Auto-populate friendly first name from Google on first sign-in if empty
        if (hasDisplayNameColumn && !data.display_name) {
          const suggested = getDefaultNameFromUser(user);
          if (suggested) {
            const { data: updatedRow } = await supabase
              .from('household_members')
              .update({ display_name: suggested })
              .eq('user_id', userId)
              .eq('household_id', data.household_id)
              .select('id, household_id, user_id, role, display_name')
              .maybeSingle();

            if (updatedRow && mountedRef.current) {
              setMembership(updatedRow);
            }
          }
        }

        if (linkedHousehold?.id) {
          await loadAllMembers(linkedHousehold.id, hasDisplayNameColumn);
        }
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setError(err?.message || 'Unable to load your household membership.');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, [userId, user, loadAllMembers]);

  useEffect(() => {
    fetchHousehold();
  }, [fetchHousehold]);

  // Keep member display names live-synced when either spouse signs in or renames themselves
  useEffect(() => {
    if (!supabase || !household?.id) return;

    const channel = supabase
      .channel(`family-members-${household.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'household_members',
          filter: `household_id=eq.${household.id}`,
        },
        () => {
          loadAllMembers(household.id, supportsDisplayName);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [household?.id, supportsDisplayName, loadAllMembers]);

  const updateDisplayName = useCallback(
    async (newName) => {
      const trimmed = newName.trim();
      if (!trimmed) {
        return { error: new Error('Please enter a display name.') };
      }
      if (!supabase || !userId || !household?.id) {
        return { error: new Error('Not connected to your household.') };
      }
      if (!supportsDisplayName) {
        return {
          error: new Error(
            'Run supabase/add-member-names.sql in Supabase first to save custom names.'
          ),
        };
      }

      const { data, error: updateError } = await supabase
        .from('household_members')
        .update({ display_name: trimmed })
        .eq('user_id', userId)
        .eq('household_id', household.id)
        .select('id, household_id, user_id, role, display_name')
        .single();

      if (updateError) {
        return { error: updateError };
      }

      if (data && mountedRef.current) {
        setMembership(data);
        setMembers((prev) => {
          const idx = prev.findIndex((m) => m.user_id === userId);
          if (idx === -1) return [...prev, data];
          const next = [...prev];
          next[idx] = data;
          return next;
        });
      }

      return { data, error: null };
    },
    [userId, household?.id, supportsDisplayName]
  );

  const membersById = useMemo(() => {
    const map = {};
    for (const m of members) {
      map[m.user_id] = m;
    }
    if (membership && !map[membership.user_id]) {
      map[membership.user_id] = membership;
    }
    return map;
  }, [members, membership]);

  return {
    household,
    householdId: household?.id ?? null,
    membership,
    members,
    membersById,
    supportsDisplayName,
    updateDisplayName,
    loading,
    error,
    refetch: fetchHousehold,
  };
}
