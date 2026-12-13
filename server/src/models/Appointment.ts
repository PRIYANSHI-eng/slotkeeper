import { Schema, model } from 'mongoose';
import { ACTIVE_STATUSES, APPOINTMENT_STATUSES, type AppointmentStatus } from '../constants';

export interface AppointmentDoc {
  /** Start and end are stored in UTC. */
  startTime: Date;
  endTime: Date;
  customerName: string;
  customerPhone: string;
  note?: string;
  status: AppointmentStatus;
  /** Short code the customer uses to find or cancel the booking. */
  bookingCode: string;
  createdAt: Date;
  updatedAt: Date;
}

const appointmentSchema = new Schema<AppointmentDoc>(
  {
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true },
    note: { type: String, trim: true },
    status: { type: String, enum: APPOINTMENT_STATUSES, default: 'booked', required: true },
    bookingCode: { type: String, required: true, unique: true },
  },
  { timestamps: true },
);

/**
 * The rule that prevents double booking.
 *
 * "unique" means MongoDB refuses a second document with the same startTime.
 * "partialFilterExpression" limits the rule to active appointments, so a
 * cancelled appointment does not block its slot from being booked again.
 *
 * Because the database enforces this, it still works when two requests
 * arrive at exactly the same moment.
 */
appointmentSchema.index(
  { startTime: 1 },
  {
    name: 'unique_active_start_time',
    unique: true,
    partialFilterExpression: { status: { $in: ACTIVE_STATUSES } },
  },
);

export const Appointment = model<AppointmentDoc>('Appointment', appointmentSchema);
