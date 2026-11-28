import { Plus } from 'lucide-react';

export function MemoriesHeader({ totalCount, activeAlbum, onAddMemories, disabled }) {
  const countLabel =
    totalCount > 0
      ? `${totalCount} ${totalCount === 1 ? 'memory' : 'memories'}${
          activeAlbum && activeAlbum !== 'All Memories' ? ` in ${activeAlbum}` : ''
        }`
      : null;

  return (
    <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-[22px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50 sm:text-[24px]">
            Our Memories
          </h2>
          {countLabel && (
            <span className="rounded-full border border-cream-300 bg-cream-50/90 px-2.5 py-0.5 text-[11.5px] font-medium text-charcoal-500 dark:border-charcoal-750 dark:bg-charcoal-800/90 dark:text-charcoal-200">
              {countLabel}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[14px] text-charcoal-400 dark:text-charcoal-200">
          Little moments, lasting memories.
        </p>
      </div>

      <button
        type="button"
        disabled={disabled}
        onClick={onAddMemories}
        className="focus-ring inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-1.5 rounded-full bg-sage-400 px-5 py-2.5 text-[15px] font-medium text-white shadow-sm transition-all duration-150 hover:bg-sage-500 active:scale-[0.98] disabled:opacity-50 dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300 sm:w-auto sm:min-h-[44px] sm:text-sm"
      >
        <Plus className="h-4 w-4" strokeWidth={2.5} />
        <span>Add Memories</span>
      </button>
    </div>
  );
}
