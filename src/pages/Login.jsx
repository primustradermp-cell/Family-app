import { AlertCircle, Heart } from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';

function GoogleMark() {
  return (
    <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function Login({ onSignIn, signingIn, authError, isDark, onToggleTheme }) {
  return (
    <main className="hub-canvas pt-safe pb-safe px-safe flex min-h-screen flex-col items-center justify-center transition-colors duration-200">
      <div
        className="fixed z-20"
        style={{
          top: 'max(1rem, env(safe-area-inset-top))',
          right: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
      </div>

      <div className="w-full max-w-md rounded-sheet border border-cream-300 bg-cream-50 p-7 text-center shadow-card dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-100 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200">
          <Heart className="h-6 w-6 fill-sage-400/30 dark:fill-sage-350/30" strokeWidth={1.9} />
        </div>

        <h1 className="font-brand italic mt-6 text-[30px] font-semibold tracking-[-0.01em] text-charcoal-700 dark:text-charcoal-50 sm:text-[33px]">
          Our Family Hub
        </h1>

        <p className="mt-2.5 text-[15px] leading-relaxed text-charcoal-400 dark:text-charcoal-200">
          A calm, private space for our shared calendar, family plans, and everyday reminders.
        </p>

        {authError && (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-terracotta-200 bg-terracotta-50 px-4 py-3 text-left text-[13.5px] font-medium text-terracotta-600 dark:border-terracotta-300/35 dark:bg-terracotta-300/15 dark:text-terracotta-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{authError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={onSignIn}
          disabled={signingIn}
          className="focus-ring mt-7 inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-full border border-cream-300 bg-cream-200/55 px-6 py-3 text-[15.5px] font-medium text-charcoal-700 shadow-sm transition-all duration-200 hover:border-sage-300 hover:bg-cream-50 hover:shadow-card active:scale-[0.98] disabled:opacity-60 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 dark:hover:border-sage-350/50 dark:hover:bg-charcoal-750"
        >
          <GoogleMark />
          <span>{signingIn ? 'Redirecting to Google…' : 'Continue with Google'}</span>
        </button>

        <p className="mt-6 text-[13px] text-charcoal-400 dark:text-charcoal-200/75">
          Private to our household — synced live across both accounts.
        </p>
      </div>
    </main>
  );
}
