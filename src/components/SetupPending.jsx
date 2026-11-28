import { useState } from 'react';
import { Check, Copy, Home, LogOut, RefreshCw } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

export function SetupPending({
  mode = 'no-household', // 'no-household' | 'missing-env'
  user,
  onRetry,
  onSignOut,
  isDark,
  onToggleTheme,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopyId = async () => {
    if (!user?.id) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard API may be unavailable on non-HTTPS origins
    }
  };

  return (
    <div className="hub-canvas pt-safe pb-safe px-safe flex min-h-screen flex-col items-center justify-center">
      <div
        className="fixed z-20"
        style={{
          top: 'max(1rem, env(safe-area-inset-top))',
          right: 'max(1rem, env(safe-area-inset-right))',
        }}
      >
        <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
      </div>

      <div className="w-full max-w-md rounded-sheet border border-cream-300 bg-cream-50 p-7 text-center shadow-card dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sage-100 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200">
          <Home className="h-7 w-7" strokeWidth={1.8} />
        </div>

        {mode === 'missing-env' ? (
          <>
            <h1 className="mt-5 text-[24px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50">
              Connect Supabase
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-charcoal-500 dark:text-charcoal-200">
              Add your{' '}
              <code className="rounded bg-cream-200 px-1.5 py-0.5 text-xs dark:bg-charcoal-750">
                VITE_SUPABASE_URL
              </code>{' '}
              and{' '}
              <code className="rounded bg-cream-200 px-1.5 py-0.5 text-xs dark:bg-charcoal-750">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              environment variables to connect Our Family Hub.
            </p>
            <p className="mt-4 text-[13px] text-charcoal-400 dark:text-charcoal-200/75">
              See <span className="font-medium">README.md</span> for the step-by-step Supabase and deployment guide.
            </p>
          </>
        ) : (
          <>
            <h1 className="mt-5 text-[24px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50">
              Almost home
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-charcoal-500 dark:text-charcoal-200">
              You're signed in{user?.email ? ` as ${user.email}` : ''}, and your account is ready to be linked to your shared household.
            </p>

            {user?.id && (
              <div className="mt-5 rounded-2xl border border-cream-300 bg-cream-200/55 p-3.5 text-left dark:border-charcoal-750 dark:bg-charcoal-850">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-charcoal-400 dark:text-charcoal-200/80">
                    Your User ID
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="focus-ring inline-flex min-h-[34px] items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-sage-600 transition-colors hover:bg-sage-100 dark:text-sage-200 dark:hover:bg-sage-350/20"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1 break-all font-mono text-xs text-charcoal-700 dark:text-charcoal-200">
                  {user.id}
                </p>
              </div>
            )}

            <p className="mt-4 text-[13px] leading-relaxed text-charcoal-400 dark:text-charcoal-200/75">
              Run the household setup SQL in Supabase with your User ID, then tap below.
            </p>

            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={onRetry}
                className="focus-ring inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-sage-400 px-6 py-2.5 text-[15px] font-medium text-white shadow-sm transition-all hover:bg-sage-500 active:scale-[0.98] dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Check again</span>
              </button>

              <button
                type="button"
                onClick={onSignOut}
                className="focus-ring inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-cream-300 px-5 py-2.5 text-[15px] font-medium text-charcoal-500 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:border-charcoal-750 dark:text-charcoal-200 dark:hover:bg-charcoal-750"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
