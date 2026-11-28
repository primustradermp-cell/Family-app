import { AlertCircle, LogOut, RefreshCw } from 'lucide-react';
import { LoadingSkeleton } from './components/LoadingSkeleton';
import { SetupPending } from './components/SetupPending';
import { ThemeToggle } from './components/ThemeToggle';
import { useAuth } from './hooks/useAuth';
import { useHousehold } from './hooks/useHousehold';
import { useTheme } from './hooks/useTheme';
import { isSupabaseConfigured } from './lib/supabase';
import { Home } from './pages/Home';
import { Login } from './pages/Login';

export default function App() {
  const { isDark, toggleTheme } = useTheme();
  const { user, loading: authLoading, signingIn, authError, signInWithGoogle, signOut } =
    useAuth();
  const {
    household,
    loading: householdLoading,
    error: householdError,
    refetch: refetchHousehold,
  } = useHousehold(user?.id);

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
        onSignIn={signInWithGoogle}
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
      <main className="flex min-h-screen flex-col items-center justify-center bg-cream-100 px-4 py-10 dark:bg-charcoal-900">
        <div className="fixed right-5 top-5">
          <ThemeToggle isDark={isDark} onToggle={toggleTheme} />
        </div>
        <div className="w-full max-w-md rounded-sheet border border-cream-300 bg-white p-8 text-center shadow-card dark:border-charcoal-700/70 dark:bg-charcoal-800">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-terracotta-100 text-terracotta-600 dark:bg-terracotta-400/20 dark:text-terracotta-200">
            <AlertCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-charcoal-700 dark:text-charcoal-50">
            Could not load your household
          </h1>
          <p className="mt-2 text-sm text-charcoal-500 dark:text-charcoal-200">
            {householdError}
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={refetchHousehold}
              className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-sage-400 px-5 py-2.5 text-sm font-medium text-white hover:bg-sage-500 dark:bg-sage-500"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Try again</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-cream-300 px-5 py-2.5 text-sm font-medium text-charcoal-500 hover:bg-cream-100 dark:border-charcoal-700 dark:text-charcoal-200"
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
    <Home
      user={user}
      household={household}
      isDark={isDark}
      onToggleTheme={toggleTheme}
      onSignOut={signOut}
    />
  );
}
