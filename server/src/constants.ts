/**
 * Values that are fixed for the whole app.
 * Keeping them in one file means there are no "magic numbers" in the code.
 */

/** The business works in India Standard Time, which is always UTC + 5:30. */
export const BUSINESS_TIME_ZONE = 'Asia/Kolkata';
export const BUSINESS_UTC_OFFSET_MINUTES = 330;

/** Customers can book today and the following days, up to this many days in total. */
export const BOOKING_WINDOW_DAYS = 14;

/** Slot lengths the owner can choose from (in minutes). */
export const ALLOWED_SLOT_MINUTES = [15, 20, 30, 45, 60] as const;

export const APPOINTMENT_STATUSES = ['booked', 'completed', 'cancelled'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

/**
 * Statuses that still "hold" a time slot.
 * A cancelled appointment frees its slot, so it is not in this list.
 */
export const ACTIVE_STATUSES: AppointmentStatus[] = ['booked', 'completed'];

/** How long an owner login stays valid. */
export const JWT_EXPIRES_IN = '8h';

/** Most appointments returned by one admin list request. */
export const ADMIN_LIST_LIMIT = 200;
