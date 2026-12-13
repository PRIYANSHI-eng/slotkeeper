import type { HydratedDocument } from 'mongoose';
import type { AppointmentDoc } from '../models/Appointment';

/**
 * Chooses exactly which fields leave the API.
 * Internal fields such as __v and updatedAt are never sent.
 */
export function toAppointmentResponse(appointment: HydratedDocument<AppointmentDoc>) {
  return {
    id: appointment._id.toString(),
    startTime: appointment.startTime.toISOString(),
    endTime: appointment.endTime.toISOString(),
    customerName: appointment.customerName,
    customerPhone: appointment.customerPhone,
    note: appointment.note ?? '',
    status: appointment.status,
    bookingCode: appointment.bookingCode,
    createdAt: appointment.createdAt.toISOString(),
  };
}
