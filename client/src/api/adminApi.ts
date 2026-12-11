import { request } from './http';
import type { Appointment, AppointmentStatus, Settings } from './types';

/** Calls for the business owner. Every call needs the login token. */

export interface SettingsResponse {
  settings: Settings;
  allowedSlotMinutes: number[];
}

export async function loginOwner(email: string, password: string) {
  const data = await request<{ token: string }>('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  return data.token;
}

export async function fetchAppointments(
  token: string,
  filters: { date?: string; status?: AppointmentStatus },
) {
  const params = new URLSearchParams();
  if (filters.date) params.set('date', filters.date);
  if (filters.status) params.set('status', filters.status);

  const query = params.size > 0 ? `?${params}` : '';
  const data = await request<{ appointments: Appointment[] }>(`/admin/appointments${query}`, {
    token,
  });
  return data.appointments;
}

export async function updateAppointmentStatus(
  token: string,
  id: string,
  status: 'completed' | 'cancelled',
) {
  const data = await request<{ appointment: Appointment }>(`/admin/appointments/${id}`, {
    method: 'PATCH',
    body: { status },
    token,
  });
  return data.appointment;
}

export function fetchSettings(token: string) {
  return request<SettingsResponse>('/admin/settings', { token });
}

export function saveSettings(token: string, settings: Settings) {
  return request<SettingsResponse>('/admin/settings', { method: 'PUT', body: settings, token });
}
