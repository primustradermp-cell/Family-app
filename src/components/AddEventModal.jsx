import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { CATEGORIES } from '../lib/categories';
import { toTimeInputValue } from '../lib/dates';

export function AddEventModal({ isOpen, initialDate, editingEvent, onClose, onSave }) {
  const [title, setTitle] = useState('');
  const [eventDate, setEventDate] = useState(initialDate || '');
  const [eventTime, setEventTime] = useState('');
  const [category, setCategory] = useState('');
  const [notes, setNotes] = useState('');
  const [validationError, setValidationError] = useState('');
  const [saving, setSaving] = useState(false);

  const titleInputRef = useRef(null);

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

    const timer = setTimeout(() => {
      titleInputRef.current?.focus();
    }, 80);
    return () => clearTimeout(timer);
  }, [isOpen, initialDate, editingEvent]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, saving, onClose]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingEvent);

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
      className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal-900/35 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="pb-safe animate-slide-up max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-sheet border border-cream-300 bg-white p-6 shadow-soft dark:border-charcoal-700 dark:bg-charcoal-800 dark:shadow-card-dark sm:rounded-sheet sm:pb-6">
        <div className="flex items-center justify-between gap-4">
          <h3
            id="event-modal-heading"
            className="text-lg font-semibold tracking-tight text-charcoal-700 dark:text-charcoal-50"
          >
            {isEditing ? 'Edit Event' : 'Add Family Event'}
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close form"
            className="focus-ring -mr-1 inline-flex h-9 w-9 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:hover:bg-charcoal-700 dark:hover:text-charcoal-50"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {validationError && (
            <div
              role="alert"
              className="rounded-xl border border-terracotta-200 bg-terracotta-50 px-3.5 py-2.5 text-xs font-medium text-terracotta-600 dark:border-terracotta-400/30 dark:bg-terracotta-400/15 dark:text-terracotta-200"
            >
              {validationError}
            </div>
          )}

          {/* Title */}
          <div>
            <label
              htmlFor="event-title"
              className="block text-xs font-medium text-charcoal-500 dark:text-charcoal-200"
            >
              Event title <span className="text-terracotta-500">*</span>
            </label>
            <input
              ref={titleInputRef}
              id="event-title"
              type="text"
              required
              maxLength={140}
              placeholder="e.g. School parents evening, Family dinner"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="focus-ring mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-50/70 px-3.5 py-2.5 text-sm text-charcoal-700 placeholder:text-charcoal-400 transition-colors focus:border-sage-400 focus:bg-white dark:border-charcoal-700 dark:bg-charcoal-850 dark:text-charcoal-50 dark:focus:border-sage-400"
            />
          </div>

          {/* Date & Optional Time */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="event-date"
                className="block text-xs font-medium text-charcoal-500 dark:text-charcoal-200"
              >
                Date <span className="text-terracotta-500">*</span>
              </label>
              <input
                id="event-date"
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="focus-ring mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-50/70 px-3.5 py-2.5 text-sm text-charcoal-700 transition-colors focus:border-sage-400 focus:bg-white dark:border-charcoal-700 dark:bg-charcoal-850 dark:text-charcoal-50 dark:focus:border-sage-400"
              />
            </div>

            <div>
              <label
                htmlFor="event-time"
                className="block text-xs font-medium text-charcoal-500 dark:text-charcoal-200"
              >
                Time <span className="text-charcoal-400">(optional)</span>
              </label>
              <input
                id="event-time"
                type="time"
                value={eventTime}
                onChange={(e) => setEventTime(e.target.value)}
                className="focus-ring mt-1.5 w-full rounded-xl border border-cream-300 bg-cream-50/70 px-3.5 py-2.5 text-sm text-charcoal-700 transition-colors focus:border-sage-400 focus:bg-white dark:border-charcoal-700 dark:bg-charcoal-850 dark:text-charcoal-50 dark:focus:border-sage-400"
              />
            </div>
          </div>

          {/* Optional Category */}
          <div>
            <span className="block text-xs font-medium text-charcoal-500 dark:text-charcoal-200">
              Category <span className="text-charcoal-400">(optional)</span>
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
                    className={`focus-ring inline-flex min-h-[36px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? cat.chipActive
                        : 'border-cream-300 bg-cream-50/80 text-charcoal-700 hover:border-sage-300 dark:border-charcoal-700 dark:bg-charcoal-850 dark:text-charcoal-200'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${active ? 'bg-white' : cat.dot}`}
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
              className="block text-xs font-medium text-charcoal-500 dark:text-charcoal-200"
            >
              Notes <span className="text-charcoal-400">(optional)</span>
            </label>
            <textarea
              id="event-notes"
              rows={3}
              maxLength={600}
              placeholder="Location, what to bring, or helpful details..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="focus-ring mt-1.5 w-full resize-none rounded-xl border border-cream-300 bg-cream-50/70 px-3.5 py-2.5 text-sm text-charcoal-700 placeholder:text-charcoal-400 transition-colors focus:border-sage-400 focus:bg-white dark:border-charcoal-700 dark:bg-charcoal-850 dark:text-charcoal-50 dark:focus:border-sage-400"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="focus-ring min-h-[44px] rounded-full border border-cream-300 px-4 py-2 text-sm font-medium text-charcoal-500 transition-colors hover:bg-cream-100 hover:text-charcoal-700 dark:border-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="focus-ring min-h-[44px] rounded-full bg-sage-400 px-6 py-2 text-sm font-medium text-white shadow-sm transition-all hover:bg-sage-500 active:scale-[0.98] disabled:opacity-60 dark:bg-sage-500 dark:hover:bg-sage-400"
            >
              {saving ? 'Saving…' : isEditing ? 'Save changes' : 'Add Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
