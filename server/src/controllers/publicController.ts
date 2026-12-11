import type { Request, Response } from 'express';
import { BOOKING_WINDOW_DAYS, BUSINESS_TIME_ZONE } from '../constants';
import {
  bookingLookupSchema,
  createAppointmentSchema,
  slotsQuerySchema,
} from '../schemas/appointment';
import {
  bookAppointment,
  cancelBooking,
  findBooking,
  getSlotsForDate,
} from '../services/appointmentService';
import { getSettings } from '../services/settingsService';
import { getBookableDates } from '../services/slots';
import { toAppointmentResponse } from '../utils/serialize';

/**
 * Controllers are thin: read and validate the request, call a service,
 * send the response. The rules live in the services.
 *
 * Express 5 passes errors thrown in async handlers to the error handler,
 * so no try/catch is needed here.
 */

/** GET /api/business - what the booking page needs to draw itself. */
export async function getBusiness(_req: Request, res: Response) {
  const settings = await getSettings();

  res.json({
    businessName: settings.businessName,
    slotMinutes: settings.slotMinutes,
    timeZone: BUSINESS_TIME_ZONE,
    bookingWindowDays: BOOKING_WINDOW_DAYS,
    bookableDates: getBookableDates(settings, new Date()),
  });
}

/** GET /api/slots?date=YYYY-MM-DD */
export async function getSlots(req: Request, res: Response) {
  const { date } = slotsQuerySchema.parse(req.query);
  const day = await getSlotsForDate(date);

  // Only times and availability are public - never who booked a slot.
  res.json({
    ...day,
    slots: day.slots.map((slot) => ({
      startTime: slot.startTime.toISOString(),
      endTime: slot.endTime.toISOString(),
      available: slot.available,
    })),
  });
}

/** POST /api/appointments */
export async function createAppointment(req: Request, res: Response) {
  const input = createAppointmentSchema.parse(req.body);
  const appointment = await bookAppointment(input);

  res.status(201).json({ appointment: toAppointmentResponse(appointment) });
}

/** POST /api/appointments/lookup */
export async function lookupAppointment(req: Request, res: Response) {
  const lookup = bookingLookupSchema.parse(req.body);
  const appointment = await findBooking(lookup);

  res.json({ appointment: toAppointmentResponse(appointment) });
}

/** POST /api/appointments/cancel */
export async function cancelAppointment(req: Request, res: Response) {
  const lookup = bookingLookupSchema.parse(req.body);
  const appointment = await cancelBooking(lookup);

  res.json({ appointment: toAppointmentResponse(appointment) });
}
