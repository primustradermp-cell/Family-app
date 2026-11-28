import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { filterSuggestions } from '../lib/suggestionHistory';
import { MemberBadge } from './MemberBadge';
import { SuggestionList } from './SuggestionList';

export function ShoppingListModal({
  isOpen,
  pendingItems,
  collectedItems,
  suggestions = [],
  loading,
  setupRequired,
  membersById,
  currentUser,
  onClose,
  onAddItem,
  onToggleCollected,
  onDeleteItem,
  onClearCollected,
}) {
  const [newItemName, setNewItemName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeSuggestionIndex, setActiveSuggestionIndex] = useState(-1);
  const inputRef = useRef(null);

  const matchingSuggestions = useMemo(() => {
    if (!showSuggestions) return [];
    return filterSuggestions(suggestions, newItemName, {
      limit: 5,
      excludeValues: pendingItems.map((item) => item.name),
    });
  }, [showSuggestions, suggestions, newItemName, pendingItems]);

  useEffect(() => {
    if (!isOpen) {
      setShowSuggestions(false);
      setActiveSuggestionIndex(-1);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showSuggestions && matchingSuggestions.length > 0) {
          setShowSuggestions(false);
          setActiveSuggestionIndex(-1);
          return;
        }
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showSuggestions, matchingSuggestions.length, onClose]);

  if (!isOpen) return null;

  const submitItemValue = async (rawValue) => {
    const trimmed = rawValue.trim();
    if (!trimmed || submitting) return;

    setSubmitting(true);
    setShowSuggestions(false);
    setActiveSuggestionIndex(-1);
    const res = await onAddItem(trimmed);
    setSubmitting(false);

    if (!res?.error) {
      setNewItemName('');
      inputRef.current?.focus();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await submitItemValue(newItemName);
  };

  const handleInputKeyDown = (e) => {
    if (matchingSuggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveSuggestionIndex((prev) =>
        prev < matchingSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveSuggestionIndex((prev) =>
        prev > 0 ? prev - 1 : matchingSuggestions.length - 1
      );
    } else if (e.key === 'Enter' && activeSuggestionIndex >= 0) {
      e.preventDefault();
      submitItemValue(matchingSuggestions[activeSuggestionIndex]);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shopping-list-title"
      className="fixed inset-0 z-40 flex items-end justify-center bg-charcoal-900/45 backdrop-blur-[2px] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="pb-safe animate-slide-up flex max-h-[88vh] w-full max-w-md flex-col rounded-t-sheet border border-cream-300 bg-cream-50 px-5 pt-3 shadow-soft dark:border-charcoal-750 dark:bg-charcoal-800 dark:shadow-card-dark sm:rounded-sheet sm:p-6">
        {/* Mobile grab handle */}
        <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-cream-300 dark:bg-charcoal-750 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-sage-100 text-sage-600 dark:bg-sage-350/20 dark:text-sage-200">
              <ShoppingBag className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <div>
              <h3
                id="shopping-list-title"
                className="text-[20px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50"
              >
                Shopping List
              </h3>
              <p className="text-[12.5px] text-charcoal-400 dark:text-charcoal-200">
                Collected items clear automatically after 1 hour.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping list"
            className="focus-ring -mr-1 -mt-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {setupRequired ? (
          <div className="mt-4 rounded-2xl border border-cream-300 bg-cream-200/50 p-4 text-[13.5px] text-charcoal-600 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-200">
            Run{' '}
            <code className="rounded bg-cream-300/70 px-1.5 py-0.5 text-xs dark:bg-charcoal-750">
              supabase/add-shopping-list.sql
            </code>{' '}
            in your Supabase SQL Editor once to activate your shared shopping list.
          </div>
        ) : (
          <>
            {/* Quick-add bar (16px font avoids iOS Safari zoom) */}
            <form onSubmit={handleSubmit} className="mt-4">
              <div className="flex min-h-[50px] items-center gap-1.5 rounded-2xl border border-cream-300 bg-cream-200/55 p-1.5 pl-4 transition-all focus-within:border-sage-400 focus-within:bg-cream-50 dark:border-charcoal-750 dark:bg-charcoal-850 dark:focus-within:border-sage-350">
                <label htmlFor="shopping-item-input" className="sr-only">
                  Add shopping item
                </label>
                <input
                  ref={inputRef}
                  id="shopping-item-input"
                  type="text"
                  autoComplete="off"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={matchingSuggestions.length > 0}
                  aria-controls="shopping-suggestions"
                  maxLength={120}
                  disabled={submitting}
                  placeholder="Add to weekly shop (e.g. Milk, Eggs)..."
                  value={newItemName}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => {
                    setShowSuggestions(false);
                    setActiveSuggestionIndex(-1);
                  }}
                  onKeyDown={handleInputKeyDown}
                  onChange={(e) => {
                    setNewItemName(e.target.value);
                    setShowSuggestions(true);
                    setActiveSuggestionIndex(-1);
                  }}
                  className="min-w-0 flex-1 bg-transparent py-2 text-[16px] text-charcoal-700 placeholder:text-charcoal-400 focus:outline-none dark:text-charcoal-50 dark:placeholder:text-charcoal-200/60 sm:text-[15px]"
                />
                <button
                  type="submit"
                  disabled={!newItemName.trim() || submitting}
                  aria-label="Add shopping item"
                  className="focus-ring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-sage-400 to-sage-500 text-white shadow-elevated transition-all active:scale-95 disabled:opacity-45 dark:from-sage-350 dark:to-sage-400 dark:text-charcoal-900 dark:shadow-elevated-dark"
                >
                  <Plus className="h-5 w-5" strokeWidth={2.5} />
                </button>
              </div>

              <SuggestionList
                listId="shopping-suggestions"
                suggestions={matchingSuggestions}
                query={newItemName}
                activeIndex={activeSuggestionIndex}
                mode="add"
                onSelect={submitItemValue}
              />
            </form>

            {/* Scrollable shopping checklist */}
            <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-0.5">
              {loading ? (
                <div className="space-y-2">
                  <div className="h-14 animate-pulse rounded-2xl bg-cream-200/70 dark:bg-charcoal-750/50" />
                  <div className="h-14 animate-pulse rounded-2xl bg-cream-200/50 dark:bg-charcoal-750/35" />
                </div>
              ) : pendingItems.length === 0 && collectedItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-cream-300 bg-cream-200/40 px-4 py-8 text-center dark:border-charcoal-750 dark:bg-charcoal-850/60">
                  <ShoppingBag
                    className="mx-auto h-6 w-6 text-sage-400 dark:text-sage-350"
                    strokeWidth={1.7}
                  />
                  <p className="mt-2 text-[15px] font-medium text-charcoal-700 dark:text-charcoal-50">
                    Your shopping list is empty.
                  </p>
                  <p className="mt-0.5 text-[13px] text-charcoal-400 dark:text-charcoal-200">
                    Drop items in throughout the week so they're ready for your shop.
                  </p>
                </div>
              ) : (
                <>
                  {/* Active items to pick up */}
                  {pendingItems.length > 0 && (
                    <div className="space-y-2">
                      {pendingItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-2.5 rounded-2xl border border-cream-300/90 bg-cream-200/45 px-3 py-2.5 transition-colors hover:bg-cream-50 dark:border-charcoal-750/90 dark:bg-charcoal-850/90"
                        >
                          <button
                            type="button"
                            onClick={() => onToggleCollected(item)}
                            aria-label={`Mark "${item.name}" as collected`}
                            className="focus-ring -ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full active:scale-90"
                          >
                            <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full border-[1.8px] border-charcoal-400/70 bg-cream-50 dark:border-charcoal-200/50 dark:bg-charcoal-800" />
                          </button>

                          <div className="min-w-0 flex-1">
                            <p className="text-[15.5px] font-medium leading-snug text-charcoal-700 dark:text-charcoal-50">
                              {item.name}
                            </p>
                            <div className="mt-1">
                              <MemberBadge
                                createdBy={item.added_by}
                                membersById={membersById}
                                currentUser={currentUser}
                              />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            aria-label={`Remove "${item.name}"`}
                            className="focus-ring inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-charcoal-400 transition-colors hover:bg-terracotta-50 hover:text-terracotta-600 dark:text-charcoal-200/70 dark:hover:bg-terracotta-300/15 dark:hover:text-terracotta-200"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Recently collected items (auto-disappear after 1 hour) */}
                  {collectedItems.length > 0 && (
                    <div className="space-y-2 border-t border-cream-300/80 pt-3.5 dark:border-charcoal-750">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11.5px] font-semibold uppercase tracking-wider text-sage-600 dark:text-sage-200">
                          Picked up ({collectedItems.length})
                        </span>
                        <button
                          type="button"
                          onClick={onClearCollected}
                          className="focus-ring rounded-full px-2.5 py-1 text-[11.5px] font-medium text-charcoal-400 transition-colors hover:bg-cream-200 hover:text-charcoal-700 dark:text-charcoal-200/75 dark:hover:bg-charcoal-750"
                        >
                          Clear now
                        </button>
                      </div>

                      {collectedItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-2.5 rounded-2xl border border-cream-300/60 bg-sage-50/45 px-3 py-2 opacity-80 dark:border-charcoal-750/50 dark:bg-charcoal-850/45"
                        >
                          <button
                            type="button"
                            onClick={() => onToggleCollected(item)}
                            aria-label={`Put "${item.name}" back on list`}
                            className="focus-ring -ml-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-full active:scale-90"
                          >
                            <span className="animate-pop-check flex h-[22px] w-[22px] items-center justify-center rounded-full border-[1.8px] border-sage-400 bg-sage-400 text-white dark:border-sage-350 dark:bg-sage-350 dark:text-charcoal-900">
                              <Check className="h-3.5 w-3.5" strokeWidth={3} />
                            </span>
                          </button>

                          <p className="min-w-0 flex-1 truncate text-[15px] text-sage-600/80 line-through decoration-sage-400/75 dark:text-sage-200/70">
                            {item.name}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
