import { useMemo, useState } from 'react';
import { Calendar, Pin, Plus, SlidersHorizontal, X } from 'lucide-react';
import { CATEGORIES } from '../lib/categories';
import { filterSuggestions } from '../lib/suggestionHistory';
import { SuggestionList } from './SuggestionList';

export function QuickAddReminder({ onAdd, inputRef, suggestions = [] }) {
  const [title, setTitle] = useState('');
  const [showOptions, setShowOptions] = useState(false);
  const [dueDate, setDueDate] = useState('');
  const [category, setCategory] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);

  const hasExtras = Boolean(dueDate || category || isPinned);

  const matchingSuggestions = useMemo(() => {
    if (!showSuggestions) return [];
    return filterSuggestions(suggestions, title, { limit: 5 });
  }, [showSuggestions, suggestions, title]);

  const handleSelectSuggestion = (selectedTitle) => {
    setTitle(selectedTitle);
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);
    inputRef?.current?.focus();
  };

  const handleInputKeyDown = (e) => {
    if (matchingSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIndex((prev) =>
        prev < matchingSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIndex((prev) =>
        prev > 0 ? prev - 1 : matchingSuggestions.length - 1
      );
    } else if (e.key === 'Enter' && activeSuggestionIndex >= 0) {
      e.preventDefault();
      handleSelectSuggestion(matchingSuggestions[activeSuggestionIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setShowSuggestions(false);
      setActiveSuggestionIndex(-1);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);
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
      {/* 52px tall quick-add bar with 16px input text (prevents iOS zoom) */}
      <div className="flex min-h-[52px] items-center gap-1.5 rounded-2xl border border-cream-300 bg-cream-200/55 p-1.5 pl-4 transition-all duration-200 focus-within:border-sage-400 focus-within:bg-cream-50 focus-within:shadow-sm dark:border-charcoal-750 dark:bg-charcoal-850 dark:focus-within:border-sage-350">
        <label htmlFor="quick-add-reminder" className="sr-only">
          Add a reminder
        </label>
        <input
          ref={inputRef}
          id="quick-add-reminder"
          type="text"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={matchingSuggestions.length > 0}
          aria-controls="reminder-suggestions"
          maxLength={180}
          placeholder="Add a reminder..."
          value={title}
          onFocus={() => setShowSuggestions(true)}
          onBlur={() => {
            setShowSuggestions(false);
            setActiveSuggestionIndex(-1);
          }}
          onKeyDown={handleInputKeyDown}
          onChange={(e) => {
            setTitle(e.target.value);
            setShowSuggestions(true);
            setActiveSuggestionIndex(-1);
          }}
          disabled={submitting}
          className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-charcoal-700 placeholder:text-charcoal-400 focus:outline-none dark:text-charcoal-50 dark:placeholder:text-charcoal-200/65 sm:text-[15px]"
        />

        <button
          type="button"
          onClick={() => setShowOptions((prev) => !prev)}
          aria-expanded={showOptions}
          aria-label="Optional reminder details"
          title="Add due date, category, or pin"
          className={`focus-ring relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors active:scale-95 ${
            showOptions || hasExtras
              ? 'bg-sage-100 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200'
              : 'text-charcoal-400 hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50'
          }`}
        >
          <SlidersHorizontal className="h-[18px] w-[18px]" />
          {hasExtras && (
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-sage-500 dark:bg-sage-350" />
          )}
        </button>

        <button
          type="submit"
          disabled={!title.trim() || submitting}
          aria-label="Add reminder"
          className="focus-ring inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sage-400 text-white shadow-sm transition-all duration-150 hover:bg-sage-500 active:scale-95 disabled:opacity-45 dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300"
        >
          <Plus className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </div>

      <SuggestionList
        listId="reminder-suggestions"
        suggestions={matchingSuggestions}
        query={title}
        activeIndex={activeSuggestionIndex}
        mode="fill"
        onSelect={handleSelectSuggestion}
      />

      {/* Optional compact details drawer (due date, category, pin) */}
      {showOptions && (
        <div className="animate-fade-in space-y-3 rounded-2xl border border-cream-300 bg-cream-200/45 p-3.5 dark:border-charcoal-750 dark:bg-charcoal-850/90">
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-cream-300 bg-cream-50 px-3 py-1.5 dark:border-charcoal-750 dark:bg-charcoal-800">
              <Calendar className="h-4 w-4 text-charcoal-400 dark:text-charcoal-200" />
              <label htmlFor="reminder-due-date" className="sr-only">
                Due date
              </label>
              <input
                id="reminder-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="bg-transparent text-[16px] text-charcoal-700 focus:outline-none dark:text-charcoal-50 sm:text-xs"
              />
              {dueDate && (
                <button
                  type="button"
                  onClick={() => setDueDate('')}
                  aria-label="Clear due date"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full text-charcoal-400 hover:bg-cream-200 hover:text-charcoal-700 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsPinned((prev) => !prev)}
              aria-pressed={isPinned}
              className={`focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-[13px] font-medium transition-colors active:scale-95 ${
                isPinned
                  ? 'border-terracotta-200 bg-terracotta-100/90 text-terracotta-600 dark:border-terracotta-300/40 dark:bg-terracotta-300/20 dark:text-terracotta-200'
                  : 'border-cream-300 bg-cream-50 text-charcoal-500 hover:border-sage-300 dark:border-charcoal-750 dark:bg-charcoal-800 dark:text-charcoal-200'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              <span>{isPinned ? 'Pinned' : 'Pin to top'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(active ? '' : cat.id)}
                  aria-pressed={active}
                  className={`focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1 text-[13px] font-medium transition-all active:scale-95 ${
                    active
                      ? cat.chipActive
                      : 'border-cream-300 bg-cream-50 text-charcoal-600 hover:border-sage-300 dark:border-charcoal-750 dark:bg-charcoal-800 dark:text-charcoal-200'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? 'bg-white dark:bg-charcoal-900' : cat.dot
                    }`}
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
