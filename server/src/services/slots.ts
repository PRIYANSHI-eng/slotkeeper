import { BOOKING_WINDOW_DAYS } from '../constants';
import type { DayHours } from '../models/Settings';
import { addDays, businessTimeToUtc, getWeekday, timeToMinutes, toBusinessDate } from './time';

/**
 * Slot logic - the core rules of the app.
 *
 * Everything here is a pure function: it receives the settings, the existing
 * appointments and the current time as arguments and returns a result.
 * It never touches the database, which makes it easy to unit-test.
 */

export interface TimeRange {
  startTime: Date;
  endTime: Date;
}

export interface Slot extends TimeRange {
  available: boolean;
}

/** The part of the settings that decides when slots exist. */
export interface ScheduleRules {
  slotMinutes: number;
  weeklyHours: DayHours[];
  holidays: string[];
}

export type ClosedReason = 'holiday' | 'closed_day';

export interface BookableDate {
  date: string;
  weekday: number;
  isOpen: boolean;
}

/** Why the business is closed on a date, or null when it is open. */
export function getClosedReason(date: string, rules: ScheduleRules): ClosedReason | null {
  if (rules.holidays.includes(date)) return 'holiday';

  const hours = rules.weeklyHours.find((entry) => entry.day === getWeekday(date));
  if (!hours || !hours.isOpen) return 'closed_day';

  return null;
}

/** Two time ranges overlap when each one starts before the other ends. */
export function rangesOverlap(a: TimeRange, b: TimeRange): boolean {
  return a.startTime < b.endTime && b.startTime < a.endTime;
}

/** Customers may book from today up to BOOKING_WINDOW_DAYS days (today included). */
export function isWithinBookingWindow(date: string, now: Date): boolean {
  const today = toBusinessDate(now);
  const lastDay = addDays(today, BOOKING_WINDOW_DAYS - 1);
  // "YYYY-MM-DD" strings sort in calendar order, so plain comparison works.
  return date >= today && date <= lastDay;
}

/**
 * Builds every slot for one day and marks each one available or not.
 *
 * A slot is NOT available when:
 *   - it has already started (it is in the past), or
 *   - it overlaps an appointment that is still active.
 *
 * A closed day (weekly day off or holiday) has no slots at all.
 */
export function generateDaySlots(input: {
  date: string;
  rules: ScheduleRules;
  booked: TimeRange[];
  now: Date;
}): Slot[] {
  const { date, rules, booked, now } = input;

  if (getClosedReason(date, rules) !== null) return [];

  // getClosedReason returned null, so the hours for this weekday exist.
  const hours = rules.weeklyHours.find((entry) => entry.day === getWeekday(date))!;
  const openMinutes = timeToMinutes(hours.openTime);
  const closeMinutes = timeToMinutes(hours.closeTime);

  const slots: Slot[] = [];

  // A slot is only created if it ends at or before closing time.
  for (
    let start = openMinutes;
    start + rules.slotMinutes <= closeMinutes;
    start += rules.slotMinutes
  ) {
    const range: TimeRange = {
      startTime: businessTimeToUtc(date, start),
      endTime: businessTimeToUtc(date, start + rules.slotMinutes),
    };

    const isInFuture = range.startTime > now;
    const isTaken = booked.some((appointment) => rangesOverlap(range, appointment));

    slots.push({ ...range, available: isInFuture && !isTaken });
  }

  return slots;
}

/**
 * The list of dates shown on the booking page.
 *
 * A date counts as open only if it still has a slot that has not started.
 * So late in the evening "today" is shown as closed, instead of being
 * offered and then showing an empty list of times.
 * (Whether a slot is already booked is not checked here - only the timetable.)
 */
export function getBookableDates(rules: ScheduleRules, now: Date): BookableDate[] {
  const today = toBusinessDate(now);

  return Array.from({ length: BOOKING_WINDOW_DAYS }, (_, index) => {
    const date = addDays(today, index);
    const hasUpcomingSlot = generateDaySlots({ date, rules, booked: [], now }).some(
      (slot) => slot.available,
    );

    return { date, weekday: getWeekday(date), isOpen: hasUpcomingSlot };
  });
}
