import { describe, expect, it } from 'vitest';
import {
  angleToPosition,
  blendFactor,
  pegRadius,
  pickFace,
  shortestTurn,
  timeToAngle,
} from './dialMath';

const QUARTER_TURN = Math.PI / 2;

describe('pickFace', () => {
  it('uses a normal clock face for a working day of 12 hours or less', () => {
    expect(pickFace(10 * 60, 18 * 60)).toBe(12);
    expect(pickFace(8 * 60, 20 * 60)).toBe(12);
  });

  it('uses a 24-hour face for a longer day', () => {
    expect(pickFace(7 * 60, 22 * 60)).toBe(24);
  });
});

describe('timeToAngle', () => {
  it('puts 3:00 a quarter turn round a 12-hour face, morning or afternoon', () => {
    expect(timeToAngle(3 * 60, 12)).toBeCloseTo(QUARTER_TURN);
    expect(timeToAngle(15 * 60, 12)).toBeCloseTo(QUARTER_TURN);
  });

  it('puts 12:00 at the top of a 12-hour face', () => {
    expect(timeToAngle(12 * 60, 12)).toBeCloseTo(0);
  });

  it('puts 6:00 a quarter turn round a 24-hour face', () => {
    expect(timeToAngle(6 * 60, 24)).toBeCloseTo(QUARTER_TURN);
  });
});

describe('angleToPosition', () => {
  it('puts the top of the dial away from the viewer', () => {
    const top = angleToPosition(0, 2);
    expect(top.x).toBeCloseTo(0);
    expect(top.z).toBeCloseTo(-2);
  });

  it('puts 3 o clock on the right', () => {
    const right = angleToPosition(QUARTER_TURN, 2);
    expect(right.x).toBeCloseTo(2);
    expect(right.z).toBeCloseTo(0);
  });
});

describe('pegRadius', () => {
  it('makes pegs thinner when slots are shorter', () => {
    expect(pegRadius(10, 12, 2.7)).toBeLessThan(pegRadius(20, 12, 2.7));
  });

  it('never makes a peg wider than the limit', () => {
    expect(pegRadius(120, 12, 2.7)).toBe(0.2);
  });

  it('keeps neighbouring pegs apart', () => {
    const gap = (15 / (12 * 60)) * Math.PI * 2 * 2.7;
    expect(pegRadius(15, 12, 2.7) * 2).toBeLessThan(gap);
  });
});

describe('blendFactor', () => {
  it('covers part of the distance in one frame', () => {
    const blend = blendFactor(12, 0.016);
    expect(blend).toBeGreaterThan(0);
    expect(blend).toBeLessThan(1);
  });

  it('covers more of the distance in a longer frame', () => {
    expect(blendFactor(12, 0.033)).toBeGreaterThan(blendFactor(12, 0.016));
  });

  it('arrives after enough time', () => {
    expect(blendFactor(12, 5)).toBeCloseTo(1);
  });
});

describe('shortestTurn', () => {
  it('goes the short way round', () => {
    // From 11 o'clock to 1 o'clock is two hours forward, not ten hours back.
    const elevenOClock = (11 / 12) * Math.PI * 2;
    const oneOClock = (1 / 12) * Math.PI * 2;
    expect(shortestTurn(elevenOClock, oneOClock)).toBeCloseTo((2 / 12) * Math.PI * 2);
    expect(shortestTurn(oneOClock, elevenOClock)).toBeCloseTo((-2 / 12) * Math.PI * 2);
  });

  it('is zero for the same angle', () => {
    expect(shortestTurn(1, 1)).toBe(0);
  });
});
