import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, LogOut, RefreshCw } from 'lucide-react';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { BottomNavigation } from './components/navigation/BottomNavigation';
import { SetupPending } from './components/SetupPending';
import { ThemeToggle } from './components/ThemeToggle';
import { useAuth } from './hooks/useAuth';
import { useHousehold } from './hooks/useHousehold';
import { useTheme } from './hooks/useTheme';
import { isSupabaseConfigured } from './lib/supabase';
import { Home } from './pages/Home';
import { Login } from './pages/Login';
import { Memories } from './pages/Memories';

function readRouteFromLocation() {
  try {
    const hash = window.location.hash || '';
    // Never misinterpret Supabase OAuth callback hashes (#access_token=...) as app routes
    if (hash.includes('access_token=') || hash.includes('refresh_token=')) {
      return 'home';
    }
    if (hash === '#/memories' || hash.startsWith('#/memories?')) {
      return 'memories';
    }
    if (window.location.pathname.replace(/\/+$/, '').endsWith('/memories')) {
      return 'memories';
    }
  } catch {
    // Ignore location read errors
  }
  return 'home';
}

export default function App() {
  const [activePage, setActivePage] = useState(readRouteFromLocation);
  const { isDark, toggleTheme } = useTheme();
  const {
    user,
    loading: authLoading,
    signingIn,
    authError,
    signInWithPassword,
    updatePassword,
    signInWithGoogle,
    signOut,
  } = useAuth();
  const {
    household,
    membership,
    membersById,
    updateDisplayName,
    loading: householdLoading,
    error: householdError,
    refetch: refetchHousehold,
  } = useHousehold(user);

  useEffect(() => {
    const syncRoute = () => setActivePage(readRouteFromLocation());
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const handleNavigate = useCallback((page) => {
    const next = page === 'memories' ? 'memories' : 'home';
    setActivePage(next);

    const targetHash = next === 'memories' ? '#/memories' : '#/';
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, '', targetHash);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <SetupPending
        mode="missing-env"
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
    );
  }

  if (authLoading) {
    return <LoadingSkeleton message="Checking your session…" />;
  }

  if (!user) {
    return (
      <Login
        onSignInWithPassword={signInWithPassword}
        onSignInWithGoogle={signInWithGoogle}
        signingIn={signingIn}
        authError={authError}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
    );
  }

  if (householdLoading) {
    return <LoadingSkeleton message="Loading Our Family Hub…" />;
  }

  if (householdError) {
    return (
      <main className="hub-canvas pt-safe pb-safe px-safe flex min-h-screen flex-col items-center justify-center">
        <div
          className="fixed z-20"
          style={{
            top: 'max(1rem, env(safe-area-inset-top))',
            right: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
        </div>
        <div className="w-full max-w-md rounded-sheet border border-cream-300 bg-cream-50 p-8 text-center shadow-card dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta-100 text-terracotta-600 dark:bg-terracotta-300/20 dark:text-terracotta-200">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-[21px] font-semibold text-charcoal-700 dark:text-charcoal-50">
            Could not load your household
          </h1>
          <p className="mt-2 text-[14.5px] text-charcoal-500 dark:text-charcoal-200">
            {householdError}
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={refetchHousehold}
              className="focus-ring inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-sage-400 px-6 py-2.5 text-[15px] font-medium text-white hover:bg-sage-500 dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Try again</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="focus-ring inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-cream-300 px-5 py-2.5 text-[15px] font-medium text-charcoal-500 hover:bg-cream-200 dark:border-charcoal-750 dark:text-charcoal-200 dark:hover:bg-charcoal-750"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (!household) {
    return (
      <SetupPending
        mode="no-household"
        user={user}
        onRetry={refetchHousehold}
        onSignOut={signOut}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
    );
  }

  return (
    <>
      <div
        className={activePage === 'home' ? 'block' : 'hidden'}
        aria-hidden={activePage !== 'home'}
      >
        <Home
          user={user}
          household={household}
          membership={membership}
          membersById={membersById}
          onUpdateDisplayName={updateDisplayName}
          onUpdatePassword={updatePassword}
          activePage={activePage}
          isVisible={activePage === 'home'}
          onNavigate={handleNavigate}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onSignOut={signOut}
        />
      </div>

      <div
        className={activePage === 'memories' ? 'block' : 'hidden'}
        aria-hidden={activePage !== 'memories'}
      >
        <Memories
          user={user}
          household={household}
          membership={membership}
          membersById={membersById}
          onUpdateDisplayName={updateDisplayName}
          activePage={activePage}
          isVisible={activePage === 'memories'}
          onNavigate={handleNavigate}
          isDark={isDark}
          onToggleTheme={toggleTheme}
          onSignOut={signOut}
        />
      </div>

      <BottomNavigation activePage={activePage} onNavigate={handleNavigate} />
    </>
  );
}
