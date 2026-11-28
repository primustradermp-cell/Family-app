/**
 * Shared category definitions for events and reminders.
 * Edit or extend this list to add new household categories in one place.
 */
export const CATEGORIES = [
  {
    id: 'family',
    label: 'Family',
    dot: 'bg-sage-400 dark:bg-sage-350',
    badge:
      'bg-sage-100/85 text-sage-600 border-sage-200/80 dark:bg-sage-350/15 dark:text-sage-200 dark:border-sage-350/30',
    chipActive:
      'bg-sage-400 text-white border-sage-400 dark:bg-sage-350 dark:text-charcoal-900 dark:border-sage-350',
    bar: 'bg-sage-400 dark:bg-sage-350',
  },
  {
    id: 'kids_school',
    label: 'Kids / School',
    dot: 'bg-terracotta-400 dark:bg-terracotta-300',
    badge:
      'bg-terracotta-100/80 text-terracotta-600 border-terracotta-200/80 dark:bg-terracotta-300/15 dark:text-terracotta-200 dark:border-terracotta-300/30',
    chipActive:
      'bg-terracotta-400 text-white border-terracotta-400 dark:bg-terracotta-300 dark:text-charcoal-900 dark:border-terracotta-300',
    bar: 'bg-terracotta-400 dark:bg-terracotta-300',
  },
  {
    id: 'personal',
    label: 'Personal',
    dot: 'bg-slatewarm-400 dark:bg-slatewarm-300',
    badge:
      'bg-slatewarm-100/85 text-slatewarm-500 border-slatewarm-400/25 dark:bg-slatewarm-300/15 dark:text-slatewarm-100 dark:border-slatewarm-300/30',
    chipActive:
      'bg-slatewarm-400 text-white border-slatewarm-400 dark:bg-slatewarm-300 dark:text-charcoal-900 dark:border-slatewarm-300',
    bar: 'bg-slatewarm-400 dark:bg-slatewarm-300',
  },
];

export const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map((cat) => [cat.id, cat])
);

export function getCategory(categoryId) {
  if (!categoryId) return null;
  return CATEGORY_MAP[categoryId] || null;
}
