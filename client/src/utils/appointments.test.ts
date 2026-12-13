import { describe, expect, it } from 'vitest';
import type { Appointment } from '../api/types';
import { countByStatus, filterAppointments, findNextVisit, groupByDay } from './appointments';

/** Builds an appointment with sensible defaults, so each test only states what matters. */
function makeAppointment(changes: Partial<Appointment>): Appointment {
  return {
    id: 'id-1',
    startTime: '2026-12-14T04:00:00.000Z',
    endTime: '2026-12-14T04:30:00.000Z',
    customerName: 'Asha Verma',
    customerPhone: '9876543210',
    note: '',
    status: 'booked',
    bookingCode: 'K7M2QXTB',
    createdAt: '2026-12-10T10:00:00.000Z',
    ...changes,
  };
}

const asha = makeAppointment({ id: 'a' });
const rohan = makeAppointment({
  id: 'b',
  customerName: 'Rohan Gupta',
  customerPhone: '9123456780',
  bookingCode: 'ZZ99YY88',
  status: 'cancelled',
});

describe('filterAppointments', () => {
  it('returns everything when no filter is set', () => {
    expect(filterAppointments([asha, rohan], { status: 'all', searchText: '  ' })).toEqual([
      asha,
      rohan,
    ]);
  });

  it('filters by status', () => {
    expect(filterAppointments([asha, rohan], { status: 'cancelled', searchText: '' })).toEqual([
      rohan,
    ]);
  });

  it('searches the name without caring about upper or lower case', () => {
    expect(filterAppointments([asha, rohan], { status: 'all', searchText: 'ROHAN' })).toEqual([
      rohan,
    ]);
  });

  it('searches the phone number and the booking code', () => {
    expect(filterAppointments([asha, rohan], { status: 'all', searchText: '98765' })).toEqual([
      asha,
    ]);
    expect(filterAppointments([asha, rohan], { status: 'all', searchText: 'zz99' })).toEqual([
      rohan,
    ]);
  });

  it('applies the status and the search together', () => {
    expect(filterAppointments([asha, rohan], { status: 'booked', searchText: 'rohan' })).toEqual(
      [],
    );
  });
});

describe('groupByDay', () => {
  it('returns no groups for an empty list', () => {
    expect(groupByDay([])).toEqual([]);
  });

  it('puts appointments on the same India date into one group', () => {
    const morning = makeAppointment({ id: '1', startTime: '2026-12-14T04:00:00.000Z' });
    const afternoon = makeAppointment({ id: '2', startTime: '2026-12-14T09:00:00.000Z' });
    const nextDay = makeAppointment({ id: '3', startTime: '2026-12-15T04:00:00.000Z' });

    expect(groupByDay([morning, afternoon, nextDay])).toEqual([
      { date: '2026-12-14', appointments: [morning, afternoon] },
      { date: '2026-12-15', appointments: [nextDay] },
    ]);
  });

  it('uses the India date, not the UTC date', () => {
    // 20:30 UTC on the 13th is already 02:00 on the 14th in India.
    const lateUtc = makeAppointment({ startTime: '2026-12-13T20:30:00.000Z' });

    expect(groupByDay([lateUtc])[0].date).toBe('2026-12-14');
  });
});

describe('findNextVisit', () => {
  const nine = makeAppointment({ id: 'nine', startTime: '2026-12-14T03:30:00.000Z' });
  const ten = makeAppointment({ id: 'ten', startTime: '2026-12-14T04:30:00.000Z' });
  const eleven = makeAppointment({ id: 'eleven', startTime: '2026-12-14T05:30:00.000Z' });

  it('is the first booked appointment that has not started yet', () => {
    const now = new Date('2026-12-14T04:00:00.000Z'); // 09:30 in India

    expect(findNextVisit([nine, ten, eleven], now)?.id).toBe('ten');
  });

  it('skips cancelled and completed appointments', () => {
    const now = new Date('2026-12-14T03:00:00.000Z');
    const list = [
      { ...nine, status: 'cancelled' as const },
      { ...ten, status: 'completed' as const },
      eleven,
    ];

    expect(findNextVisit(list, now)?.id).toBe('eleven');
  });

  it('is null when every appointment has already started', () => {
    const now = new Date('2026-12-14T06:00:00.000Z');

    expect(findNextVisit([nine, ten, eleven], now)).toBeNull();
  });
});

describe('countByStatus', () => {
  it('counts the whole list and each status', () => {
    const done = makeAppointment({ id: 'c', status: 'completed' });

    expect(countByStatus([asha, rohan, done, asha])).toEqual({
      all: 4,
      booked: 2,
      completed: 1,
      cancelled: 1,
    });
  });

  it('gives zeros for an empty list', () => {
    expect(countByStatus([])).toEqual({ all: 0, booked: 0, completed: 0, cancelled: 0 });
  });
});
