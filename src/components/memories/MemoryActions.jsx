import { Download, Pencil, Trash2 } from 'lucide-react';

export function MemoryActions({
  savingOriginal,
  onSaveOriginal,
  onEditDetails,
  onRequestDelete,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5">
      <button
        type="button"
        disabled={savingOriginal}
        onClick={onSaveOriginal}
        className="focus-ring inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-full bg-sage-400 px-5 py-2.5 text-[14.5px] font-medium text-white shadow-sm transition-all hover:bg-sage-500 active:scale-[0.98] disabled:opacity-60 dark:bg-sage-350 dark:text-charcoal-900 dark:hover:bg-sage-300 sm:flex-none"
      >
        <Download className="h-4 w-4" />
        <span>{savingOriginal ? 'Preparing original…' : 'Save Original'}</span>
      </button>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onEditDetails}
          aria-label="Edit caption, album, or date"
          className="focus-ring inline-flex min-h-[46px] items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-[13.5px] font-medium text-white/95 transition-colors hover:bg-white/20 active:scale-95"
        >
          <Pencil className="h-4 w-4" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          onClick={onRequestDelete}
          aria-label="Remove memory from gallery"
          className="focus-ring inline-flex h-[46px] w-[46px] items-center justify-center rounded-full border border-white/15 bg-white/10 text-terracotta-200 transition-colors hover:bg-terracotta-500/30 active:scale-95"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
