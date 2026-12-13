/**
 * Display helpers.
 * The API sends exact moments in UTC. Everything is shown in the business
 * time zone (IST), whatever time zone the visitor's computer uses.
 */

const BUSINESS_TIME_ZONE = 'Asia/Kolkata';

export const WEEKDAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const timeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: BUSINESS_TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const longDateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: BUSINESS_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

// "en-CA" writes dates as YYYY-MM-DD, which is the format the API uses.
const isoDateFormatter = new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TIME_ZONE });

/** "2026-12-14T04:00:00.000Z" -> "9:30 am" */
export function formatTime(isoDateTime: string): string {
  return timeFormatter.format(new Date(isoDateTime));
}

/** "2026-12-14T04:00:00.000Z" -> "Monday, 14 December 2026" */
export function formatLongDate(isoDateTime: string): string {
  return longDateFormatter.format(new Date(isoDateTime));
}

/** "2026-12-14T04:00:00.000Z" -> "9:30 am - 10:00 am" */
export function formatTimeRange(startTime: string, endTime: string): string {
  return `${formatTime(startTime)} - ${formatTime(endTime)}`;
}

/** Splits "2026-12-14" into the pieces shown on a date button. */
export function describeDate(date: string): { weekday: string; day: string; month: string } {
  // The date string has no time zone, so read it as UTC and print it as UTC.
  const value = new Date(`${date}T00:00:00.000Z`);
  const part = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...options }).format(value);

  return {
    weekday: part({ weekday: 'short' }),
    day: part({ day: 'numeric' }),
    month: part({ month: 'short' }),
  };
}

/** "2026-12-14" -> "14 Dec 2026" */
export function formatDateString(date: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00.000Z`));
}

/** Today's date in business time as "YYYY-MM-DD". */
export function todayInBusinessTime(now: Date = new Date()): string {
  return isoDateFormatter.format(now);
}

/** The business-time date ("YYYY-MM-DD") of an exact moment. */
export function toBusinessDate(isoDateTime: string): string {
  return isoDateFormatter.format(new Date(isoDateTime));
}

/** "2026-12-14" -> "Monday, 14 December" */
export function formatDayHeading(date: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${date}T00:00:00.000Z`));
}

export type DayPart = 'morning' | 'afternoon' | 'evening';

// "en-GB" with a 23-hour cycle writes times as "14:05", which is easy to split.
const clockFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: BUSINESS_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Minutes after midnight, in business time: 10:30 am -> 630. Places a time on the dial. */
export function minuteOfBusinessDay(isoDateTime: string): number {
  const [hours, minutes] = clockFormatter.format(new Date(isoDateTime)).split(':').map(Number);
  return hours * 60 + minutes;
}

/** Which part of the day a moment falls in, in business time. Used to group slots. */
export function getDayPart(isoDateTime: string): DayPart {
  const hour = Math.floor(minuteOfBusinessDay(isoDateTime) / 60);

  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** "Today", "Tomorrow" or "Yesterday" when the date is that close, otherwise null. */
export function relativeDayLabel(date: string, today: string): string | null {
  const daysApart = Math.round(
    (Date.parse(`${date}T00:00:00.000Z`) - Date.parse(`${today}T00:00:00.000Z`)) / MS_PER_DAY,
  );

  if (daysApart === 0) return 'Today';
  if (daysApart === 1) return 'Tomorrow';
  if (daysApart === -1) return 'Yesterday';
  return null;
}

/** "09:00" -> "9:00 am", "17:30" -> "5:30 pm". For the opening hours, which are plain clock times. */
export function formatClockTime(time: string): string {
  const [hours, minutes] = time.split(':').map(Number);
  const period = hours < 12 ? 'am' : 'pm';

  return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')} ${period}`;
}

/** How long until something starts: 5 -> "in 5 min", 60 -> "in 1 h", 99 -> "in 1 h 39 min". */
export function formatCountdown(minutes: number): string {
  if (minutes <= 0) return 'now';

  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  if (hours === 0) return `in ${rest} min`;
  return rest === 0 ? `in ${hours} h` : `in ${hours} h ${rest} min`;
}
