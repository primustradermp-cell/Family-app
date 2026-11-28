import { useEffect, useRef, useState } from 'react';
import { Bell, BellOff, Check, Home, Images, KeyRound, LogOut, Pencil, User } from 'lucide-react';
import { formatFriendlyDate, getGreeting } from '../lib/dates';
import { getDefaultNameFromUser } from '../lib/members';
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
  activePage = 'home',
  onNavigate,
  isDark,
  onToggleTheme,
  user,
  membership,
  householdName = 'Our Family',
  onUpdateDisplayName,
  onUpdatePassword,
  pushNotifications,
  onTogglePush,
  onTestPush,
  onSignOut,
}) {
  const [now, setNow] = useState(() => new Date());
  const [menuOpen, setMenuOpen] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [editingPassword, setEditingPassword] = useState(false);
  const [draftPassword, setDraftPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!menuOpen) {
      setEditingName(false);
      setEditingPassword(false);
      setDraftPassword('');
      setPasswordError('');
      return;
    }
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
    membership?.display_name?.trim() || getDefaultNameFromUser(user) || 'Member';
  const initial = displayName.trim().charAt(0).toUpperCase();
  const isOwner = membership?.role !== 'member';

  const handleStartEditName = () => {
    setDraftName(displayName);
    setEditingName(true);
  };

  const handleSaveName = async (e) => {
    e.preventDefault();
    if (!draftName.trim() || savingName || !onUpdateDisplayName) return;
    setSavingName(true);
    const res = await onUpdateDisplayName(draftName.trim());
    setSavingName(false);
    if (!res?.error) {
      setEditingName(false);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    if (savingPassword || !onUpdatePassword) return;
    if (draftPassword.length < 6) {
      setPasswordError('Use at least 6 characters.');
      return;
    }
    setPasswordError('');
    setSavingPassword(true);
    const res = await onUpdatePassword(draftPassword);
    setSavingPassword(false);
    if (res?.error) {
      setPasswordError(res.error.message || 'Could not save password.');
      return;
    }
    setDraftPassword('');
    setEditingPassword(false);
    setMenuOpen(false);
  };

  const profileMenuContent = (
    <div
      role="menu"
      className="animate-scale-in absolute right-0 top-[calc(100%+8px)] z-30 w-64 origin-top-right rounded-2xl border border-cream-300 bg-cream-50 p-2.5 shadow-soft dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark"
    >
      <div className="border-b border-cream-300/80 px-2.5 pb-3 pt-1.5 dark:border-charcoal-750">
        {editingName ? (
          <form onSubmit={handleSaveName} className="space-y-2">
            <label
              htmlFor="display-name-input"
              className="block text-[11px] font-medium uppercase tracking-wider text-charcoal-400 dark:text-charcoal-200/80"
            >
              Your name on items
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="display-name-input"
                type="text"
                maxLength={28}
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder="e.g. Mike, Sarah"
                className="focus-ring min-h-[40px] min-w-0 flex-1 rounded-xl border border-cream-300 bg-cream-200/55 px-3 py-1.5 text-[16px] text-charcoal-700 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 sm:text-sm"
              />
              <button
                type="submit"
                disabled={!draftName.trim() || savingName}
                aria-label="Save name"
                className="focus-ring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-400 text-white transition-colors hover:bg-sage-500 disabled:opacity-50 dark:bg-sage-350 dark:text-charcoal-900"
              >
                <Check className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>
          </form>
        ) : (
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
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

            {onUpdateDisplayName && (
              <button
                type="button"
                onClick={handleStartEditName}
                aria-label="Edit your display name"
                title="Edit your display name"
                className="focus-ring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {pushNotifications && onTogglePush && (
        <div className="mt-1.5 border-b border-cream-300/70 pb-1.5 dark:border-charcoal-750/80">
          <button
            type="button"
            role="menuitem"
            disabled={pushNotifications.busy}
            onClick={onTogglePush}
            className="focus-ring flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-charcoal-600 transition-colors hover:bg-cream-200/75 hover:text-charcoal-700 disabled:opacity-60 dark:text-charcoal-200 dark:hover:bg-charcoal-750/75 dark:hover:text-charcoal-50"
          >
            <span className="inline-flex items-center gap-2.5">
              {pushNotifications.isSubscribed ? (
                <Bell className="h-4 w-4 text-sage-500 dark:text-sage-350" />
              ) : (
                <BellOff className="h-4 w-4 text-charcoal-400 dark:text-charcoal-200/75" />
              )}
              <span>{pushNotifications.busy ? 'Updating…' : 'Notifications'}</span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                pushNotifications.isSubscribed
                  ? 'bg-sage-100 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200'
                  : 'bg-cream-200 text-charcoal-500 dark:bg-charcoal-750 dark:text-charcoal-200'
              }`}
            >
              {pushNotifications.isSubscribed ? 'On' : 'Off'}
            </span>
          </button>

          {pushNotifications.isSubscribed && onTestPush && (
            <button
              type="button"
              role="menuitem"
              disabled={pushNotifications.testing}
              onClick={onTestPush}
              className="focus-ring mt-0.5 flex min-h-[34px] w-full items-center justify-center rounded-xl px-3 py-1 text-[12px] font-medium text-sage-600 transition-colors hover:bg-sage-50 disabled:opacity-60 dark:text-sage-200 dark:hover:bg-sage-350/15"
            >
              {pushNotifications.testing ? 'Sending test ping…' : 'Send test notification'}
            </button>
          )}
        </div>
      )}

      {onUpdatePassword && (
        <div className="mt-1.5 border-b border-cream-300/70 pb-1.5 dark:border-charcoal-750/80">
          {editingPassword ? (
            <form onSubmit={handleSavePassword} className="space-y-2 px-1 py-1">
              <label
                htmlFor="set-password-input"
                className="block text-[11px] font-medium uppercase tracking-wider text-charcoal-400 dark:text-charcoal-200/80"
              >
                New login password
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="set-password-input"
                  type="password"
                  autoComplete="new-password"
                  autoFocus
                  minLength={6}
                  value={draftPassword}
                  onChange={(e) => {
                    setDraftPassword(e.target.value);
                    if (passwordError) setPasswordError('');
                  }}
                  placeholder="Min 6 characters"
                  className="focus-ring min-h-[40px] min-w-0 flex-1 rounded-xl border border-cream-300 bg-cream-200/55 px-3 py-1.5 text-[16px] text-charcoal-700 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 sm:text-sm"
                />
                <button
                  type="submit"
                  disabled={draftPassword.length < 6 || savingPassword}
                  aria-label="Save password"
                  className="focus-ring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-400 text-white transition-colors hover:bg-sage-500 disabled:opacity-50 dark:bg-sage-350 dark:text-charcoal-900"
                >
                  <Check className="h-4 w-4" strokeWidth={2.5} />
                </button>
              </div>
              {passwordError && (
                <p className="text-[11.5px] font-medium text-terracotta-600 dark:text-terracotta-200">
                  {passwordError}
                </p>
              )}
            </form>
          ) : (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setEditingName(false);
                setEditingPassword(true);
              }}
              className="focus-ring flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-charcoal-600 transition-colors hover:bg-cream-200/75 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750/75 dark:hover:text-charcoal-50"
            >
              <KeyRound className="h-4 w-4 text-sage-500 dark:text-sage-350" />
              <span>Set / change password</span>
            </button>
          )}
        </div>
      )}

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
  );

  return (
    <header className="pt-safe pb-5 sm:pb-7 lg:pt-8">
      <div className="flex items-start justify-between gap-3 sm:items-end">
        {/* Left: Stylish Italic Title + Prominent Greeting & Date */}
        <div className="min-w-0 flex-1 space-y-1">
          <h1 className="font-brand italic pr-1.5 text-[28px] font-semibold leading-[1.18] tracking-[-0.01em] text-charcoal-700 [text-shadow:0_1px_12px_rgba(245,242,234,0.95)] dark:text-charcoal-50 dark:[text-shadow:0_1px_12px_rgba(38,31,27,0.65)] sm:text-[36px]">
            Our Family Hub
          </h1>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[14.5px] sm:text-[15.5px]">
              <span className="font-semibold text-charcoal-700 dark:text-charcoal-50">
                {greeting.text}{' '}
                <span aria-hidden="true" className="ml-0.5">
                  {greeting.icon}
                </span>
              </span>
              <span aria-hidden="true" className="text-charcoal-500/60 dark:text-charcoal-400">
                •
              </span>
              <span className="font-semibold text-charcoal-700/85 dark:text-charcoal-200">
                {friendlyDate}
              </span>
            </div>

            {/* Compact mobile sync badge */}
            <div
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition-colors duration-300 sm:hidden ${syncStyle.badge}`}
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

        {/* Right: Desktop Nav + Sync badge + Theme Toggle + Profile Menu */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
          {onNavigate && (
            <nav
              aria-label="Desktop navigation"
              className="hidden items-center rounded-full border border-cream-300 bg-cream-50/90 p-1 shadow-card backdrop-blur-sm dark:border-charcoal-750 dark:bg-charcoal-800/90 dark:shadow-card-dark lg:inline-flex"
            >
              <button
                type="button"
                onClick={() => onNavigate('home')}
                aria-current={activePage === 'home' ? 'page' : undefined}
                className={`focus-ring inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all ${
                  activePage === 'home'
                    ? 'bg-gradient-to-b from-sage-400 to-sage-500 text-white shadow-elevated -translate-y-[0.5px] dark:from-sage-350 dark:to-sage-400 dark:text-charcoal-900 dark:shadow-elevated-dark'
                    : 'text-charcoal-600 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:text-charcoal-50'
                }`}
              >
                <Home className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>Home</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('memories')}
                aria-current={activePage === 'memories' ? 'page' : undefined}
                className={`focus-ring inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition-all ${
                  activePage === 'memories'
                    ? 'bg-gradient-to-b from-sage-400 to-sage-500 text-white shadow-elevated -translate-y-[0.5px] dark:from-sage-350 dark:to-sage-400 dark:text-charcoal-900 dark:shadow-elevated-dark'
                    : 'text-charcoal-600 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:text-charcoal-50'
                }`}
              >
                <Images className="h-3.5 w-3.5" strokeWidth={2.2} />
                <span>Memories</span>
              </button>
            </nav>
          )}

          <div
            role="status"
            aria-live="polite"
            className={`hidden items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors duration-300 sm:inline-flex ${syncStyle.badge}`}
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

          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="Account and display name menu"
              className="focus-ring inline-flex h-11 items-center gap-2 rounded-full border border-cream-300 bg-cream-50/95 px-2.5 shadow-card transition-all duration-200 hover:border-sage-300 active:scale-95 dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark dark:hover:border-sage-350/50 sm:pl-2 sm:pr-3.5"
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold ${
                  isOwner
                    ? 'bg-sage-400 text-white dark:bg-sage-350 dark:text-charcoal-900'
                    : 'bg-terracotta-400 text-white dark:bg-terracotta-300 dark:text-charcoal-900'
                }`}
              >
                {initial || <User className="h-4 w-4" />}
              </span>
              <span className="hidden max-w-[96px] truncate text-xs font-medium text-charcoal-700 dark:text-charcoal-50 sm:inline">
                {displayName}
              </span>
            </button>

            {menuOpen && profileMenuContent}
          </div>
        </div>
      </div>
    </header>
  );
}
