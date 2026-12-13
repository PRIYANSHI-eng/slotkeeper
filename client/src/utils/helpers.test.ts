import { beforeEach, describe, expect, it } from 'vitest';
import { buildGoogleCalendarUrl } from './calendar';
import {
  formatClockTime,
  formatCountdown,
  formatDayHeading,
  getDayPart,
  relativeDayLabel,
  toBusinessDate,
} from './format';
import { clearSavedCustomer, loadSavedCustomer, saveCustomer } from './savedCustomer';
import { countSlots, openShare } from './schedule';

describe('getDayPart', () => {
  it('groups by the hour in India time, not UTC', () => {
    // 03:30 UTC = 09:00 IST, 06:30 UTC = 12:00 IST, 11:30 UTC = 17:00 IST
    expect(getDayPart('2026-12-14T03:30:00.000Z')).toBe('morning');
    expect(getDayPart('2026-12-14T06:30:00.000Z')).toBe('afternoon');
    expect(getDayPart('2026-12-14T11:30:00.000Z')).toBe('evening');
  });
});

describe('relativeDayLabel', () => {
  it('names days next to today and nothing else', () => {
    expect(relativeDayLabel('2026-12-14', '2026-12-14')).toBe('Today');
    expect(relativeDayLabel('2026-12-15', '2026-12-14')).toBe('Tomorrow');
    expect(relativeDayLabel('2026-12-13', '2026-12-14')).toBe('Yesterday');
    expect(relativeDayLabel('2026-12-20', '2026-12-14')).toBeNull();
  });

  it('works across a month end', () => {
    expect(relativeDayLabel('2027-01-01', '2026-12-31')).toBe('Tomorrow');
  });
});

describe('date helpers', () => {
  it('finds the India date of a UTC moment', () => {
    expect(toBusinessDate('2026-12-13T20:30:00.000Z')).toBe('2026-12-14');
  });

  it('formats a day heading without the year', () => {
    expect(formatDayHeading('2026-12-14')).toBe('Monday, 14 December');
  });
});

describe('countSlots', () => {
  it('counts whole slots that end by closing time', () => {
    expect(countSlots('09:00', '17:00', 30)).toBe(16);
    expect(countSlots('09:00', '11:00', 45)).toBe(2);
  });

  it('returns 0 for times that make no sense', () => {
    expect(countSlots('17:00', '09:00', 30)).toBe(0);
    expect(countSlots('09:00', '09:20', 30)).toBe(0);
    expect(countSlots('', '17:00', 30)).toBe(0);
  });
});

describe('buildGoogleCalendarUrl', () => {
  const url = new URL(
    buildGoogleCalendarUrl({
      title: 'Appointment at Test Clinic',
      startTime: '2026-12-14T04:00:00.000Z',
      endTime: '2026-12-14T04:30:00.000Z',
    }),
  );

  it('puts the title and UTC times in the link', () => {
    expect(url.origin + url.pathname).toBe('https://calendar.google.com/calendar/render');
    expect(url.searchParams.get('text')).toBe('Appointment at Test Clinic');
    expect(url.searchParams.get('dates')).toBe('20261214T040000Z/20261214T043000Z');
  });

  it('contains nothing except the action, title and dates', () => {
    expect([...url.searchParams.keys()].sort()).toEqual(['action', 'dates', 'text']);
  });
});

describe('saved customer details', () => {
  beforeEach(() => localStorage.clear());

  it('returns null when nothing was saved', () => {
    expect(loadSavedCustomer()).toBeNull();
  });

  it('saves, loads and clears the details', () => {
    saveCustomer({ customerName: 'Asha Verma', customerPhone: '9876543210' });
    expect(loadSavedCustomer()).toEqual({
      customerName: 'Asha Verma',
      customerPhone: '9876543210',
    });

    clearSavedCustomer();
    expect(loadSavedCustomer()).toBeNull();
  });

  it('ignores stored data that is broken or has the wrong shape', () => {
    localStorage.setItem('slotkeeper.customer', '{ not json');
    expect(loadSavedCustomer()).toBeNull();

    localStorage.setItem('slotkeeper.customer', JSON.stringify({ customerName: 42 }));
    expect(loadSavedCustomer()).toBeNull();
  });
});

describe('formatClockTime', () => {
  it('writes a 24-hour time the way the rest of the app shows times', () => {
    expect(formatClockTime('09:00')).toBe('9:00 am');
    expect(formatClockTime('17:30')).toBe('5:30 pm');
    expect(formatClockTime('00:05')).toBe('12:05 am');
    expect(formatClockTime('12:00')).toBe('12:00 pm');
  });
});

describe('formatCountdown', () => {
  it('uses minutes below an hour, then hours and minutes', () => {
    expect(formatCountdown(5)).toBe('in 5 min');
    expect(formatCountdown(60)).toBe('in 1 h');
    expect(formatCountdown(99)).toBe('in 1 h 39 min');
  });

  it('says "now" when the time has come', () => {
    expect(formatCountdown(0)).toBe('now');
    expect(formatCountdown(-3)).toBe('now');
  });
});

describe('openShare', () => {
  it('gives the start and the length as parts of a whole day', () => {
    expect(openShare('06:00', '18:00')).toEqual({ start: 0.25, length: 0.5 });
  });

  it('has no length when the times are missing or the wrong way round', () => {
    expect(openShare('17:00', '09:00').length).toBe(0);
    expect(openShare('', '09:00')).toEqual({ start: 0, length: 0 });
  });
});
