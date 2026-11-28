import { Clock, FileText } from 'lucide-react';
import { getCategory } from '../lib/categories';
import { formatTime } from '../lib/dates';

export function EventCard({ event, onSelect }) {
  const category = getCategory(event.category);
  const formattedTime = formatTime(event.event_time);

  return (
    <button
      type="button"
      onClick={() => onSelect(event)}
      className="focus-ring group relative flex w-full items-start gap-3.5 rounded-2xl border border-cream-300/90 bg-cream-50/70 p-3.5 text-left transition-all duration-200 hover:border-sage-200 hover:bg-white hover:shadow-card active:scale-[0.99] dark:border-charcoal-700/60 dark:bg-charcoal-850/80 dark:hover:border-sage-500/35 dark:hover:bg-charcoal-800"
    >
      {/* Subtle category accent bar */}
      <span
        aria-hidden="true"
        className={`mt-0.5 h-10 w-1 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-y-105 ${
          category ? category.bar : 'bg-sage-300/70 dark:bg-sage-500/50'
        }`}
      />

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <h4 className="text-[15px] font-medium leading-snug text-charcoal-700 dark:text-charcoal-50">
            {event.title}
          </h4>

          {category && (
            <span
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${category.badge}`}
            >
              {category.label}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-charcoal-500 dark:text-charcoal-200">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-charcoal-400" />
            <span>{formattedTime || 'All day'}</span>
          </span>

          {event.notes && (
            <span className="inline-flex min-w-0 items-center gap-1 text-charcoal-400 dark:text-charcoal-400">
              <FileText className="h-3 w-3 shrink-0" />
              <span className="truncate">{event.notes}</span>
            </span>
          )}
        </div>
      </div>
    </button>
  );
}
