import { describe, expect, it } from 'vitest';
import type { Appointment, Slot } from '../api/types';
import { toDialSlots, toPreviewDialSlots, toScheduleDialSlots } from './dial';
import { minuteOfBusinessDay } from './format';

// 09:00 IST (free) and 09:30 IST (taken)
const slots: Slot[] = [
  { startTime: '2026-12-14T03:30:00.000Z', endTime: '2026-12-14T04:00:00.000Z', available: true },
  { startTime: '2026-12-14T04:00:00.000Z', endTime: '2026-12-14T04:30:00.000Z', available: false },
];

describe('minuteOfBusinessDay', () => {
  it('counts minutes after midnight in India time', () => {
    expect(minuteOfBusinessDay('2026-12-14T03:30:00.000Z')).toBe(9 * 60);
    expect(minuteOfBusinessDay('2026-12-14T12:15:00.000Z')).toBe(17 * 60 + 45);
  });

  it('is 0 at midnight in India, which is still the day before in UTC', () => {
    expect(minuteOfBusinessDay('2026-12-13T18:30:00.000Z')).toBe(0);
  });
});

describe('toDialSlots', () => {
  it('places each slot by its time of day and marks free and taken', () => {
    expect(toDialSlots(slots, null)).toEqual([
      { id: '2026-12-14T03:30:00.000Z', minuteOfDay: 540, state: 'free' },
      { id: '2026-12-14T04:00:00.000Z', minuteOfDay: 570, state: 'taken' },
    ]);
  });

  it('marks the chosen slot as selected', () => {
    const [first, second] = toDialSlots(slots, '2026-12-14T03:30:00.000Z');
    expect(first.state).toBe('selected');
    expect(second.state).toBe('taken');
  });

  it('gives an empty dial for a day without slots', () => {
    expect(toDialSlots([], null)).toEqual([]);
  });
});

describe('toScheduleDialSlots', () => {
  const visit: Appointment = {
    id: 'v1',
    // The same moment as the second slot, written without milliseconds.
    startTime: '2026-12-14T04:00:00Z',
    endTime: '2026-12-14T04:30:00Z',
    customerName: 'Asha Verma',
    customerPhone: '9876543210',
    note: '',
    status: 'booked',
    bookingCode: 'K7M2QXTB',
    createdAt: '2026-12-10T10:00:00.000Z',
  };

  it('stands a peg up where a visit is booked and lays the others flat', () => {
    const states = toScheduleDialSlots(slots, [visit], null).map((slot) => slot.state);

    expect(states).toEqual(['taken', 'free']);
  });

  it('marks the next visit as the selected peg', () => {
    const states = toScheduleDialSlots(slots, [visit], visit.startTime).map((slot) => slot.state);

    expect(states).toEqual(['taken', 'selected']);
  });

  it('ignores cancelled visits', () => {
    const cancelled = { ...visit, status: 'cancelled' as const };
    const states = toScheduleDialSlots(slots, [cancelled], null).map((slot) => slot.state);

    expect(states).toEqual(['taken', 'taken']);
  });
});

describe('toPreviewDialSlots', () => {
  it('makes one standing peg per slot, starting at opening time', () => {
    expect(toPreviewDialSlots('09:00', '10:30', 30)).toEqual([
      { id: '540', minuteOfDay: 540, state: 'free' },
      { id: '570', minuteOfDay: 570, state: 'free' },
      { id: '600', minuteOfDay: 600, state: 'free' },
    ]);
  });

  it('leaves out a last slot that would end after closing time', () => {
    expect(toPreviewDialSlots('09:00', '10:00', 45)).toHaveLength(1);
  });

  it('makes no pegs for times that make no sense', () => {
    expect(toPreviewDialSlots('17:00', '09:00', 30)).toEqual([]);
    expect(toPreviewDialSlots('', '17:00', 30)).toEqual([]);
  });
});
