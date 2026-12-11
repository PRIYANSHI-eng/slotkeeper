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
