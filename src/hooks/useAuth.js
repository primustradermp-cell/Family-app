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

  const signInWithPassword = useCallback(async (email, password) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    const cleanEmail = (email || '').trim();
    if (!cleanEmail || !password) {
      const err = new Error('Please enter both your email and password.');
      setAuthError(err.message);
      return { error: err };
    }

    setAuthError(null);
    setSigningIn(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    if (error) {
      const friendly =
        error.message === 'Invalid login credentials'
          ? 'Incorrect email or password. Please try again.'
          : error.message || 'Could not sign in. Please try again.';
      setAuthError(friendly);
      setSigningIn(false);
      return { error: new Error(friendly) };
    }

    setSigningIn(false);
    return { error: null };
  }, []);

  const updatePassword = useCallback(async (newPassword) => {
    if (!supabase) return { error: new Error('Supabase is not configured.') };
    if (!newPassword || newPassword.length < 6) {
      return { error: new Error('Password must be at least 6 characters.') };
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { error };
    }
    return { error: null };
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
    signInWithPassword,
    updatePassword,
    signInWithGoogle,
    signOut,
  };
}
