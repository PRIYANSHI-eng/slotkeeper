import type { Appointment, AppointmentStatus } from '../api/types';
import { toBusinessDate } from './format';

/** List helpers for the owner dashboard. Pure functions: data in, data out. */

export interface AppointmentFilter {
  status: AppointmentStatus | 'all';
  /** Matches the customer's name, phone number or booking code. */
  searchText: string;
}

export function filterAppointments(
  appointments: Appointment[],
  filter: AppointmentFilter,
): Appointment[] {
  const query = filter.searchText.trim().toLowerCase();

  return appointments.filter((appointment) => {
    if (filter.status !== 'all' && appointment.status !== filter.status) return false;
    if (!query) return true;

    return (
      appointment.customerName.toLowerCase().includes(query) ||
      appointment.customerPhone.includes(query) ||
      appointment.bookingCode.toLowerCase().includes(query)
    );
  });
}

export interface DayGroup {
  /** "YYYY-MM-DD" in business time. */
  date: string;
  appointments: Appointment[];
}

/**
 * Splits a list into one group per day.
 * The list must already be sorted by start time (the API sends it that way),
 * so an appointment either belongs to the last group or starts a new one.
 */
export function groupByDay(appointments: Appointment[]): DayGroup[] {
  const groups: DayGroup[] = [];

  for (const appointment of appointments) {
    const date = toBusinessDate(appointment.startTime);
    const lastGroup = groups[groups.length - 1];

    if (lastGroup && lastGroup.date === date) lastGroup.appointments.push(appointment);
    else groups.push({ date, appointments: [appointment] });
  }

  return groups;
}

/**
 * The next visit the owner should expect: the earliest appointment that is
 * still "booked" and has not started yet. Null when there is none.
 * The list must be sorted by start time, as the API sends it.
 */
export function findNextVisit(appointments: Appointment[], now: Date): Appointment | null {
  return (
    appointments.find(
      (appointment) => appointment.status === 'booked' && new Date(appointment.startTime) > now,
    ) ?? null
  );
}

/** How many appointments there are in total and with each status. Shown on the filter tabs. */
export function countByStatus(
  appointments: Appointment[],
): Record<AppointmentStatus | 'all', number> {
  const counts = { all: appointments.length, booked: 0, completed: 0, cancelled: 0 };
  for (const appointment of appointments) counts[appointment.status] += 1;

  return counts;
}
