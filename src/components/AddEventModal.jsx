import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES } from '../lib/categories';
import { toTimeInputValue } from '../lib/dates';
import { filterSuggestions } from '../lib/suggestionHistory';
import { SuggestionList } from './SuggestionList';

export function AddEventModal({
  isOpen,
  initialDate,
  editingEvent,
  suggestions = [],
  onClose,
  onSave,
}) {
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(initialDate || '');
  const [eventTime, setEventTime] = useState('');
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);

  const titleInputRef = useRef(null);

  const matchingSuggestions = useMemo(() => {
    if (!showSuggestions) return [];
    return filterSuggestions(suggestions, title, { limit: 5 });
  }, [showSuggestions, suggestions, title]);

  useEffect(() => {
    if (!isOpen) return;

    if (editingEvent) {
      setTitle(editingEvent.title || '');
      setEventDate(editingEvent.event_date || initialDate || '');
      setEventTime(toTimeInputValue(editingEvent.event_time));
      setCategory(editingEvent.category || '');
      setNotes(editingEvent.notes || '');
    } else {
      setTitle('');
      setEventDate(initialDate || '');
      setEventTime('');
      setCategory('');
      setNotes('');
    }
    setValidationError('');
    setSaving(false);
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);

    const timer = setTimeout(() => {
      titleInputRef.current?.focus();
    }, 80);
    return () => clearTimeout(timer);
  }, [isOpen, initialDate, editingEvent]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) {
        if (showSuggestions && matchingSuggestions.length > 0) {
          setShowSuggestions(false);
          setActiveSuggestionIndex(-1);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, showSuggestions, matchingSuggestions.length, onClose]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingEvent);

  const handleSelectSuggestion = (selectedTitle) => {
    setTitle(selectedTitle);
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);
  };

  const handleTitleKeyDown = (e) => {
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
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setValidationError('');

    if (!title.trim()) {
      setValidationError('Please add an event title.');
      titleInputRef.current?.focus();
      return;
    }

    if (!eventDate) {
      setValidationError('Please choose a date for the event.');
      return;
    }

    setSaving(true);
    const result = await onSave(
      {
        title: title.trim(),
        event_date: eventDate,
        event_time: eventTime || null,
        category: category || null,
        notes: notes.trim() || null,
      },
      editingEvent
    );
    setSaving(false);

    if (result?.error) {
      setValidationError(result.error.message || 'Could not save event. Please try again.');
      return;
    }

    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-heading"
      className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal-900/40 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="pb-safe animate-slide-up max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-sheet border border-cream-300 bg-cream-50 px-5 pt-3 shadow-soft dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark sm:rounded-sheet sm:p-6">
        {/* Mobile sheet grab handle */}
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-cream-300 dark:bg-charcoal-750 sm:hidden" />

        <div className="flex items-center justify-between gap-4">
          <h3
            id="event-modal-heading"
            className="text-[20px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50"
          >
            {isEditing ? 'Edit Event' : 'Add Family Event'}
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close form"
            className="focus-ring -mr-1 inline-flex h-11 w-11 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          {validationError && (
            <div
              role="alert"
              className="rounded-xl border border-terracotta-200 bg-terracotta-50 px-3.5 py-2.5 text-[13.5px] font-medium text-terracotta-600 dark:border-terracotta-300/35 dark:bg-terracotta-300/15 dark:text-terracotta-200"
            >
              {validationError}
            </div>
          )}

          {/* Title — 16px on mobile prevents iOS Safari zoom */}
          <div>
            <label
              htmlFor="event-title"
              className="block text-[13.5px] font-medium text-charcoal-500 dark:text-charcoal-200"
            >
              Event title <span className="text-terracotta-400">*</span>
            </label>
            <input
              ref={titleInputRef}
              id="event-title"
              type="text"
              autoComplete="off"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={matchingSuggestions.length > 0}
              aria-controls="event-title-suggestions"
              required
              maxLength={140}
              placeholder="e.g. School parents evening, Family dinner"
              value={title}
              onBlur={() => {
                setShowSuggestions(false);
                setActiveSuggestionIndex(-1);
              }}
              onKeyDown={handleTitleKeyDown}
              onChange={(e) => {
                setTitle(e.target.value);
                setShowSuggestions(true);
                setActiveSuggestionIndex(-1);
              }}
              className="focus-ring mt-1.5 min-h-[48px] w-full rounded-xl border border-cream-300 bg-cream-200/45 px-3.5 py-2.5 text-[16px] text-charcoal-700 placeholder:text-charcoal-400 transition-colors focus:border-sage-400 focus:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 dark:placeholder:text-charcoal-200/60 dark:focus:border-sage-350 sm:text-[15px]"
            />
            <SuggestionList
              listId="event-title-suggestions"
              suggestions={matchingSuggestions}
              query={title}
              activeIndex={activeSuggestionIndex}
              mode="fill"
              onSelect={handleSelectSuggestion}
            />
          </div>

          {/* Date & Optional Time */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-date"
                className="block text-[13.5px] font-medium text-charcoal-500 dark:text-charcoal-200"
              >
                Date <span className="text-terracotta-400">*</span>
              </label>
              <input
                id="event-date"
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="focus-ring mt-1.5 min-h-[48px] w-full rounded-xl border border-cream-300 bg-cream-200/45 px-3.5 py-2.5 text-[16px] text-charcoal-700 transition-colors focus:border-sage-400 focus:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 dark:focus:border-sage-350 sm:text-[15px]"
              />
            </div>

            <div>
              <label
                htmlFor="event-time"
                className="block text-[13.5px] font-medium text-charcoal-500 dark:text-charcoal-200"
              >
                Time <span className="text-charcoal-400 dark:text-charcoal-200/70">(optional)</span>
              </label>
              <input
                id="event-time"
                type="time"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="focus-ring mt-1.5 min-h-[48px] w-full rounded-xl border border-cream-300 bg-cream-200/45 px-3.5 py-2.5 text-[16px] text-charcoal-700 transition-colors focus:border-sage-400 focus:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 dark:focus:border-sage-350 sm:text-[15px]"
              />
            </div>
          </div>

          {/* Optional Category */}
          <div>
            <span className="block text-[13.5px] font-medium text-charcoal-500 dark:text-charcoal-200">
              Category <span className="text-charcoal-400 dark:text-charcoal-200/70">(optional)</span>
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(active ? '' : cat.id)}
                    aria-pressed={active}
                    className={`focus-ring inline-flex min-h-[42px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[13.5px] font-medium transition-all active:scale-95 ${
                      active
                        ? cat.chipActive
                        : 'border-cream-300 bg-cream-200/50 text-charcoal-700 hover:border-sage-300 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-200'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        active ? 'bg-white dark:bg-charcoal-900' : cat.dot
                      }`}
                    />
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional Notes */}
          <div>
            <label
              htmlFor="event-notes"
              className="block text-[13.5px] font-medium text-charcoal-500 dark:text-charcoal-200"
            >
              Notes <span className="text-charcoal-400 dark:text-charcoal-200/70">(optional)</span>
            </label>
            <textarea
              id="event-notes"
              rows={3}
              maxLength={600}
              placeholder="Location, what to bring, or helpful details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="focus-ring mt-1.5 w-full resize-none rounded-xl border border-cream-300 bg-cream-200/45 px-3.5 py-2.5 text-[16px] text-charcoal-700 placeholder:text-charcoal-400 transition-colors focus:border-sage-400 focus:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-50 dark:placeholder:text-charcoal-200/60 dark:focus:border-sage-350 sm:text-[15px]"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="focus-ring min-h-[48px] rounded-full border border-cream-300 px-5 py-2.5 text-[15px] font-medium text-charcoal-500 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:border-charcoal-750 dark:text-charcoal-200 dark:hover:bg-charcoal-750"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="focus-ring min-h-[48px] rounded-full bg-sage-400 px-6 py-2.5 text-[15px] font-medium text-white shadow-sm transition-all hover:bg-sage-500 active:scale-[0.98] disabled:opacity-60 dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300"
            >
              {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Add Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
