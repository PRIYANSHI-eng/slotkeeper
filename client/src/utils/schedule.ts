/** Small helpers for the opening-hours form. */

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function toMinutes(time: string): number {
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
