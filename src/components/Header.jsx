import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { formatFriendlyDate, getGreeting } from '../lib/dates';
import { ThemeToggle } from './ThemeToggle';

const SYNC_STYLES = {
  synced: {
    dot: 'bg-sage-400 dark:bg-sage-300',
    ring: 'bg-sage-400/25',
    text: 'Both synced',
    badge:
      'border-sage-200/80 bg-sage-50/90 text-sage-600 dark:border-sage-500/25 dark:bg-sage-500/10 dark:text-sage-300',
  },
  connecting: {
    dot: 'bg-amber-400/80 animate-pulse',
    ring: '',
    text: 'Connecting…',
    badge:
      'border-cream-300 bg-white/80 text-charcoal-500 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-charcoal-200',
  },
  offline: {
    dot: 'bg-terracotta-400',
    ring: '',
    text: 'Offline',
    badge:
      'border-terracotta-200/80 bg-terracotta-50 text-terracotta-600 dark:border-terracotta-400/30 dark:bg-terracotta-400/15 dark:text-terracotta-200',
  },
  reconnecting: {
    dot: 'bg-terracotta-400 animate-pulse',
    ring: '',
    text: 'Reconnecting…',
    badge:
      'border-terracotta-200/80 bg-terracotta-50 text-terracotta-600 dark:border-terracotta-400/30 dark:bg-terracotta-400/15 dark:text-terracotta-200',
  },
};

export function Header({ syncState = 'connecting', isDark, onToggleTheme, user, onSignOut }) {
  const [now, setNow] = useState(() => new Date());

  // Refresh greeting & date once a minute in case the tab stays open across midnight
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const greeting = getGreeting(now);
  const friendlyDate = formatFriendlyDate(now);
  const syncStyle = SYNC_STYLES[syncState] || SYNC_STYLES.connecting;

  return (
    <header className="pb-6 pt-6 sm:pb-8 sm:pt-9">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-3 sm:justify-start">
            <h1 className="text-[26px] font-semibold tracking-tight text-charcoal-700 dark:text-charcoal-50 sm:text-[32px]">
              Our Family Hub
            </h1>

            {/* Compact controls sit neatly beside heading on mobile */}
            <div className="flex items-center gap-2 sm:hidden">
              <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Sign out"
                title={user?.email ? `Sign out (${user.email})` : 'Sign out'}
                className="focus-ring inline-flex h-10 w-10 items-center justify-center rounded-full border border-cream-300 bg-white/90 text-charcoal-500 shadow-sm transition-all duration-200 hover:border-terracotta-200 hover:text-terracotta-600 active:scale-95 dark:border-charcoal-700/80 dark:bg-charcoal-800 dark:text-charcoal-200 dark:hover:border-terracotta-400/40 dark:hover:text-terracotta-200"
              >
                <LogOut className="h-[17px] w-[17px]" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] text-charcoal-500 dark:text-charcoal-200">
            <span className="font-medium text-charcoal-700/90 dark:text-charcoal-50/90">
              {greeting.text}{' '}
              <span aria-hidden="true" className="ml-0.5">
                {greeting.icon}
              </span>
            </span>
            <span aria-hidden="true" className="text-cream-300 dark:text-charcoal-700">
              •
            </span>
            <span>{friendlyDate}</span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2.5 sm:justify-end">
          <div
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-300 ${syncStyle.badge}`}
          >
            <span className="relative flex h-2 w-2">
              {syncState === 'synced' && (
                <span
                  className={`absolute inline-flex h-full w-full rounded-full ${syncStyle.ring}`}
                />
              )}
              <span className={`relative inline-flex h-2 w-2 rounded-full ${syncStyle.dot}`} />
            </span>
            <span>{syncStyle.text}</span>
          </div>

          {/* Desktop controls */}
          <div className="hidden items-center gap-2 sm:flex">
            <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              title={user?.email ? `Sign out (${user.email})` : 'Sign out'}
              className="focus-ring inline-flex h-10 items-center gap-1.5 rounded-full border border-cream-300 bg-white/90 px-3.5 text-xs font-medium text-charcoal-500 shadow-sm transition-all duration-200 hover:border-terracotta-200 hover:text-terracotta-600 active:scale-95 dark:border-charcoal-700/80 dark:bg-charcoal-800 dark:text-charcoal-200 dark:hover:border-terracotta-400/40 dark:hover:text-terracotta-200"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
