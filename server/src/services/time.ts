import { BUSINESS_UTC_OFFSET_MINUTES } from '../constants';

/**
 * Small date helpers.
 *
 * The idea: the database stores exact moments in UTC, but opening hours are
 * written in business time (IST). These functions convert between the two.
 * A "date string" here always means "YYYY-MM-DD" in business time.
 *
 * All functions are pure: same input, same output, no database, no clock.
 */

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const MS_PER_MINUTE = 60_000;
const OFFSET_MS = BUSINESS_UTC_OFFSET_MINUTES * MS_PER_MINUTE;

/** True for a real calendar date such as "2026-12-14" (so "2026-02-30" is false). */
export function isValidDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  // An impossible date either fails to parse or "rolls over" to another day.
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** True for a 24-hour time such as "09:30". */
export function isValidTimeString(value: string): boolean {
  return TIME_PATTERN.test(value);
}

/** "09:30" -> 570 (minutes after midnight). */
export function timeToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * Turns "this date, this many minutes after midnight, in business time"
 * into the exact UTC moment.
 * Example: ("2026-12-14", 570) is 09:30 IST, which is 04:00 UTC.
 */
export function businessTimeToUtc(date: string, minutesAfterMidnight: number): Date {
  const midnightAsIfUtc = new Date(`${date}T00:00:00.000Z`).getTime();
  return new Date(midnightAsIfUtc + minutesAfterMidnight * MS_PER_MINUTE - OFFSET_MS);
}

/** The calendar date in business time for an exact moment. */
export function toBusinessDate(moment: Date): string {
  return new Date(moment.getTime() + OFFSET_MS).toISOString().slice(0, 10);
}

/** Day of the week for a date string: 0 = Sunday ... 6 = Saturday. */
export function getWeekday(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

/** addDays("2026-12-31", 1) -> "2027-01-01" */
export function addDays(date: string, days: number): string {
  const result = new Date(`${date}T00:00:00.000Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}
