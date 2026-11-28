import { useMemo, useState } from 'react';
import { Archive, CheckCircle2, ChevronDown, ChevronRight, Pin } from 'lucide-react';
import { QuickAddReminder } from './QuickAddReminder';
import { ReminderItem } from './ReminderItem';

export function ReminderBoard({
  activeReminders,
  completedReminders,
  archivedCount = 0,
  suggestions = [],
  membersById,
  currentUser,
  loading,
  quickAddInputRef,
  onAddReminder,
  onToggleComplete,
  onTogglePin,
  onUpdateReminder,
  onDeleteReminder,
  onOpenArchived,
}) {
  const [showCompleted, setShowCompleted] = useState(false);

  const { pinnedReminders, regularReminders } = useMemo(() => {
    const pinned = [];
    const regular = [];
    for (const item of activeReminders) {
      if (item.is_pinned) {
        pinned.push(item);
      } else {
        regular.push(item);
      }
    }
    return { pinnedReminders: pinned, regularReminders: regular };
  }, [activeReminders]);

  return (
    <section
      id="key-reminders"
      aria-label="Key Reminders"
      className="rounded-card border border-cream-300/95 bg-cream-50/95 p-4 shadow-card backdrop-blur-sm transition-colors duration-200 dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:shadow-card-dark sm:p-6"
    >
      {/* Section Heading */}
      <div>
        <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50 sm:text-[21px]">
          Key Reminders
        </h2>
        <p className="mt-0.5 text-[13.5px] text-charcoal-400 dark:text-charcoal-200 sm:text-sm">
          The little things that keep us organised.
        </p>
      </div>

      {/* Quick-add bar */}
      <div className="mt-4 sm:mt-5">
        <QuickAddReminder
          onAdd={onAddReminder}
          inputRef={quickAddInputRef}
          suggestions={suggestions}
        />
      </div>

      {/* Pinned & Active Reminders */}
      <div className="mt-4 space-y-4">
        {loading ? (
          <div className="space-y-2.5">
            <div className="h-[68px] animate-pulse rounded-2xl bg-cream-200/80 dark:bg-charcoal-750/50" />
            <div className="h-[68px] animate-pulse rounded-2xl bg-cream-200/55 dark:bg-charcoal-750/35" />
            <div className="h-[68px] animate-pulse rounded-2xl bg-cream-200/40 dark:bg-charcoal-750/25" />
          </div>
        ) : activeReminders.length > 0 ? (
          <>
            {pinnedReminders.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 px-1 text-[11.5px] font-medium uppercase tracking-wider text-terracotta-500 dark:text-terracotta-300">
                  <Pin className="h-3 w-3 fill-current" />
                  <span>Pinned</span>
                </div>
                <div className="space-y-2">
                  {pinnedReminders.map((reminder) => (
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
                  ))}
                </div>
              </div>
            )}

            {regularReminders.length > 0 && (
              <div className="space-y-2">
                {pinnedReminders.length > 0 && (
                  <p className="px-1 text-[11.5px] font-medium uppercase tracking-wider text-charcoal-400 dark:text-charcoal-200/80">
                    Active
                  </p>
                )}
                <div className="space-y-2">
                  {regularReminders.map((reminder) => (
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
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-cream-300 bg-cream-200/45 px-4 py-5 text-center dark:border-charcoal-750 dark:bg-charcoal-850/60 sm:py-7">
            <CheckCircle2
              className="mx-auto h-5 w-5 text-sage-400 dark:text-sage-350"
              strokeWidth={1.8}
            />
            <p className="mt-2 text-[15px] font-medium text-charcoal-700 dark:text-charcoal-50">
              All caught up for now.
            </p>
            <p className="mt-0.5 text-[13.5px] text-charcoal-400 dark:text-charcoal-200">
              Jot down a quick note whenever something comes to mind.
            </p>
          </div>
        )}
      </div>

      {/* Collapsible Completed section (auto-archives items after 24 hours) */}
      {!loading && completedReminders.length > 0 && (
        <div className="mt-5 border-t border-cream-300/90 pt-3.5 dark:border-charcoal-750">
          <button
            type="button"
            onClick={() => setShowCompleted((prev) => !prev)}
            aria-expanded={showCompleted}
            className="focus-ring flex min-h-[44px] w-full items-center justify-between rounded-xl px-2 py-1.5 text-left text-[13.5px] font-medium text-charcoal-500 transition-colors hover:bg-cream-200/60 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750/50 dark:hover:text-charcoal-50"
          >
            <span className="inline-flex items-center gap-1.5">
              {showCompleted ? (
                <ChevronDown className="h-4 w-4 text-charcoal-400 dark:text-charcoal-200" />
              ) : (
                <ChevronRight className="h-4 w-4 text-charcoal-400 dark:text-charcoal-200" />
              )}
              <span>Completed</span>
            </span>
            <span className="rounded-full bg-sage-100/90 px-2.5 py-0.5 text-xs font-medium text-sage-600 dark:bg-sage-350/20 dark:text-sage-200">
              {completedReminders.length}
            </span>
          </button>

          {showCompleted && (
            <div className="mt-2 space-y-2 animate-fade-in">
              {completedReminders.map((reminder) => (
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
              ))}
            </div>
          )}
        </div>
      )}

      {/* Discreet tucked-away Archived button at the bottom */}
      {!loading && onOpenArchived && (
        <div className="mt-4 flex justify-end pt-1">
          <button
            type="button"
            onClick={onOpenArchived}
            className="focus-ring inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium text-charcoal-400/80 transition-colors hover:bg-cream-200/70 hover:text-charcoal-600 dark:text-charcoal-200/55 dark:hover:bg-charcoal-750/60 dark:hover:text-charcoal-200"
          >
            <Archive className="h-3.5 w-3.5 opacity-80" />
            <span>
              Archived{archivedCount > 0 ? ` (${archivedCount})` : ''}
            </span>
          </button>
        </div>
      )}
    </section>
  );
}
