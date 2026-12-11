import { z } from 'zod';
import { APPOINTMENT_STATUSES } from '../constants';
import { dateStringSchema, phoneSchema } from './common';

/**
 * Zod schemas describe what a valid request looks like.
 * schema.parse(data) returns clean, typed data or throws a ZodError,
 * which the error handler turns into a 400 response.
 */

export const slotsQuerySchema = z.object({
  date: dateStringSchema,
});

export const createAppointmentSchema = z.object({
  // An exact moment in UTC, for example "2026-12-14T04:00:00.000Z".
  startTime: z.iso
    .datetime({ error: 'Start time must be an ISO date-time in UTC.' })
    .transform((value) => new Date(value)),
  customerName: z
    .string({ error: 'Name is required.' })
    .trim()
    .min(2, 'Name must have at least 2 characters.')
    .max(60, 'Name must have at most 60 characters.'),
  customerPhone: phoneSchema,
  note: z.string().trim().max(200, 'Note must have at most 200 characters.').optional(),
});

/** Used to look up or cancel a booking: the code plus the phone it was booked with. */
export const bookingLookupSchema = z.object({
  bookingCode: z
    .string({ error: 'Booking code is required.' })
    .trim()
    .toUpperCase()
    .length(8, 'A booking code has 8 characters.'),
  customerPhone: phoneSchema,
});

export const adminListQuerySchema = z.object({
  date: dateStringSchema.optional(),
  status: z.enum(APPOINTMENT_STATUSES).optional(),
});

/** The owner can only move a booking to one of these two end states. */
export const updateStatusSchema = z.object({
  status: z.enum(['completed', 'cancelled'], {
    error: 'Status must be "completed" or "cancelled".',
  }),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type BookingLookupInput = z.infer<typeof bookingLookupSchema>;
export type AdminListQuery = z.infer<typeof adminListQuerySchema>;
