import { describe, expect, it } from 'vitest';
import {
  generateDaySlots,
  getBookableDates,
  getClosedReason,
  isWithinBookingWindow,
  rangesOverlap,
  type ScheduleRules,
} from '../src/services/slots';

/** Open Monday to Saturday 09:00-11:00, closed on Sunday, 30-minute slots. */
const rules: ScheduleRules = {
  slotMinutes: 30,
  weeklyHours: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
    day,
    isOpen: day !== 0,
    openTime: '09:00',
    closeTime: '11:00',
  })),
  holidays: ['2026-12-25'],
};

const MONDAY = '2026-12-14';
const SUNDAY = '2026-12-13';

/** A moment well before the test dates, so no slot is "in the past". */
const EARLIER = new Date('2026-12-10T00:00:00.000Z');

/** Shows slot start times in UTC, e.g. "03:30". 09:00 IST is 03:30 UTC. */
const startTimes = (slots: { startTime: Date }[]) =>
  slots.map((slot) => slot.startTime.toISOString().slice(11, 16));

describe('getClosedReason', () => {
  it('returns null on a normal open day', () => {
    expect(getClosedReason(MONDAY, rules)).toBeNull();
  });

  it('reports the weekly day off', () => {
    expect(getClosedReason(SUNDAY, rules)).toBe('closed_day');
  });

  it('reports a holiday even when that weekday is normally open', () => {
    expect(getClosedReason('2026-12-25', rules)).toBe('holiday');
  });
});

describe('rangesOverlap', () => {
  const range = (start: string, end: string) => ({
    startTime: new Date(`2026-12-14T${start}:00.000Z`),
    endTime: new Date(`2026-12-14T${end}:00.000Z`),
  });

  it('is true when ranges share time', () => {
    expect(rangesOverlap(range('09:00', '09:30'), range('09:15', '09:45'))).toBe(true);
  });

  it('is false when one range ends exactly as the next begins', () => {
    expect(rangesOverlap(range('09:00', '09:30'), range('09:30', '10:00'))).toBe(false);
  });
});

describe('generateDaySlots', () => {
  it('creates one slot per 30 minutes between opening and closing', () => {
    const slots = generateDaySlots({ date: MONDAY, rules, booked: [], now: EARLIER });

    expect(startTimes(slots)).toEqual(['03:30', '04:00', '04:30', '05:00']);
    expect(slots.every((slot) => slot.available)).toBe(true);
  });

  it('gives each slot the right end time', () => {
    const [first] = generateDaySlots({ date: MONDAY, rules, booked: [], now: EARLIER });

    expect(first.endTime.getTime() - first.startTime.getTime()).toBe(30 * 60 * 1000);
  });

  it('does not create a slot that would end after closing time', () => {
    // 09:00-11:00 with 45-minute slots: 09:00 and 09:45 fit, 10:30 would end at 11:15.
    const slots = generateDaySlots({
      date: MONDAY,
      rules: { ...rules, slotMinutes: 45 },
      booked: [],
      now: EARLIER,
    });

    expect(slots).toHaveLength(2);
  });

  it('returns no slots on a closed day or a holiday', () => {
    expect(generateDaySlots({ date: SUNDAY, rules, booked: [], now: EARLIER })).toEqual([]);
    expect(generateDaySlots({ date: '2026-12-25', rules, booked: [], now: EARLIER })).toEqual([]);
  });

  it('marks a booked slot as not available', () => {
    const booked = [
      {
        startTime: new Date('2026-12-14T04:00:00.000Z'),
        endTime: new Date('2026-12-14T04:30:00.000Z'),
      },
    ];

    const slots = generateDaySlots({ date: MONDAY, rules, booked, now: EARLIER });

    expect(slots.map((slot) => slot.available)).toEqual([true, false, true, true]);
  });

  it('blocks every slot that overlaps a longer, older appointment', () => {
    // A 60-minute appointment made before the owner changed to 30-minute slots.
    const booked = [
      {
        startTime: new Date('2026-12-14T03:30:00.000Z'),
        endTime: new Date('2026-12-14T04:30:00.000Z'),
      },
    ];

    const slots = generateDaySlots({ date: MONDAY, rules, booked, now: EARLIER });

    expect(slots.map((slot) => slot.available)).toEqual([false, false, true, true]);
  });

  it('marks slots that have already started as not available', () => {
    // 09:40 IST on Monday: the 09:00 and 09:30 slots have started.
    const now = new Date('2026-12-14T04:10:00.000Z');

    const slots = generateDaySlots({ date: MONDAY, rules, booked: [], now });

    expect(slots.map((slot) => slot.available)).toEqual([false, false, true, true]);
  });
});

describe('isWithinBookingWindow', () => {
  // 10:00 IST on Monday 14 December.
  const now = new Date('2026-12-14T04:30:00.000Z');

  it('allows today and the last day of the 14-day window', () => {
    expect(isWithinBookingWindow('2026-12-14', now)).toBe(true);
    expect(isWithinBookingWindow('2026-12-27', now)).toBe(true);
  });

  it('rejects yesterday and the day after the window ends', () => {
    expect(isWithinBookingWindow('2026-12-13', now)).toBe(false);
    expect(isWithinBookingWindow('2026-12-28', now)).toBe(false);
  });
});

describe('getBookableDates', () => {
  it('lists 14 days from today and flags closed days', () => {
    const now = new Date('2026-12-14T04:30:00.000Z');

    const dates = getBookableDates(rules, now);

    expect(dates).toHaveLength(14);
    expect(dates[0]).toEqual({ date: '2026-12-14', weekday: 1, isOpen: true });
    // 20 December 2026 is a Sunday, 25 December is a holiday.
    expect(dates.find((entry) => entry.date === '2026-12-20')?.isOpen).toBe(false);
    expect(dates.find((entry) => entry.date === '2026-12-25')?.isOpen).toBe(false);
  });

  it('shows today as closed once the last slot of the day has started', () => {
    // 22:00 IST on Monday - the business closed at 11:00.
    const lateEvening = new Date('2026-12-14T16:30:00.000Z');

    const dates = getBookableDates(rules, lateEvening);

    expect(dates[0]).toEqual({ date: '2026-12-14', weekday: 1, isOpen: false });
    expect(dates[1].isOpen).toBe(true);
  });
});
