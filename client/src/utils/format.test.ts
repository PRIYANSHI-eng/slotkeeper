import { describe, expect, it } from 'vitest';
import {
  describeDate,
  formatDateString,
  formatLongDate,
  formatTime,
  todayInBusinessTime,
} from './format';

/**
 * These tests give the same result on any computer, because the helpers
 * always format in India time instead of the computer's own time zone.
 */

describe('formatTime', () => {
  it('shows a UTC moment in India time', () => {
    // 04:00 UTC is 09:30 in India.
    expect(formatTime('2026-12-14T04:00:00.000Z').toLowerCase()).toBe('9:30 am');
  });
});

describe('formatLongDate', () => {
  it('uses the India date even when the UTC date is one day earlier', () => {
    // 20:30 UTC on the 13th is 02:00 on the 14th in India.
    expect(formatLongDate('2026-12-13T20:30:00.000Z')).toContain('14 December 2026');
  });
});

describe('describeDate', () => {
  it('splits a date string into weekday, day and month', () => {
    expect(describeDate('2026-12-14')).toEqual({ weekday: 'Mon', day: '14', month: 'Dec' });
  });
});

describe('formatDateString', () => {
  it('formats a date string for display', () => {
    expect(formatDateString('2026-12-25')).toBe('25 Dec 2026');
  });
});

describe('todayInBusinessTime', () => {
  it('returns the India date as YYYY-MM-DD', () => {
    expect(todayInBusinessTime(new Date('2026-12-13T20:30:00.000Z'))).toBe('2026-12-14');
  });
});
