import { useEffect } from 'react';
import { Archive, X } from 'lucide-react';
import { ReminderItem } from './ReminderItem';

export function ArchivedRemindersModal({
  isOpen,
  archivedReminders,
  membersById,
  currentUser,
  onClose,
  onToggleComplete,
  onTogglePin,
  onUpdateReminder,
  onDeleteReminder,
}) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="archived-reminders-title"
      className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal-900/40 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pb-safe animate-slide-up flex max-h-[85vh] w-full max-w-md flex-col rounded-t-sheet border border-cream-300 bg-cream-50 px-5 pt-3 shadow-soft dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark sm:rounded-sheet sm:p-6">
        <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-cream-300 dark:bg-charcoal-750 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="archived-reminders-title"
              className="text-[20px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50"
            >
              Archived Reminders
            </h3>
            <p className="mt-0.5 text-[13px] text-charcoal-400 dark:text-charcoal-200">
              Completed reminders move here automatically after 24 hours.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close archived reminders"
            className="focus-ring -mr-1 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-0.5">
          {archivedReminders.length > 0 ? (
            archivedReminders.map((reminder) => (
              <ReminderItem
                key={reminder.id}
                reminder={reminder}
                membersById={membersById}
                currentUser={currentUser}
                onToggleComplete={onToggleComplete}
                onTogglePin={onTogglePin}
                onUpdate={onUpdateReminder}
                onDelete={onDeleteReminder}
              />
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-cream-300 bg-cream-200/45 px-4 py-8 text-center dark:border-charcoal-750 dark:bg-charcoal-850/60">
              <Archive
                className="mx-auto h-5 w-5 text-charcoal-400 dark:text-charcoal-200/75"
                strokeWidth={1.7}
              />
              <p className="mt-2 text-[14.5px] font-medium text-charcoal-700 dark:text-charcoal-50">
                Nothing archived yet.
              </p>
              <p className="mt-0.5 text-[13px] text-charcoal-400 dark:text-charcoal-200">
                Once a completed reminder is 24 hours old, it will quietly appear here.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
