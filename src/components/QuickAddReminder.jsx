import { useState } from 'react';
import { Calendar, Pin, Plus, SlidersHorizontal, X } from 'lucide-react';
import { CATEGORIES } from '../lib/categories';

export function QuickAddReminder({ onAdd }) {
  const [title, setTitle] = useState('');
  const [showOptions, setShowOptions] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [category, setCategory] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const hasExtras = Boolean(dueDate || category || isPinned);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    const result = await onAdd({
      title: trimmed,
      due_date: dueDate || null,
      category: category || null,
      is_pinned: isPinned,
    });
    setSubmitting(false);

    if (!result?.error) {
      setTitle('');
      setDueDate('');
      setCategory('');
      setIsPinned(false);
      setShowOptions(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-2.5">
      <div className="flex items-center gap-2 rounded-2xl border border-cream-300 bg-cream-50/90 p-1.5 pl-4 transition-all duration-200 focus-within:border-sage-400 focus-within:bg-white focus-within:shadow-sm dark:border-charcoal-700/80 dark:bg-charcoal-850/90 dark:focus-within:border-sage-400 dark:focus-within:bg-charcoal-850">
        <label htmlFor="quick-add-reminder" className="sr-only">
          Add a reminder
        </label>
        <input
          id="quick-add-reminder"
          type="text"
          maxLength={180}
          placeholder="Add a reminder..."
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={submitting}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-charcoal-700 placeholder:text-charcoal-400 focus:outline-none dark:text-charcoal-50"
        />

        <button
          type="button"
          onClick={() => setShowOptions((prev) => !prev)}
          aria-expanded={showOptions}
          aria-label="Optional reminder details"
          title="Add due date, category, or pin"
          className={`focus-ring relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-colors ${
            showOptions || hasExtras
              ? 'bg-sage-100 text-sage-600 dark:bg-sage-500/20 dark:text-sage-300'
              : 'text-charcoal-400 hover:bg-cream-200/80 hover:text-charcoal-700 dark:hover:bg-charcoal-700 dark:hover:text-charcoal-50'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" />
          {hasExtras && (
            <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-sage-500 dark:bg-sage-300" />
          )}
        </button>

        <button
          type="submit"
          disabled={!title.trim() || submitting}
          aria-label="Add reminder"
          className="focus-ring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sage-400 text-white shadow-sm transition-all duration-150 hover:bg-sage-500 active:scale-95 disabled:opacity-45 dark:bg-sage-500 dark:hover:bg-sage-400"
        >
          <Plus className="h-[18px] w-[18px]" strokeWidth={2.4} />
        </button>
      </div>

      {/* Optional compact details drawer (due date, category, pin) */}
      {showOptions && (
        <div className="animate-fade-in space-y-3 rounded-2xl border border-cream-300/90 bg-cream-50/80 p-3.5 dark:border-charcoal-700/70 dark:bg-charcoal-850/70">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-cream-300 bg-white px-2.5 py-1.5 dark:border-charcoal-700 dark:bg-charcoal-800">
              <Calendar className="h-3.5 w-3.5 text-charcoal-400" />
              <label htmlFor="reminder-due-date" className="sr-only">
                Due date
              </label>
              <input
                id="reminder-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="bg-transparent text-xs text-charcoal-700 focus:outline-none dark:text-charcoal-50"
              />
              {dueDate && (
                <button
                  type="button"
                  onClick={() => setDueDate('')}
                  aria-label="Clear due date"
                  className="text-charcoal-400 hover:text-charcoal-700 dark:hover:text-charcoal-50"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsPinned((prev) => !prev)}
              aria-pressed={isPinned}
              className={`focus-ring inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                isPinned
                  ? 'border-terracotta-200 bg-terracotta-100/90 text-terracotta-600 dark:border-terracotta-400/35 dark:bg-terracotta-400/20 dark:text-terracotta-200'
                  : 'border-cream-300 bg-white text-charcoal-500 hover:border-sage-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-charcoal-200'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              <span>{isPinned ? 'Pinned' : 'Pin to top'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(active ? '' : cat.id)}
                  aria-pressed={active}
                  className={`focus-ring inline-flex min-h-[32px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                    active
                      ? cat.chipActive
                      : 'border-cream-300 bg-white text-charcoal-600 hover:border-sage-300 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-charcoal-200'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-white' : cat.dot}`}
                  />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </form>
  );
}
