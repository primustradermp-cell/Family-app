import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronRight } from 'lucide-react';
import { QuickAddReminder } from './QuickAddReminder';
import { ReminderItem } from './ReminderItem';

export function ReminderBoard({
  activeReminders,
  completedReminders,
  loading,
  onAddReminder,
  onToggleComplete,
  onTogglePin,
  onUpdateReminder,
  onDeleteReminder,
}) {
  const [showCompleted, setShowCompleted] = useState(false);

  return (
    <section
      aria-label="Key Reminders"
      className="rounded-card border border-cream-300/90 bg-white p-5 shadow-card transition-colors duration-200 dark:border-charcoal-700/60 dark:bg-charcoal-800 dark:shadow-card-dark sm:p-6"
    >
      {/* Section Heading */}
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-charcoal-700 dark:text-charcoal-50 sm:text-xl">
          Key Reminders
        </h2>
        <p className="mt-0.5 text-sm text-charcoal-500 dark:text-charcoal-200">
          The little things that keep us organised.
        </p>
      </div>

      {/* Quick-add bar */}
      <div className="mt-5">
        <QuickAddReminder onAdd={onAddReminder} />
      </div>

      {/* Active reminders list */}
      <div className="mt-4 space-y-2.5">
        {loading ? (
          <div className="space-y-2.5">
            <div className="h-[66px] animate-pulse rounded-2xl bg-cream-200/70 dark:bg-charcoal-700/40" />
            <div className="h-[66px] animate-pulse rounded-2xl bg-cream-200/50 dark:bg-charcoal-700/30" />
            <div className="h-[66px] animate-pulse rounded-2xl bg-cream-200/40 dark:bg-charcoal-700/20" />
          </div>
        ) : activeReminders.length > 0 ? (
          activeReminders.map((reminder) => (
            <ReminderItem
              key={reminder.id}
              reminder={reminder}
              onToggleComplete={onToggleComplete}
              onTogglePin={onTogglePin}
              onUpdate={onUpdateReminder}
              onDelete={onDeleteReminder}
            />
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-cream-300 bg-cream-50/70 px-5 py-8 text-center dark:border-charcoal-700/70 dark:bg-charcoal-850/50">
            <CheckCircle2 className="mx-auto h-6 w-6 text-sage-400/80" strokeWidth={1.7} />
            <p className="mt-2.5 text-sm font-medium text-charcoal-700 dark:text-charcoal-50">
              All caught up for now.
            </p>
            <p className="mt-1 text-xs text-charcoal-500 dark:text-charcoal-200">
              Jot down a quick note above whenever something comes to mind.
            </p>
          </div>
        )}
      </div>

      {/* Collapsible Completed section */}
      {!loading && completedReminders.length > 0 && (
        <div className="mt-5 border-t border-cream-300/80 pt-4 dark:border-charcoal-700/60">
          <button
            type="button"
            onClick={() => setShowCompleted((prev) => !prev)}
            aria-expanded={showCompleted}
            className="focus-ring flex w-full items-center justify-between rounded-xl px-1.5 py-1.5 text-left text-xs font-medium text-charcoal-500 transition-colors hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:text-charcoal-50"
          >
            <span className="inline-flex items-center gap-1.5">
              {showCompleted ? (
                <ChevronDown className="h-4 w-4 text-charcoal-400" />
              ) : (
                <ChevronRight className="h-4 w-4 text-charcoal-400" />
              )}
              <span>Completed</span>
            </span>
            <span className="rounded-full bg-sage-100/90 px-2.5 py-0.5 text-[11px] font-medium text-sage-600 dark:bg-sage-500/15 dark:text-sage-300">
              {completedReminders.length}
            </span>
          </button>

          {showCompleted && (
            <div className="mt-2.5 space-y-2 animate-fade-in">
              {completedReminders.map((reminder) => (
                <ReminderItem
                  key={reminder.id}
                  reminder={reminder}
                  onToggleComplete={onToggleComplete}
                  onTogglePin={onTogglePin}
                  onUpdate={onUpdateReminder}
                  onDelete={onDeleteReminder}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
