import { CornerDownLeft, History, Plus } from 'lucide-react';

function HighlightMatch({ text, query }) {
  const q = (query || '').trim();
  if (!q) return <span>{text}</span>;

  const lowerText = text.toLowerCase();
  const lowerQuery = q.toLowerCase();
  const idx = lowerText.indexOf(lowerQuery);
  if (idx === -1) return <span>{text}</span>;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + q.length);
  const after = text.slice(idx + q.length);

  return (
    <span>
      {before}
      <span className="font-semibold text-charcoal-700 dark:text-charcoal-50">{match}</span>
      {after}
    </span>
  );
}

/**
 * Calm, touch-friendly autocomplete suggestion list for Events, Reminders & Shopping List.
 * Uses onMouseDown preventDefault so tapping a suggestion never blurs the input before click fires.
 */
export function SuggestionList({
  suggestions,
  query,
  activeIndex = -1,
  mode = 'fill', // 'fill' | 'add'
  onSelect,
  listId,
}) {
  if (!suggestions || suggestions.length === 0) return null;

  return (
    <div
      id={listId}
      role="listbox"
      aria-label="Previous suggestions"
      className="animate-fade-in mt-1.5 overflow-hidden rounded-2xl border border-cream-300/95 bg-cream-50 shadow-card dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark"
    >
      <div className="divide-y divide-cream-200/80 dark:divide-charcoal-750/75">
        {suggestions.map((item, idx) => {
          const isHighlighted = idx === activeIndex;
          return (
            <button
              key={item}
              type="button"
              role="option"
              aria-selected={isHighlighted}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onSelect(item)}
              className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 px-3.5 py-2 text-left text-[14.5px] transition-colors active:scale-[0.99] ${
                isHighlighted
                  ? 'bg-sage-100/80 text-charcoal-700 dark:bg-sage-350/20 dark:text-charcoal-50'
                  : 'text-charcoal-600 hover:bg-cream-200/65 dark:text-charcoal-200 dark:hover:bg-charcoal-750/65'
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <History
                  className="h-3.5 w-3.5 shrink-0 text-sage-500/85 dark:text-sage-350/85"
                  strokeWidth={2}
                />
                <span className="truncate">
                  <HighlightMatch text={item} query={query} />
                </span>
              </span>

              {mode === 'add' ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sage-100 px-2.5 py-0.5 text-[11.5px] font-semibold text-sage-600 dark:bg-sage-350/20 dark:text-sage-200">
                  <Plus className="h-3 w-3" strokeWidth={2.5} />
                  <span>Add</span>
                </span>
              ) : (
                <CornerDownLeft
                  className="h-3.5 w-3.5 shrink-0 text-charcoal-400/75 dark:text-charcoal-200/50"
                  strokeWidth={2}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
