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
