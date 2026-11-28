const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function getWeekdayLabels() {
  return WEEKDAYS_SHORT;
}

/**
 * Formats a Date into local YYYY-MM-DD (avoids UTC midnight date-shift bugs).
 */
export function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayKey() {
  return toDateKey(new Date());
}

/**
 * Safely parses a YYYY-MM-DD string into a local Date at noon.
 */
export function parseDateKey(dateKey) {
  if (!dateKey) return new Date();
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0);
}

export function getGreeting(now = new Date()) {
  const hour = now.getHours();
  if (hour < 12) return { text: 'Good morning', icon: '☀️' };
  if (hour < 18) return { text: 'Good afternoon', icon: '🌤️' };
  return { text: 'Good evening', icon: '🌙' };
}

/**
 * Friendly date heading, e.g. "Saturday, 28 November"
 */
export function formatFriendlyDate(dateOrKey) {
  const date = typeof dateOrKey === 'string' ? parseDateKey(dateOrKey) : dateOrKey;
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'long' }).format(date);
  const day = date.getDate();
  const month = new Intl.DateTimeFormat('en-GB', { month: 'long' }).format(date);
  return `${weekday}, ${day} ${month}`;
}

/**
 * e.g. "November 2026"
 */
export function formatMonthYear(date) {
  return new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * Formats a compact week range label, e.g. "23 – 29 Nov" or "30 Nov – 6 Dec"
 */
export function formatWeekRange(weekDays) {
  if (!weekDays?.length) return '';
  const first = weekDays[0].date;
  const last = weekDays[weekDays.length - 1].date;
  const sameMonth = first.getMonth() === last.getMonth();
  const shortMonth = (d) =>
    new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(d);

  if (sameMonth) {
    return `${first.getDate()} – ${last.getDate()} ${shortMonth(last)}`;
  }
  return `${first.getDate()} ${shortMonth(first)} – ${last.getDate()} ${shortMonth(last)}`;
}

/**
 * Converts PostgreSQL time ("14:30:00" or "14:30") into "2:30 PM".
 */
export function formatTime(timeStr) {
  if (!timeStr) return null;
  const [hoursRaw, minutesRaw] = timeStr.split(':');
  const hours = Number(hoursRaw);
  const minutes = Number(minutesRaw);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;

  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 || 12;
  const displayMinutes = String(minutes).padStart(2, '0');
  return `${displayHour}:${displayMinutes} ${period}`;
}

/**
 * Normalises PostgreSQL time ("14:30:00") to HTML input value ("14:30").
 */
export function toTimeInputValue(timeStr) {
  if (!timeStr) return '';
  return timeStr.slice(0, 5);
}

/**
 * Friendly label for reminder due dates.
 */
export function formatDueDate(dateKey) {
  if (!dateKey) return null;
  const todayKey = getTodayKey();
  const today = parseDateKey(todayKey);
  const target = parseDateKey(dateKey);
  const diffDays = Math.round((target - today) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return { label: 'Today', isToday: true, isOverdue: false };
  if (diffDays === 1) return { label: 'Tomorrow', isToday: false, isOverdue: false };

  const shortLabel = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
  }).format(target);

  if (diffDays < 0) {
    return { label: shortLabel, isToday: false, isOverdue: true };
  }
  return { label: shortLabel, isToday: false, isOverdue: false };
}

export function formatShortTimestamp(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
  }).format(date);
}

/**
 * Returns calendar cells for a Monday-first month grid.
 */
export function getMonthCalendarDays(year, monthIndex) {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0);
  const lastOfMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0);

  // Convert JS Sunday=0..Saturday=6 into Monday=0..Sunday=6
  const startOffset = (firstOfMonth.getDay() + 6) % 7;
  const totalDaysInMonth = lastOfMonth.getDate();
  const totalCells = Math.ceil((startOffset + totalDaysInMonth) / 7) * 7;

  const days = [];
  for (let i = 0; i < totalCells; i++) {
    const dayNum = i - startOffset + 1;
    const date = new Date(year, monthIndex, dayNum, 12, 0, 0);
    days.push({
      date,
      dateKey: toDateKey(date),
      dayNumber: date.getDate(),
      isCurrentMonth: date.getMonth() === monthIndex,
    });
  }
  return days;
}

/**
 * Returns the 7 Monday-first days of the week containing anchorDate.
 */
export function getWeekCalendarDays(anchorDateOrKey) {
  const anchor =
    typeof anchorDateOrKey === 'string'
      ? parseDateKey(anchorDateOrKey)
      : anchorDateOrKey;
  const mondayOffset = (anchor.getDay() + 6) % 7;
  const monday = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    anchor.getDate() - mondayOffset,
    12,
    0,
    0
  );

  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + i,
      12,
      0,
      0
    );
    return {
      date,
      dateKey: toDateKey(date),
      dayNumber: date.getDate(),
      isCurrentMonth: true,
    };
  });
}
