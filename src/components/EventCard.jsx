import { Clock, FileText } from 'lucide-react';
import { getCategory } from '../lib/categories';
import { formatTime } from '../lib/dates';
import { MemberBadge } from './MemberBadge';

export function EventCard({ event, membersById, currentUser, onSelect }) {
  const category = getCategory(event.category);
  const formattedTime = formatTime(event.event_time);

  return (
    <button
      type="button"
      onClick={() => onSelect(event)}
      className="focus-ring group relative flex min-h-[64px] w-full items-start gap-3.5 rounded-2xl border border-cream-300/90 bg-cream-200/45 px-3.5 py-3 text-left transition-all duration-200 hover:border-sage-200 hover:bg-cream-50 hover:shadow-card active:scale-[0.985] dark:border-charcoal-750/90 dark:bg-charcoal-850/90 dark:hover:border-sage-350/45 dark:hover:bg-charcoal-800"
    >
      {/* Subtle vertical category bar */}
      <span
        aria-hidden="true"
        className={`mt-0.5 h-11 w-1 shrink-0 rounded-full transition-transform duration-200 group-hover:scale-y-105 ${
          category ? category.bar : 'bg-sage-300 dark:bg-sage-350/60'
        }`}
      />

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2.5">
          <div className="min-w-0">
            <p className="text-[13px] font-medium text-sage-600 dark:text-sage-200">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 opacity-80" />
                <span>{formattedTime || 'All day'}</span>
              </span>
            </p>
            <h4 className="mt-0.5 text-[16px] font-medium leading-snug text-charcoal-700 dark:text-charcoal-50">
              {event.title}
            </h4>
          </div>

          {category && (
            <span
              className={`mt-0.5 shrink-0 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${category.badge}`}
            >
              {category.label}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <MemberBadge
            createdBy={event.created_by}
            membersById={membersById}
            currentUser={currentUser}
          />

          {event.notes && (
            <p className="flex min-w-0 items-center gap-1.5 text-[13px] text-charcoal-400 dark:text-charcoal-200">
              <FileText className="h-3.5 w-3.5 shrink-0 opacity-75" />
              <span className="truncate">{event.notes}</span>
            </p>
          )}
        </div>
      </div>
    </button>
  );
}
