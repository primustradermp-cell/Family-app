import { useEffect, useState } from 'react';
import { Calendar, Clock, Pencil, Trash2, X } from 'lucide-react';
import { getCategory } from '../lib/categories';
import { formatFriendlyDate, formatTime } from '../lib/dates';

export function EventDetailModal({ event, onClose, onEdit, onDelete }) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setConfirmingDelete(false);
    setDeleting(false);
  }, [event]);

  useEffect(() => {
    if (!event) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [event, onClose]);

  if (!event) return null;

  const category = getCategory(event.category);
  const formattedTime = formatTime(event.event_time);

  const handleConfirmDelete = async () => {
    setDeleting(true);
    await onDelete(event);
    setDeleting(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-detail-title"
      className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal-900/35 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pb-safe animate-slide-up w-full max-w-md rounded-t-sheet border border-cream-300 bg-white p-6 shadow-soft dark:border-charcoal-700 dark:bg-charcoal-800 dark:shadow-card-dark sm:rounded-sheet sm:pb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            {category && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${category.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${category.dot}`} />
                {category.label}
              </span>
            )}
            <h3
              id="event-detail-title"
              className="text-xl font-semibold tracking-tight text-charcoal-700 dark:text-charcoal-50"
            >
              {event.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close event details"
            className="focus-ring -mr-1 -mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:hover:bg-charcoal-700 dark:hover:text-charcoal-50"
          >
            <X className="h-[18px] w-[18px]" />
          </button>
        </div>

        <div className="mt-5 space-y-3 rounded-2xl bg-cream-100/90 p-4 text-sm text-charcoal-700 dark:bg-charcoal-850/90 dark:text-charcoal-50">
          <div className="flex items-center gap-3">
            <Calendar className="h-4 w-4 shrink-0 text-sage-500 dark:text-sage-300" />
            <span className="font-medium">{formatFriendlyDate(event.event_date)}</span>
          </div>
          <div className="flex items-center gap-3">
            <Clock className="h-4 w-4 shrink-0 text-sage-500 dark:text-sage-300" />
            <span>{formattedTime || 'All day'}</span>
          </div>
        </div>

        {event.notes && (
          <div className="mt-4">
            <p className="text-xs font-medium uppercase tracking-wider text-charcoal-400">
              Notes
            </p>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-charcoal-700 dark:text-charcoal-200">
              {event.notes}
            </p>
          </div>
        )}

        {/* Delete confirmation or standard actions */}
        <div className="mt-6">
          {confirmingDelete ? (
            <div className="rounded-2xl border border-terracotta-200 bg-terracotta-50/90 p-4 dark:border-terracotta-400/30 dark:bg-terracotta-400/10">
              <p className="text-sm font-medium text-charcoal-700 dark:text-charcoal-50">
                Remove this event for both of you?
              </p>
              <p className="mt-0.5 text-xs text-charcoal-500 dark:text-charcoal-200">
                This permanently deletes it from the shared calendar.
              </p>
              <div className="mt-3.5 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                  className="focus-ring min-h-[40px] rounded-full border border-cream-300 bg-white px-4 py-2 text-xs font-medium text-charcoal-700 transition-colors hover:bg-cream-100 dark:border-charcoal-700 dark:bg-charcoal-800 dark:text-charcoal-50"
                >
                  Keep it
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="focus-ring min-h-[40px] rounded-full bg-terracotta-500 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-terracotta-600 disabled:opacity-60"
                >
                  {deleting ? 'Deleting…' : 'Delete event'}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-terracotta-600 transition-colors hover:bg-terracotta-50 dark:text-terracotta-200 dark:hover:bg-terracotta-400/15"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </button>

              <button
                type="button"
                onClick={() => onEdit(event)}
                className="focus-ring inline-flex min-h-[44px] items-center gap-2 rounded-full bg-sage-400 px-5 py-2.5 text-sm font-medium text-white transition-all hover:bg-sage-500 active:scale-[0.98] dark:bg-sage-500 dark:hover:bg-sage-400"
              >
                <Pencil className="h-4 w-4" />
                <span>Edit event</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
