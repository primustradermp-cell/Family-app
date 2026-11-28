import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Plus } from 'lucide-react';

export function MobileQuickAction({ hidden = false, onAddEvent, onAddReminder }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (hidden) setOpen(false);
  }, [hidden]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  if (hidden) return null;

  return (
    <div className="lg:hidden">
      {/* Subtle click-away scrim when menu is open */}
      {open && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-charcoal-900/20 backdrop-blur-[1px] animate-fade-in"
        />
      )}

      <div
        className="fixed z-30 flex flex-col items-end gap-2.5"
        style={{
          bottom: 'max(1.25rem, calc(env(safe-area-inset-bottom) + 0.75rem))',
          right: 'max(1.25rem, env(safe-area-inset-right))',
        }}
      >
        {open && (
          <div
            role="menu"
            aria-label="Quick add menu"
            className="animate-scale-in w-48 origin-bottom-right rounded-2xl border border-cream-300 bg-cream-50/95 p-1.5 shadow-soft backdrop-blur-md dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:shadow-card-dark"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onAddEvent();
              }}
              className="focus-ring flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[15px] font-medium text-charcoal-700 transition-colors hover:bg-cream-200/80 active:scale-[0.98] dark:text-charcoal-50 dark:hover:bg-charcoal-750/70"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sage-100 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200">
                <Calendar className="h-4 w-4" />
              </span>
              <span>Add Event</span>
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onAddReminder();
              }}
              className="focus-ring mt-0.5 flex min-h-[46px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-[15px] font-medium text-charcoal-700 transition-colors hover:bg-cream-200/80 active:scale-[0.98] dark:text-charcoal-50 dark:hover:bg-charcoal-750/70"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-terracotta-100 text-terracotta-600 dark:bg-terracotta-300/20 dark:text-terracotta-200">
                <CheckCircle2 className="h-4 w-4" />
              </span>
              <span>Add Reminder</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="menu"
          aria-label={open ? 'Close quick add menu' : 'Quick add event or reminder'}
          className="focus-ring flex h-[52px] w-[52px] items-center justify-center rounded-full bg-sage-400 text-white shadow-fab transition-all duration-200 hover:bg-sage-500 active:scale-95 dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300"
        >
          <Plus
            className={`h-6 w-6 transition-transform duration-200 ${open ? 'rotate-45' : ''}`}
            strokeWidth={2.4}
          />
        </button>
      </div>
    </div>
  );
}
