import { useEffect, useRef, useState } from 'react';
import { LogOut, User } from 'lucide-react';
import { formatFriendlyDate, getGreeting } from '../lib/dates';
import { ThemeToggle } from './ThemeToggle';

const SYNC_STYLES = {
  synced: {
    dot: 'bg-sage-400 dark:bg-sage-350',
    ring: 'bg-sage-400/25 dark:bg-sage-350/25',
    text: 'Both synced',
    badge:
      'border-sage-200/80 bg-sage-50/95 text-sage-600 dark:border-sage-350/30 dark:bg-sage-350/15 dark:text-sage-200',
  },
  connecting: {
    dot: 'bg-amber-400/80 animate-pulse',
    ring: '',
    text: 'Connecting…',
    badge:
      'border-cream-300 bg-cream-50/90 text-charcoal-500 dark:border-charcoal-750 dark:bg-charcoal-800 dark:text-charcoal-200',
  },
  offline: {
    dot: 'bg-terracotta-400 dark:bg-terracotta-300',
    ring: '',
    text: 'Offline',
    badge:
      'border-terracotta-200/80 bg-terracotta-50 text-terracotta-600 dark:border-terracotta-300/35 dark:bg-terracotta-300/15 dark:text-terracotta-200',
  },
  reconnecting: {
    dot: 'bg-terracotta-400 dark:bg-terracotta-300 animate-pulse',
    ring: '',
    text: 'Reconnecting…',
    badge:
      'border-terracotta-200/80 bg-terracotta-50 text-terracotta-600 dark:border-terracotta-300/35 dark:bg-terracotta-300/15 dark:text-terracotta-200',
  },
};

export function Header({
  syncState = 'connecting',
  isDark,
  onToggleTheme,
  user,
  householdName = 'Our Family',
  onSignOut,
}) {
  const [now, setNow] = useState(() => new Date());
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const greeting = getGreeting(now);
  const friendlyDate = formatFriendlyDate(now);
  const syncStyle = SYNC_STYLES[syncState] || SYNC_STYLES.connecting;

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split('@')[0] ||
    'Member';
  const initial = displayName.trim().charAt(0).toUpperCase();

  return (
    <header className="pt-safe pb-5 sm:pb-7 lg:pt-8">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between">
        {/* Left: Title + Greeting & Date */}
        <div className="min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-3">
            <h1 className="truncate text-[28px] font-semibold leading-tight tracking-[-0.02em] text-charcoal-700 dark:text-charcoal-50 sm:text-[32px]">
              Our Family Hub
            </h1>

            {/* Compact mobile controls: Theme toggle + discreet profile menu */}
            <div className="flex shrink-0 items-center gap-2 sm:hidden">
              <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="Account menu"
                  className="focus-ring inline-flex h-11 w-11 items-center justify-center rounded-full border border-cream-300 bg-cream-50/95 text-sm font-semibold text-sage-600 shadow-card transition-all duration-200 hover:border-sage-300 active:scale-95 dark:border-charcoal-750 dark:bg-charcoal-800 dark:text-sage-200 dark:shadow-card-dark"
                >
                  {initial || <User className="h-[18px] w-[18px]" />}
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="animate-scale-in absolute right-0 top-[calc(100%+8px)] z-30 w-60 origin-top-right rounded-2xl border border-cream-300 bg-cream-50 p-2 shadow-soft dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark"
                  >
                    <div className="border-b border-cream-300/80 px-3 py-2.5 dark:border-charcoal-750">
                      <p className="truncate text-sm font-semibold text-charcoal-700 dark:text-charcoal-50">
                        {displayName}
                      </p>
                      {user?.email && (
                        <p className="mt-0.5 truncate text-xs text-charcoal-400 dark:text-charcoal-200">
                          {user.email}
                        </p>
                      )}
                      <p className="mt-1 text-[11px] font-medium text-sage-600 dark:text-sage-350">
                        {householdName}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onSignOut();
                      }}
                      className="focus-ring mt-1.5 flex min-h-[44px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-terracotta-600 transition-colors hover:bg-terracotta-50 dark:text-terracotta-200 dark:hover:bg-terracotta-300/15"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Greeting, date, and compact inline sync pill on mobile */}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14px] text-charcoal-400 dark:text-charcoal-200 sm:text-[15px]">
              <span className="font-medium text-charcoal-700/90 dark:text-charcoal-50/90">
                {greeting.text}{' '}
                <span aria-hidden="true" className="ml-0.5">
                  {greeting.icon}
                </span>
              </span>
              <span aria-hidden="true" className="text-cream-300 dark:text-charcoal-750">
                •
              </span>
              <span>{friendlyDate}</span>
            </div>

            {/* Compact mobile sync badge */}
            <div
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-300 sm:hidden ${syncStyle.badge}`}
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
          </div>
        </div>

        {/* Desktop controls & sync badge */}
        <div className="hidden items-center gap-2.5 sm:flex">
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

          <ThemeToggle isDark={isDark} onToggle={onToggleTheme} />

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title={user?.email ? `Sign out (${user.email})` : 'Sign out'}
            className="focus-ring inline-flex h-11 items-center gap-1.5 rounded-full border border-cream-300 bg-cream-50/95 px-4 text-xs font-medium text-charcoal-500 shadow-card transition-all duration-200 hover:border-terracotta-200 hover:text-terracotta-600 active:scale-95 dark:border-charcoal-750 dark:bg-charcoal-800 dark:text-charcoal-200 dark:shadow-card-dark dark:hover:border-terracotta-300/45 dark:hover:text-terracotta-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
