import { ShieldAlert } from 'lucide-react';
import { formatFriendlyDate } from '../../lib/dates';

export function DeleteConfirmation({ memory, deleting, onCancel, onConfirm }) {
  if (!memory) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-memory-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal-900/60 p-4 backdrop-blur-sm animate-fade-in sm:items-center"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div className="pb-safe animate-scale-in w-full max-w-sm rounded-sheet border border-cream-300 bg-cream-50 p-6 shadow-soft dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark sm:pb-6">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-terracotta-100 text-terracotta-600 dark:bg-terracotta-300/20 dark:text-terracotta-200">
            <ShieldAlert className="h-5 w-5" />
          </span>
          <div>
            <h3
              id="delete-memory-title"
              className="text-[18px] font-semibold text-charcoal-700 dark:text-charcoal-50"
            >
              Remove from gallery?
            </h3>
            <p className="mt-1 text-[13.5px] leading-relaxed text-charcoal-500 dark:text-charcoal-200">
              <span className="font-medium text-charcoal-700 dark:text-charcoal-50">
                {memory.caption || memory.original_filename}
              </span>
              {memory.memory_date ? ` (${formatFriendlyDate(memory.memory_date)})` : ''} will be hidden from the active gallery for both of you.
            </p>
            <p className="mt-2 text-[12.5px] text-sage-600 dark:text-sage-200">
              Your original file stays safely preserved in private storage and can be restored anytime from Recently Removed.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="focus-ring min-h-[46px] rounded-full border border-cream-300 px-5 py-2 text-[14.5px] font-medium text-charcoal-600 transition-colors hover:bg-cream-200 dark:border-charcoal-750 dark:text-charcoal-200 dark:hover:bg-charcoal-750"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="focus-ring min-h-[46px] rounded-full bg-terracotta-500 px-5 py-2 text-[14.5px] font-medium text-white transition-colors hover:bg-terracotta-600 disabled:opacity-60"
          >
            {deleting ? 'Removing…' : 'Remove'}
          </button>
        </div>
      </div>
    </div>
  );
}
