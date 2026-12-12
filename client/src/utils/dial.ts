import type { Appointment, Slot } from '../api/types';
import type { DialSlot } from '../three/dialMath';
import { minuteOfBusinessDay } from './format';
import { countSlots, toMinutes } from './schedule';

/** Turns the API's slots into what the 3D dial draws: a position in the day and a state. */
export function toDialSlots(slots: Slot[], selectedStartTime: string | null): DialSlot[] {
  return slots.map((slot) => {
    let state: DialSlot['state'] = slot.available ? 'free' : 'taken';
    if (slot.startTime === selectedStartTime) state = 'selected';

    return { id: slot.startTime, minuteOfDay: minuteOfBusinessDay(slot.startTime), state };
  });
}

/**
 * The same dial for the owner, where it shows visits instead of free times:
 * a peg stands where someone is coming (or came), lies flat where nobody is,
 * and the next visit is the tall yellow one.
 *
 * The dial's three looks keep their names from the customer view: 'free' is
 * a standing peg, 'taken' a flat one and 'selected' the tall yellow one.
 */
export function toScheduleDialSlots(
  slots: Slot[],
  visits: Appointment[],
  nextVisitStart: string | null,
): DialSlot[] {
  // Times are compared as numbers, so two spellings of the same moment still match.
  const toTime = (iso: string) => new Date(iso).getTime();
  const visitTimes = new Set(
    visits.filter((visit) => visit.status !== 'cancelled').map((visit) => toTime(visit.startTime)),
  );
  const nextTime = nextVisitStart ? toTime(nextVisitStart) : null;

  return slots.map((slot) => {
    const time = toTime(slot.startTime);
    let state: DialSlot['state'] = visitTimes.has(time) ? 'free' : 'taken';
    if (time === nextTime) state = 'selected';

    return { id: slot.startTime, minuteOfDay: minuteOfBusinessDay(slot.startTime), state };
  });
}

/**
 * The dial in Settings: a standing peg for every slot the chosen hours would
 * give. Nothing is loaded for it; it is worked out from what is typed in the form.
 */
export function toPreviewDialSlots(
  openTime: string,
  closeTime: string,
  slotMinutes: number,
): DialSlot[] {
  // countSlots returns 0 for times that make no sense, so toMinutes is only used on good input.
  const count = countSlots(openTime, closeTime, slotMinutes);
  const slots: DialSlot[] = [];

  for (let index = 0; index < count; index += 1) {
    const minuteOfDay = toMinutes(openTime) + index * slotMinutes;
    slots.push({ id: String(minuteOfDay), minuteOfDay, state: 'free' });
  }

  return slots;
}
