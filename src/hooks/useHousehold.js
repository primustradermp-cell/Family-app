import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export function useHousehold(userId) {
  const [household, setHousehold] = useState(null);
  const [membership, setMembership] = useState(null);
  const [loading, setLoading] = useState(Boolean(userId));
  const [error, setError] = useState(null);

  const fetchHousehold = useCallback(async () => {
    if (!supabase || !userId) {
      setHousehold(null);
      setMembership(null);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const { data, error: queryError } = await supabase
        .from('household_members')
        .select('id, household_id, role, households ( id, name )')
        .eq('user_id', userId)
        .limit(1)
        .maybeSingle();

      if (queryError) {
        throw queryError;
      }

      if (!data || !data.households) {
        setHousehold(null);
        setMembership(null);
      } else {
        const linkedHousehold = Array.isArray(data.households)
          ? data.households[0]
          : data.households;

        setHousehold(linkedHousehold ?? null);
        setMembership({
          id: data.id,
          household_id: data.household_id,
          role: data.role,
        });
      }
    } catch (err) {
      setError(err?.message || 'Unable to load your household membership.');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchHousehold();
  }, [fetchHousehold]);

  return {
    household,
    householdId: household?.id ?? null,
    membership,
    loading,
    error,
    refetch: fetchHousehold,
  };
}
