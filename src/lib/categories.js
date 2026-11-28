/**
 * Shared category definitions for events and reminders.
 * Edit or extend this list to add new household categories in one place.
 */
export const CATEGORIES = [
  {
    id: 'family',
    label: 'Family',
    dot: 'bg-sage-400',
    badge:
      'bg-sage-100/90 text-sage-600 border-sage-200/80 dark:bg-sage-500/15 dark:text-sage-300 dark:border-sage-500/25',
    chipActive:
      'bg-sage-400 text-white border-sage-400 dark:bg-sage-500 dark:border-sage-500',
    bar: 'bg-sage-400',
  },
  {
    id: 'kids_school',
    label: 'Kids / School',
    dot: 'bg-terracotta-400',
    badge:
      'bg-terracotta-100/80 text-terracotta-600 border-terracotta-200/80 dark:bg-terracotta-400/15 dark:text-terracotta-200 dark:border-terracotta-400/25',
    chipActive:
      'bg-terracotta-400 text-white border-terracotta-400 dark:bg-terracotta-500 dark:border-terracotta-500',
    bar: 'bg-terracotta-400',
  },
  {
    id: 'personal',
    label: 'Personal',
    dot: 'bg-slatewarm-400',
    badge:
      'bg-slatewarm-100/90 text-slatewarm-500 border-slatewarm-400/25 dark:bg-slatewarm-400/15 dark:text-slatewarm-100 dark:border-slatewarm-400/25',
    chipActive:
      'bg-slatewarm-400 text-white border-slatewarm-400 dark:bg-slatewarm-500 dark:border-slatewarm-500',
    bar: 'bg-slatewarm-400',
  },
];

export const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map((cat) => [cat.id, cat])
);

export function getCategory(categoryId) {
  if (!categoryId) return null;
  return CATEGORY_MAP[categoryId] || null;
}
