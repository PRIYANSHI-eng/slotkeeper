/** Shapes of the data the API sends and receives. They mirror the server. */

export type AppointmentStatus = 'booked' | 'completed' | 'cancelled';

export interface Appointment {
  id: string;
  /** ISO date-time in UTC, e.g. "2026-12-14T04:00:00.000Z". */
  startTime: string;
  endTime: string;
  customerName: string;
  customerPhone: string;
  note: string;
  status: AppointmentStatus;
  bookingCode: string;
  createdAt: string;
}

export interface BookableDate {
  /** "YYYY-MM-DD" in business time. */
  date: string;
  weekday: number;
  isOpen: boolean;
}

export interface Business {
  businessName: string;
  slotMinutes: number;
  timeZone: string;
  bookingWindowDays: number;
  bookableDates: BookableDate[];
}

export interface Slot {
  startTime: string;
  endTime: string;
  available: boolean;
}

export interface DaySlots {
  date: string;
  slotMinutes: number;
  closedReason: 'holiday' | 'closed_day' | null;
  slots: Slot[];
}

export interface DayHours {
  day: number;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
}

export interface Settings {
  businessName: string;
  slotMinutes: number;
  weeklyHours: DayHours[];
  holidays: string[];
}

export interface NewBooking {
  startTime: string;
  customerName: string;
  customerPhone: string;
  note?: string;
}

export interface BookingLookup {
  bookingCode: string;
  customerPhone: string;
}
