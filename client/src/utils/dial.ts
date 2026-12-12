import type { Slot } from '../api/types';
import type { DialSlot } from '../three/dialMath';
import { minuteOfBusinessDay } from './format';

/** Turns the API's slots into what the 3D dial draws: a position in the day and a state. */
export function toDialSlots(slots: Slot[], selectedStartTime: string | null): DialSlot[] {
  return slots.map((slot) => {
    let state: DialSlot['state'] = slot.available ? 'free' : 'taken';
    if (slot.startTime === selectedStartTime) state = 'selected';

    return { id: slot.startTime, minuteOfDay: minuteOfBusinessDay(slot.startTime), state };
  });
}
