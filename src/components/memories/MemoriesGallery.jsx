import { useMemo } from 'react';
import { Archive, Images, Plus } from 'lucide-react';
import { formatMonthYear, parseDateKey } from '../../lib/dates';
import { MemoryMonthGroup } from './MemoryMonthGroup';

export function MemoriesGallery({
  memories,
  thumbnailUrls,
  loading,
  loadingMore,
  hasMore,
  activeAlbum,
  setupRequired,
  removedCount = 0,
  onSelectMemory,
  onLoadMore,
  onAddMemories,
  onOpenRemoved,
}) {
  // Group chronologically by Month Year (e.g. "November 2026")
  const monthGroups = useMemo(() => {
    const groups = [];
    const byKey = new Map();

    for (const memory of memories) {
      const dateKey = memory.memory_date || memory.uploaded_at?.slice(0, 10) || '';
      const monthKey = dateKey.slice(0, 7) || 'unknown';

      if (!byKey.has(monthKey)) {
        const label =
          monthKey !== 'unknown'
            ? formatMonthYear(parseDateKey(`${monthKey}-01`))
            : 'Undated';
        const group = { key: monthKey, label, items: [] };
        byKey.set(monthKey, group);
        groups.push(group);
      }
      byKey.get(monthKey).items.push(memory);
    }

    return groups;
  }, [memories]);

  if (setupRequired) {
    return (
      <div className="rounded-card border border-cream-300 bg-cream-50/95 p-6 text-center shadow-card backdrop-blur-sm dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:shadow-card-dark sm:p-8">
        <Images className="mx-auto h-7 w-7 text-sage-400 dark:text-sage-350" strokeWidth={1.7} />
        <h3 className="mt-3 text-[18px] font-semibold text-charcoal-700 dark:text-charcoal-50">
          Finish Memories Database Setup
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-[14px] leading-relaxed text-charcoal-500 dark:text-charcoal-200">
          Run{' '}
          <code className="rounded bg-cream-200 px-1.5 py-0.5 text-xs dark:bg-charcoal-750">
            supabase/add-memories.sql
          </code>{' '}
          in your Supabase SQL Editor once to create your private{' '}
          <span className="font-medium">family-memories</span> bucket and database table.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-3">
          <div className="h-5 w-36 animate-pulse rounded-lg bg-cream-300/80 dark:bg-charcoal-800" />
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 md:grid-cols-4 xl:grid-cols-5">
            {Array.from({ length: 9 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-square animate-pulse rounded-xl bg-cream-200/80 dark:bg-charcoal-800 sm:rounded-2xl"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!memories.length) {
    const isFiltered = activeAlbum && activeAlbum !== 'All Memories';
    return (
      <div className="space-y-4">
        <div className="rounded-card border border-dashed border-cream-300 bg-cream-50/90 px-5 py-10 text-center shadow-card backdrop-blur-sm dark:border-charcoal-750 dark:bg-charcoal-800/90 dark:shadow-card-dark">
          <Images
            className="mx-auto h-7 w-7 text-sage-400 dark:text-sage-350"
            strokeWidth={1.7}
          />
          <p className="mt-3 text-[16px] font-medium text-charcoal-700 dark:text-charcoal-50">
            {isFiltered ? `No memories in "${activeAlbum}" yet.` : 'Your family album starts here.'}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[13.5px] text-charcoal-400 dark:text-charcoal-200">
            {isFiltered
              ? 'Upload photos or videos to this album, or view All Memories.'
              : 'Upload original iPhone photos and 4K videos — kept private and untouched for both of you.'}
          </p>
          <button
            type="button"
            onClick={onAddMemories}
            className="focus-ring mt-5 inline-flex min-h-[46px] items-center gap-1.5 rounded-full bg-sage-400 px-5 py-2.5 text-[14.5px] font-medium text-white shadow-sm transition-all hover:bg-sage-500 active:scale-95 dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300"
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>Add Memories</span>
          </button>
        </div>

        {removedCount > 0 && onOpenRemoved && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={onOpenRemoved}
              className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium text-charcoal-400 transition-colors hover:bg-cream-50/80 hover:text-charcoal-700 dark:text-charcoal-200/70 dark:hover:bg-charcoal-800/80 dark:hover:text-charcoal-50"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Recently removed ({removedCount})</span>
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {monthGroups.map((group) => (
        <MemoryMonthGroup
          key={group.key}
          label={group.label}
          memories={group.items}
          thumbnailUrls={thumbnailUrls}
          onSelectMemory={onSelectMemory}
        />
      ))}

      {hasMore && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            disabled={loadingMore}
            onClick={onLoadMore}
            className="focus-ring inline-flex min-h-[46px] items-center justify-center rounded-full border border-cream-300 bg-cream-50/95 px-6 py-2.5 text-[14px] font-medium text-charcoal-600 shadow-card transition-all hover:border-sage-300 hover:text-charcoal-700 active:scale-95 disabled:opacity-50 dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:text-charcoal-200 dark:hover:border-sage-350/50"
          >
            {loadingMore ? 'Loading more…' : 'Load earlier memories'}
          </button>
        </div>
      )}

      {removedCount > 0 && onOpenRemoved && (
        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onOpenRemoved}
            className="focus-ring inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium text-charcoal-400 transition-colors hover:bg-cream-50/80 hover:text-charcoal-700 dark:text-charcoal-200/65 dark:hover:bg-charcoal-800/80 dark:hover:text-charcoal-200"
          >
            <Archive className="h-3.5 w-3.5" />
            <span>Recently removed ({removedCount})</span>
          </button>
        </div>
      )}
    </div>
  );
}
