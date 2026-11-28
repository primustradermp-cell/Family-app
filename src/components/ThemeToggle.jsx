import { Moon, Sun } from 'lucide-react';

export function ThemeToggle({ isDark, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="focus-ring inline-flex h-11 w-11 items-center justify-center rounded-full border border-cream-300 bg-cream-50/95 text-charcoal-500 shadow-card transition-all duration-200 hover:border-sage-300 hover:text-charcoal-700 active:scale-95 dark:border-charcoal-750 dark:bg-charcoal-800 dark:text-charcoal-200 dark:shadow-card-dark dark:hover:border-sage-350/50 dark:hover:text-charcoal-50"
    >
      {isDark ? (
        <Sun className="h-[18px] w-[18px] text-amber-300/90 transition-transform duration-300" />
      ) : (
        <Moon className="h-[18px] w-[18px] text-charcoal-500 transition-transform duration-300" />
      )}
    </button>
  );
}
