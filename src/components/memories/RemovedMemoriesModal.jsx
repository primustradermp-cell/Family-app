import { useEffect, useState } from 'react';
import { Film, Image as ImageIcon, RotateCcw, X } from 'lucide-react';
import { REMOVED_RETENTION_DAYS } from '../../hooks/useMemories';
import { formatFriendlyDate } from '../../lib/dates';

function formatTimeRemaining(deletedAt) {
  if (!deletedAt) return `Clears after ${REMOVED_RETENTION_DAYS} days`;
  const expiresAt = Date.parse(deletedAt) + REMOVED_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  const remainingMs = expiresAt - Date.now();
  if (remainingMs <= 0) return 'Clearing soon';
  const remainingHours = Math.ceil(remainingMs / (1000 * 60 * 60));
  if (remainingHours < 24) {
    return `Clears in ${remainingHours} ${remainingHours === 1 ? 'hour' : 'hours'}`;
  }
  const remainingDays = Math.ceil(remainingHours / 24);
  return `Clears in ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'}`;
}

export function RemovedMemoriesModal({
  isOpen,
  removedMemories,
  thumbnailUrls,
  onClose,
  onRestore,
}) {
  const [restoringId, setRestoringId] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleRestore = async (memory) => {
    setRestoringId(memory.id);
    await onRestore(memory);
    setRestoringId(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="removed-memories-title"
      className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal-900/45 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pb-safe animate-slide-up flex max-h-[85vh] w-full max-w-md flex-col rounded-t-sheet border border-cream-300 bg-cream-50 px-5 pt-3 shadow-soft dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark sm:rounded-sheet sm:p-6">
        <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-cream-300 dark:bg-charcoal-750 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h3
              id="removed-memories-title"
              className="text-[20px] font-semibold text-charcoal-700 dark:text-charcoal-50"
            >
              Recently Removed
            </h3>
            <p className="mt-0.5 text-[13px] text-charcoal-400 dark:text-charcoal-200">
              Removed memories stay here for {REMOVED_RETENTION_DAYS} days before being permanently cleared.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close recently removed memories"
            className="focus-ring -mr-1 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-charcoal-400 hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-2.5 overflow-y-auto pr-0.5">
          {removedMemories.length > 0 ? (
            removedMemories.map((memory) => {
              const thumb = thumbnailUrls.get(memory.id);
              const isRestoring = restoringId === memory.id;

              return (
                <div
                  key={memory.id}
                  className="flex items-center gap-3 rounded-2xl border border-cream-300 bg-cream-200/45 p-2.5 dark:border-charcoal-750 dark:bg-charcoal-850"
                >
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cream-300/70 dark:bg-charcoal-800">
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={memory.caption || memory.original_filename}
                        className="h-full w-full object-cover"
                      />
                    ) : memory.media_type === 'video' ? (
                      <Film className="h-5 w-5 text-charcoal-400" />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-charcoal-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium text-charcoal-700 dark:text-charcoal-50">
                      {memory.caption || memory.original_filename}
                    </p>
                    <p className="mt-0.5 text-[12px] text-charcoal-400 dark:text-charcoal-200/75">
                      {formatFriendlyDate(memory.memory_date)} · {formatTimeRemaining(memory.deleted_at)}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isRestoring}
                    onClick={() => handleRestore(memory)}
                    className="focus-ring inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-sage-400 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-sage-500 disabled:opacity-50 dark:bg-sage-350 dark:text-charcoal-900"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{isRestoring ? 'Restoring…' : 'Restore'}</span>
                  </button>
                </div>
              );
            })
          ) : (
            <p className="py-6 text-center text-sm text-charcoal-400 dark:text-charcoal-200">
              No removed memories.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
