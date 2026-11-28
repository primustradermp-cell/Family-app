import { useCallback, useEffect, useState } from 'react';
import { clearInstantCache } from '../lib/instantCache';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

function readOAuthErrorFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const raw =
      params.get('error_description') ||
      hashParams.get('error_description') ||
      params.get('error') ||
      hashParams.get('error');
    if (raw) {
      window.history.replaceState({}, document.title, window.location.pathname);
      return raw.replace(/\+/g, ' ');
    }
  } catch {
    // Ignore URL parsing issues
  }
  return null;
}

export function useAuth() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState(() => readOAuthErrorFromUrl());
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!isMounted) return;
        if (error) {
          setAuthError(error.message || 'Unable to verify your sign-in session.');
        } else {
          setSession(data.session ?? null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setAuthError('Unable to reach the authentication service. Please check your connection.');
        setLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!isMounted) return;
      if (event === 'SIGNED_OUT') {
        clearInstantCache();
      }
      setSession(nextSession ?? null);
      setLoading(false);
      setSigningIn(false);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return;
    setAuthError(null);
    setSigningIn(true);

    const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin).toString();

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
      },
    });

    if (error) {
      setAuthError(error.message || 'Could not start Google sign-in. Please try again.');
      setSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    setAuthError(null);
    await clearInstantCache();
    const { error } = await supabase.auth.signOut();
    if (error) {
      setAuthError(error.message || 'Could not sign out cleanly. Please try again.');
    }
  }, []);

  return {
    session,
    user: session?.user ?? null,
    loading,
    signingIn,
    authError,
    clearAuthError: () => setAuthError(null),
    signInWithGoogle,
    signOut,
  };
}
