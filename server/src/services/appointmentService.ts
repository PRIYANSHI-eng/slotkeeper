import type { HydratedDocument } from 'mongoose';
import { ACTIVE_STATUSES, ADMIN_LIST_LIMIT, type AppointmentStatus } from '../constants';
import { Appointment, type AppointmentDoc } from '../models/Appointment';
import type {
  AdminListQuery,
  BookingLookupInput,
  CreateAppointmentInput,
} from '../schemas/appointment';
import { AppError } from '../utils/AppError';
import { generateBookingCode } from '../utils/bookingCode';
import { isDuplicateKeyError } from '../utils/mongoErrors';
import { getSettings } from './settingsService';
import {
  generateDaySlots,
  getClosedReason,
  isWithinBookingWindow,
  type ClosedReason,
  type Slot,
  type TimeRange,
} from './slots';
import { businessTimeToUtc, toBusinessDate } from './time';

const MINUTES_PER_DAY = 24 * 60;
const MAX_CODE_ATTEMPTS = 3;

type AppointmentDocument = HydratedDocument<AppointmentDoc>;

export interface DaySlots {
  date: string;
  slotMinutes: number;
  closedReason: ClosedReason | null;
  slots: Slot[];
}

/**
 * Every function takes "now" as an optional argument.
 * In the app it is the real current time; tests can pass a fixed time.
 */

/** All slots for one date, each marked available or not. */
export async function getSlotsForDate(date: string, now = new Date()): Promise<DaySlots> {
  if (!isWithinBookingWindow(date, now)) {
    throw AppError.badRequest(
      'OUTSIDE_BOOKING_WINDOW',
      'Bookings are only open for today and the next two weeks.',
    );
  }

  const settings = await getSettings();

  // Active appointments that touch this business day (midnight to midnight IST).
  const dayStart = businessTimeToUtc(date, 0);
  const dayEnd = businessTimeToUtc(date, MINUTES_PER_DAY);
  const booked = await Appointment.find({
    status: { $in: ACTIVE_STATUSES },
    startTime: { $lt: dayEnd },
    endTime: { $gt: dayStart },
  })
    .select('startTime endTime -_id')
    .lean<TimeRange[]>();

  return {
    date,
    slotMinutes: settings.slotMinutes,
    closedReason: getClosedReason(date, settings),
    slots: generateDaySlots({ date, rules: settings, booked, now }),
  };
}

/**
 * Books a slot.
 *
 * Step 1 checks the request against the list of real slots. This one check
 * covers opening hours, holidays, the booking window and times that are not
 * on the slot grid.
 *
 * Step 2 inserts the appointment. If another request booked the same slot a
 * moment earlier, the unique index rejects this insert and we answer 409.
 * Step 1 alone could not guarantee this: two requests can both pass the
 * check before either of them has saved.
 */
export async function bookAppointment(
  input: CreateAppointmentInput,
  now = new Date(),
): Promise<AppointmentDocument> {
  const date = toBusinessDate(input.startTime);
  const { slots } = await getSlotsForDate(date, now);

  const slot = slots.find((entry) => entry.startTime.getTime() === input.startTime.getTime());

  if (!slot) {
    throw AppError.badRequest('INVALID_SLOT', 'That time is not a bookable slot.');
  }
  if (slot.startTime <= now) {
    throw AppError.badRequest('SLOT_IN_PAST', 'That slot has already started.');
  }
  if (!slot.available) {
    throw AppError.conflict('SLOT_TAKEN', 'Sorry, that slot was just taken. Please pick another.');
  }

  // The booking code is random, so a clash is extremely unlikely.
  // If it ever happens we simply try again with a new code.
  for (let attempt = 1; attempt <= MAX_CODE_ATTEMPTS; attempt += 1) {
    try {
      return await Appointment.create({
        startTime: slot.startTime,
        endTime: slot.endTime,
        customerName: input.customerName,
        customerPhone: input.customerPhone,
        note: input.note || undefined,
        bookingCode: generateBookingCode(),
      });
    } catch (error) {
      if (isDuplicateKeyError(error, 'startTime')) {
        throw AppError.conflict(
          'SLOT_TAKEN',
          'Sorry, that slot was just taken. Please pick another.',
        );
      }
      const isCodeClash = isDuplicateKeyError(error, 'bookingCode');
      if (!isCodeClash || attempt === MAX_CODE_ATTEMPTS) throw error;
    }
  }

  // The loop always returns or throws; this line only satisfies TypeScript.
  throw new Error('Could not create a booking code.');
}

/** Finds a booking by its code and the phone number used to book it. */
export async function findBooking(lookup: BookingLookupInput): Promise<AppointmentDocument> {
  const appointment = await Appointment.findOne({
    bookingCode: lookup.bookingCode,
    customerPhone: lookup.customerPhone,
  });

  // One message for "wrong code" and "wrong phone", so nobody can guess codes.
  if (!appointment) {
    throw AppError.notFound('No booking matches that code and phone number.');
  }
  return appointment;
}

/** A customer cancels their own booking. */
export async function cancelBooking(
  lookup: BookingLookupInput,
  now = new Date(),
): Promise<AppointmentDocument> {
  const appointment = await findBooking(lookup);

  if (appointment.status !== 'booked') {
    throw AppError.conflict('NOT_CANCELLABLE', `This booking is already ${appointment.status}.`);
  }
  if (appointment.startTime <= now) {
    throw AppError.conflict('ALREADY_STARTED', 'This appointment has already started.');
  }

  appointment.status = 'cancelled';
  return appointment.save();
}

/**
 * Appointments for the owner.
 * With a date: that business day. Without: everything from today onwards.
 */
export async function listAppointments(
  query: AdminListQuery,
  now = new Date(),
): Promise<AppointmentDocument[]> {
  const date = query.date ?? toBusinessDate(now);
  const dayStart = businessTimeToUtc(date, 0);

  const startTime = query.date
    ? { $gte: dayStart, $lt: businessTimeToUtc(date, MINUTES_PER_DAY) }
    : { $gte: dayStart };

  return Appointment.find({ startTime, ...(query.status && { status: query.status }) })
    .sort({ startTime: 1 })
    .limit(ADMIN_LIST_LIMIT);
}

/**
 * The owner marks a booking completed or cancelled.
 *
 * Rules:
 *   - only a "booked" appointment can change; completed and cancelled are final
 *   - an appointment cannot be completed before it has started
 */
export async function updateAppointmentStatus(
  id: string,
  status: Extract<AppointmentStatus, 'completed' | 'cancelled'>,
  now = new Date(),
): Promise<AppointmentDocument> {
  const appointment = await Appointment.findById(id);

  if (!appointment) {
    throw AppError.notFound('Appointment not found.');
  }
  if (appointment.status !== 'booked') {
    throw AppError.conflict(
      'INVALID_STATUS_CHANGE',
      `This appointment is already ${appointment.status} and cannot be changed.`,
    );
  }
  if (status === 'completed' && appointment.startTime > now) {
    throw AppError.conflict(
      'NOT_STARTED_YET',
      'This appointment has not started yet, so it cannot be marked completed.',
    );
  }

  appointment.status = status;
  return appointment.save();
}
