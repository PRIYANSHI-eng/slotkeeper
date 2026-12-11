import { request } from './http';
import type { Appointment, BookingLookup, Business, DaySlots, NewBooking } from './types';

/** Calls a customer can make without logging in. */

export function fetchBusiness() {
  return request<Business>('/business');
}

export function fetchSlots(date: string) {
  return request<DaySlots>(`/slots?date=${encodeURIComponent(date)}`);
}

export async function createBooking(booking: NewBooking) {
  const data = await request<{ appointment: Appointment }>('/appointments', {
    method: 'POST',
    body: booking,
  });
  return data.appointment;
}

export async function lookupBooking(lookup: BookingLookup) {
  const data = await request<{ appointment: Appointment }>('/appointments/lookup', {
    method: 'POST',
    body: lookup,
  });
  return data.appointment;
}

export async function cancelBooking(lookup: BookingLookup) {
  const data = await request<{ appointment: Appointment }>('/appointments/cancel', {
    method: 'POST',
    body: lookup,
  });
  return data.appointment;
}
