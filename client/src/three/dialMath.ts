/**
 * The maths behind the 3D day dial.
 * Nothing in this file uses three.js, so every function can be unit tested.
 *
 * The dial is a clock face lying flat. Angles are measured clockwise from the
 * top (12 o'clock), in radians: a full turn is 2 * PI.
 */

const FULL_TURN = Math.PI * 2;

/** How many hours one turn of the dial shows: a normal clock (12) or a whole day (24). */
export type DialFace = 12 | 24;

export type DialSlotState = 'free' | 'taken' | 'selected';

/** One bookable time, as the dial needs it. */
export interface DialSlot {
  /** The slot's start time as sent by the API. Used to report clicks. */
  id: string;
  /** Minutes after midnight in business time, e.g. 10:30 -> 630. */
  minuteOfDay: number;
  state: DialSlotState;
}

/**
 * A working day of 12 hours or less fits on a normal clock face. A longer day
 * would put two times on the same spot, so it gets a 24-hour face instead.
 */
export function pickFace(firstMinute: number, lastMinute: number): DialFace {
  return lastMinute - firstMinute <= 12 * 60 ? 12 : 24;
}

/** Where a time sits on the face. 3:00 on a 12-hour face is a quarter turn. */
export function timeToAngle(minuteOfDay: number, face: DialFace): number {
  const minutesPerTurn = face * 60;
  return ((minuteOfDay % minutesPerTurn) / minutesPerTurn) * FULL_TURN;
}

/**
 * Turns an angle and a distance from the centre into a position on the dial.
 * x grows to the right, z grows towards the viewer, so 12 o'clock is at -z.
 */
export function angleToPosition(angle: number, radius: number): { x: number; z: number } {
  return { x: Math.sin(angle) * radius, z: -Math.cos(angle) * radius };
}

/**
 * The radius of one peg. Pegs must not touch, so a shorter slot length
 * (more pegs on the ring) means thinner pegs.
 */
export function pegRadius(slotMinutes: number, face: DialFace, ringRadius: number): number {
  const gapBetweenPegs = (slotMinutes / (face * 60)) * FULL_TURN * ringRadius;
  return Math.min(0.2, gapBetweenPegs * 0.34);
}

/**
 * How much of the remaining distance a moving value should cover in this
 * frame: 0 = stay, 1 = arrive. Used as `value += (target - value) * blend`.
 * The movement starts fast and settles gently, and because the frame's length
 * is part of the sum it takes the same real time on a fast screen and a slow one.
 */
export function blendFactor(speed: number, seconds: number): number {
  return 1 - Math.exp(-speed * seconds);
}

/** The signed turn from one angle to another, going the short way round. */
export function shortestTurn(from: number, to: number): number {
  const difference = (to - from) % FULL_TURN;
  if (difference > Math.PI) return difference - FULL_TURN;
  if (difference < -Math.PI) return difference + FULL_TURN;
  return difference;
}
