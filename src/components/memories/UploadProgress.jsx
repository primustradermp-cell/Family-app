import { AlertCircle, Check, Film, Image as ImageIcon, RefreshCw, X } from 'lucide-react';
import { formatFileSize } from '../../lib/mediaMetadata';

export function UploadProgress({ items, onRetry, onDismiss, onClearCompleted, compact = false }) {
  if (!items?.length) return null;

  const hasCompleted = items.some((i) => i.status === 'completed');

  return (
    <div
      aria-label="Upload progress"
      className={`rounded-2xl border border-cream-300 bg-cream-50/95 shadow-card backdrop-blur-sm dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:shadow-card-dark ${
        compact ? 'p-3.5' : 'p-4'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12.5px] font-semibold text-charcoal-700 dark:text-charcoal-50">
          {items.some((i) => ['queued', 'preparing', 'uploading', 'saving'].includes(i.status))
            ? 'Uploading original files…'
            : 'Recent uploads'}
        </p>

        {hasCompleted && onClearCompleted && (
          <button
            type="button"
            onClick={onClearCompleted}
            className="focus-ring rounded-full px-2.5 py-1 text-[11.5px] font-medium text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750"
          >
            Clear done
          </button>
        )}
      </div>

      <div className="mt-2.5 space-y-2.5">
        {items.map((item) => {
          const isWorking = ['queued', 'preparing', 'uploading', 'saving'].includes(item.status);
          const statusText =
            item.status === 'queued'
              ? 'Waiting…'
              : item.status === 'preparing'
              ? 'Reading metadata…'
              : item.status === 'uploading'
              ? `${item.progress}% — Uploading original…`
              : item.status === 'saving'
              ? 'Saving to Memories…'
              : item.status === 'completed'
              ? 'Saved in original quality'
              : item.error || 'Upload failed';

          return (
            <div
              key={item.id}
              className="rounded-xl border border-cream-300/80 bg-cream-200/45 p-3 dark:border-charcoal-750/80 dark:bg-charcoal-850/80"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      item.status === 'completed'
                        ? 'bg-sage-100 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200'
                        : item.status === 'failed'
                        ? 'bg-terracotta-100 text-terracotta-600 dark:bg-terracotta-300/20 dark:text-terracotta-200'
                        : 'bg-cream-50 text-charcoal-500 dark:bg-charcoal-800 dark:text-charcoal-200'
                    }`}
                  >
                    {item.status === 'completed' ? (
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                    ) : item.status === 'failed' ? (
                      <AlertCircle className="h-4 w-4" />
                    ) : item.mediaType === 'video' ? (
                      <Film className="h-4 w-4" />
                    ) : (
                      <ImageIcon className="h-4 w-4" />
                    )}
                  </span>

                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-medium text-charcoal-700 dark:text-charcoal-50">
                      {item.originalFilename}
                    </p>
                    <p
                      className={`mt-0.5 text-[12px] ${
                        item.status === 'failed'
                          ? 'text-terracotta-600 dark:text-terracotta-200'
                          : 'text-charcoal-400 dark:text-charcoal-200/80'
                      }`}
                    >
                      {statusText}
                      {item.fileSize ? ` · ${formatFileSize(item.fileSize)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {item.status === 'failed' && onRetry && (
                    <button
                      type="button"
                      onClick={() => onRetry(item.id)}
                      className="focus-ring inline-flex min-h-[34px] items-center gap-1 rounded-full bg-sage-400 px-3 py-1 text-[11.5px] font-medium text-white hover:bg-sage-500 dark:bg-sage-350 dark:text-charcoal-900"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry</span>
                    </button>
                  )}

                  {!isWorking && onDismiss && (
                    <button
                      type="button"
                      onClick={() => onDismiss(item.id)}
                      aria-label={`Dismiss ${item.originalFilename}`}
                      className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full text-charcoal-400 hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {isWorking && (
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-cream-300 dark:bg-charcoal-750">
                  <div
                    className="h-full rounded-full bg-sage-400 transition-all duration-200 dark:bg-sage-350"
                    style={{
                      width: `${
                        item.status === 'saving'
                          ? 100
                          : Math.max(item.status === 'uploading' ? item.progress : 6, 4)
                      }%`,
                    }}
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
