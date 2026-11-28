import { MemoryGrid } from './MemoryGrid';

export function MemoryMonthGroup({ label, memories, thumbnailUrls, onSelectMemory }) {
  return (
    <section aria-label={label} className="space-y-2.5 sm:space-y-3">
      <div className="flex items-baseline justify-between px-0.5">
        <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-charcoal-700 dark:text-charcoal-50 sm:text-[17px]">
          {label}
        </h3>
        <span className="text-[12px] text-charcoal-400 dark:text-charcoal-200/75">
          {memories.length} {memories.length === 1 ? 'item' : 'items'}
        </span>
      </div>

      <MemoryGrid
        memories={memories}
        thumbnailUrls={thumbnailUrls}
        onSelectMemory={onSelectMemory}
      />
    </section>
  );
}
