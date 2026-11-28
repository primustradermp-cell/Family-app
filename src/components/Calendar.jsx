import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { getCategory } from '../lib/categories';
import {
  formatFriendlyDate,
  formatMonthYear,
  formatWeekRange,
  getMonthCalendarDays,
  getTodayKey,
  getWeekCalendarDays,
  getWeekdayLabels,
  parseDateKey,
} from '../lib/dates';
import { EventCard } from './EventCard';

function getDefaultCalendarView() {
  if (typeof window === 'undefined') return 'month';
  return window.matchMedia('(min-width: 768px)').matches ? 'month' : 'week';
}

export function Calendar({
  events,
  membersById,
  currentUser,
  selectedDateKey,
  onSelectDate,
  onAddEvent,
  onSelectEvent,
  loading,
}) {
  const todayKey = getTodayKey();
  const [viewMode, setViewMode] = useState(getDefaultCalendarView); // mobile: 'week', desktop: 'month'
  const [cursorDate, setCursorDate] = useState(() => parseDateKey(selectedDateKey));

  const weekdayLabels = getWeekdayLabels();

  // Keep the visible calendar period aligned if selectedDateKey jumps (e.g. after adding an event)
  useEffect(() => {
    const target = parseDateKey(selectedDateKey);
    setCursorDate((prev) => {
      if (viewMode === 'month') {
        if (
          prev.getFullYear() === target.getFullYear() &&
          prev.getMonth() === target.getMonth()
        ) {
          return prev;
        }
        return new Date(target.getFullYear(), target.getMonth(), 1, 12, 0, 0);
      }
      const weekDays = getWeekCalendarDays(prev);
      if (weekDays.some((d) => d.dateKey === selectedDateKey)) {
        return prev;
      }
      return target;
    });
  }, [selectedDateKey, viewMode]);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    for (const evt of events) {
      if (!evt.event_date) continue;
      if (!map.has(evt.event_date)) {
        map.set(evt.event_date, []);
      }
      map.get(evt.event_date).push(evt);
    }
    return map;
  }, [events]);

  const calendarDays = useMemo(() => {
    if (viewMode === 'week') {
      return getWeekCalendarDays(cursorDate);
    }
    return getMonthCalendarDays(cursorDate.getFullYear(), cursorDate.getMonth());
  }, [viewMode, cursorDate]);

  const selectedDayEvents = eventsByDate.get(selectedDateKey) || [];

  const handleNavigate = (direction) => {
    setCursorDate((prev) => {
      if (viewMode === 'week') {
        return new Date(
          prev.getFullYear(),
          prev.getMonth(),
          prev.getDate() + direction * 7,
          12,
          0,
          0
        );
      }
      return new Date(prev.getFullYear(), prev.getMonth() + direction, 1, 12, 0, 0);
    });
  };

  const handleJumpToday = () => {
    const today = parseDateKey(todayKey);
    setCursorDate(today);
    onSelectDate(todayKey);
  };

  const handleDayClick = (day) => {
    onSelectDate(day.dateKey);
    if (viewMode === 'month' && !day.isCurrentMonth) {
      setCursorDate(new Date(day.date.getFullYear(), day.date.getMonth(), 1, 12, 0, 0));
    }
  };

  const handleSwitchView = (mode) => {
    setViewMode(mode);
    setCursorDate(parseDateKey(selectedDateKey));
  };

  const isViewingTodayPeriod = useMemo(() => {
    if (viewMode === 'week') {
      return calendarDays.some((d) => d.dateKey === todayKey);
    }
    const today = parseDateKey(todayKey);
    return (
      cursorDate.getFullYear() === today.getFullYear() &&
      cursorDate.getMonth() === today.getMonth()
    );
  }, [viewMode, calendarDays, cursorDate, todayKey]);

  const periodLabel =
    viewMode === 'week' ? formatWeekRange(calendarDays) : formatMonthYear(cursorDate);

  return (
    <section
      aria-label="Important Events"
      className="rounded-card border border-cream-300/95 bg-cream-50/95 p-4 shadow-card backdrop-blur-sm transition-colors duration-200 dark:border-charcoal-750 dark:bg-charcoal-800/95 dark:shadow-card-dark sm:p-6"
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[20px] font-semibold tracking-[-0.015em] text-charcoal-700 dark:text-charcoal-50 sm:text-[21px]">
            Important Events
          </h2>
          <p className="mt-0.5 text-[13.5px] text-charcoal-400 dark:text-charcoal-200 sm:text-sm">
            Our shared family calendar.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAddEvent(selectedDateKey)}
          className="focus-ring inline-flex min-h-[46px] shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-b from-sage-400 to-sage-500 px-4 py-2.5 text-[14.5px] font-semibold text-white shadow-elevated -translate-y-[1px] transition-all duration-150 hover:brightness-[1.03] active:translate-y-0 active:scale-[0.97] dark:from-sage-350 dark:to-sage-400 dark:text-charcoal-900 dark:shadow-elevated-dark sm:min-h-[44px] sm:px-4 sm:text-sm"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>Add Event</span>
        </button>
      </div>

      {/* Calendar Navigation & Compact View Toggle */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => handleNavigate(-1)}
            aria-label={viewMode === 'week' ? 'Previous week' : 'Previous month'}
            className="focus-ring -ml-2 inline-flex h-11 w-11 items-center justify-center rounded-full text-charcoal-500 transition-colors hover:bg-cream-200 hover:text-charcoal-700 active:scale-95 dark:text-charcoal-200 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <h3 className="min-w-[126px] text-center text-[15px] font-semibold text-charcoal-700 dark:text-charcoal-50 sm:min-w-[140px]">
            {periodLabel}
          </h3>

          <button
            type="button"
            onClick={() => handleNavigate(1)}
            aria-label={viewMode === 'week' ? 'Next week' : 'Next month'}
            className="focus-ring inline-flex h-11 w-11 items-center justify-center rounded-full text-charcoal-500 transition-colors hover:bg-cream-200 hover:text-charcoal-700 active:scale-95 dark:text-charcoal-200 dark:hover:bg-charcoal-750 dark:hover:text-charcoal-50"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {(!isViewingTodayPeriod || selectedDateKey !== todayKey) && (
            <button
              type="button"
              onClick={handleJumpToday}
              className="focus-ring inline-flex min-h-[38px] items-center rounded-full border border-cream-300 bg-cream-200/70 px-3 text-xs font-medium text-charcoal-600 transition-colors hover:border-sage-300 hover:text-sage-600 active:scale-95 dark:border-charcoal-750 dark:bg-charcoal-850 dark:text-charcoal-200 dark:hover:border-sage-350/50 dark:hover:text-sage-200"
            >
              Today
            </button>
          )}

          <div
            role="group"
            aria-label="Calendar view mode"
            className="inline-flex rounded-full border border-cream-300 bg-cream-200/80 p-0.5 dark:border-charcoal-750 dark:bg-charcoal-850"
          >
            <button
              type="button"
              onClick={() => handleSwitchView('week')}
              aria-pressed={viewMode === 'week'}
              className={`focus-ring min-h-[34px] rounded-full px-3 text-xs font-medium transition-all ${
                viewMode === 'week'
                  ? 'bg-cream-50 text-charcoal-700 shadow-sm dark:bg-charcoal-750 dark:text-charcoal-50'
                  : 'text-charcoal-500 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:text-charcoal-50'
              }`}
            >
              Week
            </button>
            <button
              type="button"
              onClick={() => handleSwitchView('month')}
              aria-pressed={viewMode === 'month'}
              className={`focus-ring min-h-[34px] rounded-full px-3 text-xs font-medium transition-all ${
                viewMode === 'month'
                  ? 'bg-cream-50 text-charcoal-700 shadow-sm dark:bg-charcoal-750 dark:text-charcoal-50'
                  : 'text-charcoal-500 hover:text-charcoal-700 dark:text-charcoal-200 dark:hover:text-charcoal-50'
              }`}
            >
              Month
            </button>
          </div>
        </div>
      </div>

      {/* Weekday Labels */}
      <div className="mt-3 grid grid-cols-7 gap-1 text-center">
        {weekdayLabels.map((label) => (
          <div
            key={label}
            className="py-1 text-[11px] font-medium uppercase tracking-wider text-charcoal-400 dark:text-charcoal-200/80"
          >
            {label}
          </div>
        ))}
      </div>

      {/* Calendar Grid — comfortable 46px+ tap areas */}
      <div className="mt-0.5 grid grid-cols-7 gap-1.5">
        {calendarDays.map((day) => {
          const isToday = day.dateKey === todayKey;
          const isSelected = day.dateKey === selectedDateKey;
          const dayEvents = eventsByDate.get(day.dateKey) || [];
          const hasEvents = dayEvents.length > 0;

          const dots = dayEvents.slice(0, 3).map((evt) => {
            const cat = getCategory(evt.category);
            return cat ? cat.dot : 'bg-terracotta-500 dark:bg-terracotta-300';
          });

          return (
            <button
              key={day.dateKey}
              type="button"
              onClick={() => handleDayClick(day)}
              aria-label={`${formatFriendlyDate(day.date)}${
                dayEvents.length
                  ? `, ${dayEvents.length} ${dayEvents.length === 1 ? 'event' : 'events'}`
                  : ''
              }`}
              aria-pressed={isSelected}
              className={`focus-ring relative flex min-h-[48px] flex-col items-center justify-center rounded-2xl transition-all duration-150 active:translate-y-0 active:scale-95 sm:min-h-[52px] ${
                isSelected
                  ? 'bg-gradient-to-b from-sage-400 to-sage-500 font-bold text-white shadow-elevated ring-2 ring-sage-200/90 -translate-y-0.5 dark:from-sage-350 dark:to-sage-400 dark:text-charcoal-900 dark:ring-sage-350/40 dark:shadow-elevated-dark'
                  : hasEvents
                  ? isToday
                    ? 'bg-terracotta-100/95 font-bold text-terracotta-600 ring-2 ring-inset ring-sage-400/80 shadow-sm hover:bg-terracotta-100 dark:bg-terracotta-300/25 dark:text-terracotta-100 dark:ring-sage-350/70'
                    : day.isCurrentMonth
                    ? 'bg-terracotta-100/85 font-bold text-terracotta-600 ring-1 ring-inset ring-terracotta-300/85 shadow-sm hover:bg-terracotta-100 dark:bg-terracotta-300/20 dark:text-terracotta-100 dark:ring-terracotta-300/45 dark:hover:bg-terracotta-300/30'
                    : 'bg-terracotta-50/75 font-semibold text-terracotta-500/80 ring-1 ring-inset ring-terracotta-200/70 dark:bg-terracotta-300/10 dark:text-terracotta-200/65 dark:ring-terracotta-300/25'
                  : isToday
                  ? 'bg-sage-100/95 font-semibold text-sage-600 ring-1 ring-inset ring-sage-300 shadow-sm hover:bg-sage-100 dark:bg-sage-350/20 dark:text-sage-200 dark:ring-sage-350/50'
                  : day.isCurrentMonth
                  ? 'font-medium text-charcoal-700 hover:bg-cream-200/90 dark:text-charcoal-50 dark:hover:bg-charcoal-750/60'
                  : 'text-charcoal-400/55 hover:bg-cream-200/50 dark:text-charcoal-200/35 dark:hover:bg-charcoal-750/30'
              }`}
            >
              {/* Small count badge in top-right when 2+ events are booked on a day */}
              {dayEvents.length > 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[9.5px] font-bold leading-none ${
                    isSelected
                      ? 'bg-white/95 text-sage-600 dark:bg-charcoal-900/90 dark:text-sage-200'
                      : 'bg-terracotta-500 text-white dark:bg-terracotta-300 dark:text-charcoal-900'
                  }`}
                >
                  {dayEvents.length}
                </span>
              )}

              <span className="text-[15px] leading-none">{day.dayNumber}</span>

              <span className="mt-1.5 flex h-1.5 items-center gap-1" aria-hidden="true">
                {dayEvents.length === 1 ? (
                  <span
                    className={`h-1.5 w-4 rounded-full ${
                      isSelected
                        ? 'bg-white/95 dark:bg-charcoal-900/85'
                        : dots[0]
                    }`}
                  />
                ) : (
                  dots.map((dotClass, idx) => (
                    <span
                      key={`${day.dateKey}-dot-${idx}`}
                      className={`h-1.5 w-1.5 rounded-full ${
                        isSelected
                          ? 'bg-white/95 dark:bg-charcoal-900/85'
                          : dotClass
                      }`}
                    />
                  ))
                )}
              </span>
            </button>
          );
        })}
      </div>

      {/* Prominent Selected-Day Agenda */}
      <div className="mt-5 border-t border-cream-300/90 pt-4 dark:border-charcoal-750 sm:mt-6 sm:pt-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[17px] font-semibold tracking-[-0.01em] text-charcoal-700 dark:text-charcoal-50">
            {formatFriendlyDate(selectedDateKey)}
          </h3>
          {selectedDayEvents.length > 0 && (
            <span className="rounded-full bg-cream-200 px-2.5 py-0.5 text-xs font-medium text-charcoal-500 dark:bg-charcoal-750 dark:text-charcoal-200">
              {selectedDayEvents.length}{' '}
              {selectedDayEvents.length === 1 ? 'event' : 'events'}
            </span>
          )}
        </div>

        <div className="mt-3 space-y-2.5">
          {loading ? (
            <div className="space-y-2.5">
              <div className="h-[68px] animate-pulse rounded-2xl bg-cream-200/80 dark:bg-charcoal-750/50" />
              <div className="h-[68px] animate-pulse rounded-2xl bg-cream-200/50 dark:bg-charcoal-750/35" />
            </div>
          ) : selectedDayEvents.length > 0 ? (
            selectedDayEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                membersById={membersById}
                currentUser={currentUser}
                onSelect={onSelectEvent}
              />
            ))
          ) : (
            <div className="rounded-2xl border border-dashed border-cream-300 bg-cream-200/45 px-4 py-5 text-center dark:border-charcoal-750 dark:bg-charcoal-850/60 sm:py-6">
              <CalendarDays
                className="mx-auto h-5 w-5 text-sage-400 dark:text-sage-350"
                strokeWidth={1.8}
              />
              <p className="mt-2 text-[15px] font-medium text-charcoal-700 dark:text-charcoal-50">
                Nothing planned for this day.
              </p>
              <p className="mt-0.5 text-[13.5px] text-charcoal-400 dark:text-charcoal-200">
                Enjoy a little breathing room.
              </p>
              <button
                type="button"
                onClick={() => onAddEvent(selectedDateKey)}
                className="focus-ring mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-2 text-[13.5px] font-medium text-sage-600 transition-colors hover:bg-sage-100/90 active:scale-95 dark:text-sage-200 dark:hover:bg-sage-350/15"
              >
                <Plus className="h-4 w-4" />
                <span>Add something for this day</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
