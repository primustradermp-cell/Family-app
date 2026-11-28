export function AlbumFilter({ albums, activeAlbum, onSelectAlbum }) {
  return (
    <div
      role="tablist"
      aria-label="Filter memories by album"
      className="no-scrollbar -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1"
    >
      {albums.map((album) => {
        const isActive = activeAlbum === album;
        return (
          <button
            key={album}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectAlbum(album)}
            className={`focus-ring inline-flex min-h-[38px] shrink-0 items-center rounded-full border px-4 py-1.5 text-[13.5px] transition-all duration-150 active:translate-y-0 active:scale-95 ${
              isActive
                ? 'border-sage-500 bg-gradient-to-b from-sage-400 to-sage-500 font-semibold text-white shadow-elevated -translate-y-[1px] dark:border-sage-350 dark:from-sage-350 dark:to-sage-400 dark:text-charcoal-900 dark:shadow-elevated-dark'
                : 'border-cream-300 bg-cream-50/90 font-medium text-charcoal-600 hover:border-sage-300 hover:text-charcoal-700 dark:border-charcoal-750 dark:bg-charcoal-800/90 dark:text-charcoal-200 dark:hover:border-sage-350/50 dark:hover:text-charcoal-50'
            }`}
          >
            {album}
          </button>
        );
      })}
    </div>
  );
}
