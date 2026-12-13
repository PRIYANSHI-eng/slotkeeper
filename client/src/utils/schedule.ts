/** Small helpers for the opening-hours form. */

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** "09:30" -> 570 minutes after midnight. */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/**
 * How many slots fit between an opening and a closing time.
 * Returns 0 when the times are missing, the wrong way round, or too close together.
 * It mirrors the server rule: a slot must end at or before closing time.
 */
export function countSlots(openTime: string, closeTime: string, slotMinutes: number): number {
  if (!TIME_PATTERN.test(openTime) || !TIME_PATTERN.test(closeTime) || slotMinutes <= 0) return 0;

  const minutesOpen = toMinutes(closeTime) - toMinutes(openTime);
  return minutesOpen > 0 ? Math.floor(minutesOpen / slotMinutes) : 0;
}

const MINUTES_IN_DAY = 24 * 60;

/**
 * Where the open hours sit in a whole day, as two numbers between 0 and 1:
 * where they start and how long they are. 09:00 to 17:00 is { start: 0.375, length: 0.333 }.
 * The bar beside each day in Settings is drawn from this. Length is 0 for times that make no sense.
 */
export function openShare(openTime: string, closeTime: string): { start: number; length: number } {
  if (!TIME_PATTERN.test(openTime) || !TIME_PATTERN.test(closeTime)) return { start: 0, length: 0 };

  const open = toMinutes(openTime);
  const minutesOpen = toMinutes(closeTime) - open;

  return { start: open / MINUTES_IN_DAY, length: Math.max(minutesOpen, 0) / MINUTES_IN_DAY };
}
