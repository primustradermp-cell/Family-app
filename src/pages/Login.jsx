import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Heart } from 'lucide-react';
import { ThemeToggle } from '../components/ThemeToggle';

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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

export function Login({
  onSignInWithPassword,
  onSignInWithGoogle,
  signingIn,
  authError,
  isDark,
  onToggleTheme,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (signingIn || !onSignInWithPassword) return;
    await onSignInWithPassword(email, password);
  };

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

      <div className="w-full max-w-md rounded-sheet border border-cream-300 bg-cream-50/95 p-7 text-center shadow-card backdrop-blur-sm dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:shadow-card-dark sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-100 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200">
          <Heart className="h-6 w-6 fill-sage-400/30 dark:fill-sage-350/30" strokeWidth={1.9} />
        </div>

        <h1 className="font-brand italic mt-5 text-[30px] font-semibold tracking-[-0.01em] text-charcoal-700 dark:text-charcoal-50 sm:text-[33px]">
          Our Family Hub
        </h1>

        <p className="mt-2 text-[14.5px] leading-relaxed text-charcoal-500 dark:text-charcoal-200">
          A calm, private space for our shared calendar, memories, and everyday reminders.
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

        {/* Primary in-app Email & Password sign-in (works natively with iPhone Face ID / Passwords) */}
        <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-3.5 text-left">
          <div>
            <label
              htmlFor="login-email"
              className="block text-[13px] font-medium text-charcoal-500 dark:text-charcoal-200"
            >
              Email
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              required
              disabled={signingIn}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="focus-ring mt-1.5 min-h-[48px] w-full rounded-xl border border-cream-300 bg-cream-200/50 px-3.5 py-2.5 text-[16px] text-charcoal-700 placeholder:text-charcoal-400 transition-colors focus:border-sage-400 focus:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 dark:placeholder:text-charcoal-200/60 dark:focus:border-sage-350 sm:text-[15px]"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-[13px] font-medium text-charcoal-500 dark:text-charcoal-200"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                disabled={signingIn}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="focus-ring min-h-[48px] w-full rounded-xl border border-cream-300 bg-cream-200/50 py-2.5 pl-3.5 pr-12 text-[16px] text-charcoal-700 placeholder:text-charcoal-400 transition-colors focus:border-sage-400 focus:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 dark:placeholder:text-charcoal-200/60 dark:focus:border-sage-350 sm:text-[15px]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="focus-ring absolute right-1.5 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-charcoal-400 transition-colors hover:text-charcoal-700 dark:text-charcoal-200/75 dark:hover:text-charcoal-50"
              >
                {showPassword ? (
                  <EyeOff className="h-[18px] w-[18px]" />
                ) : (
                  <Eye className="h-[18px] w-[18px]" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={signingIn || !email.trim() || !password}
            className="focus-ring mt-2 inline-flex min-h-[52px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sage-400 to-sage-500 px-6 py-3 text-[15.5px] font-semibold text-white shadow-elevated transition-all duration-150 hover:from-sage-400 hover:to-sage-600 active:scale-[0.98] disabled:opacity-55 dark:from-sage-350 dark:to-sage-400 dark:text-charcoal-900 dark:shadow-elevated-dark"
          >
            {signingIn ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        {/* Quiet secondary Google fallback */}
        {onSignInWithGoogle && (
          <div className="mt-5">
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-cream-300/80 dark:bg-charcoal-750" />
              <span className="text-[11.5px] font-medium uppercase tracking-wider text-charcoal-400 dark:text-charcoal-200/60">
                or
              </span>
              <div className="h-px flex-1 bg-cream-300/80 dark:bg-charcoal-750" />
            </div>

            <button
              type="button"
              onClick={onSignInWithGoogle}
              disabled={signingIn}
              className="focus-ring mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-full border border-cream-300/90 bg-cream-200/45 px-5 py-2.5 text-[14px] font-medium text-charcoal-600 transition-all duration-150 hover:border-sage-300 hover:bg-cream-50 hover:text-charcoal-700 active:scale-[0.98] disabled:opacity-60 dark:border-charcoal-750 dark:bg-charcoal-850/75 dark:text-charcoal-200 dark:hover:border-sage-350/45 dark:hover:text-charcoal-50"
            >
              <GoogleMark />
              <span>Continue with Google</span>
            </button>
          </div>
        )}

        <p className="mt-6 text-[12.5px] text-charcoal-400 dark:text-charcoal-200/75">
          Private to our household — synced live across both accounts.
        </p>
      </div>
    </main>
  );
}
