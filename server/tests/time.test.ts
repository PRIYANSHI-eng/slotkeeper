import { describe, expect, it } from 'vitest';
import {
  addDays,
  businessTimeToUtc,
  getWeekday,
  isValidDateString,
  isValidTimeString,
  timeToMinutes,
  toBusinessDate,
} from '../src/services/time';

describe('isValidDateString', () => {
  it('accepts a real date', () => {
    expect(isValidDateString('2026-12-14')).toBe(true);
  });

  it('rejects wrong formats and impossible dates', () => {
    expect(isValidDateString('14-12-2026')).toBe(false);
    expect(isValidDateString('2026-02-30')).toBe(false);
    expect(isValidDateString('2026-13-01')).toBe(false);
    expect(isValidDateString('')).toBe(false);
  });
});

describe('isValidTimeString', () => {
  it('accepts 24-hour times and rejects everything else', () => {
    expect(isValidTimeString('09:30')).toBe(true);
    expect(isValidTimeString('23:59')).toBe(true);
    expect(isValidTimeString('24:00')).toBe(false);
    expect(isValidTimeString('9:30')).toBe(false);
  });
});

describe('timeToMinutes', () => {
  it('converts HH:mm to minutes after midnight', () => {
    expect(timeToMinutes('00:00')).toBe(0);
    expect(timeToMinutes('09:30')).toBe(570);
  });
});

describe('business time <-> UTC', () => {
  it('converts 09:30 IST to 04:00 UTC', () => {
    expect(businessTimeToUtc('2026-12-14', 570).toISOString()).toBe('2026-12-14T04:00:00.000Z');
  });

  it('moves to the previous UTC day for early-morning IST times', () => {
    // 02:00 IST on the 14th is 20:30 UTC on the 13th.
    expect(businessTimeToUtc('2026-12-14', 120).toISOString()).toBe('2026-12-13T20:30:00.000Z');
  });

  it('finds the business date for a UTC moment', () => {
    // 20:30 UTC on the 13th is already 02:00 on the 14th in India.
    expect(toBusinessDate(new Date('2026-12-13T20:30:00.000Z'))).toBe('2026-12-14');
    expect(toBusinessDate(new Date('2026-12-13T18:00:00.000Z'))).toBe('2026-12-13');
  });
});

describe('getWeekday and addDays', () => {
  it('returns 0 for Sunday and 1 for Monday', () => {
    expect(getWeekday('2026-12-13')).toBe(0);
    expect(getWeekday('2026-12-14')).toBe(1);
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-12-14', 0)).toBe('2026-12-14');
  });
});
