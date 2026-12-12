import { describe, expect, it } from 'vitest';
import type { Slot } from '../api/types';
import { toDialSlots } from './dial';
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
