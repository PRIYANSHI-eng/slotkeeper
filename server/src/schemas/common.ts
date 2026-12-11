import { z } from 'zod';
import { isValidDateString } from '../services/time';

/** Reusable pieces for the request schemas. */

export const dateStringSchema = z
  .string({ error: 'A date is required.' })
  .refine(isValidDateString, 'Use a real date in YYYY-MM-DD format.');

/** Indian mobile number: 10 digits, starting with 6, 7, 8 or 9. */
export const phoneSchema = z
  .string({ error: 'Phone number is required.' })
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number.');

/** A MongoDB id is 24 hexadecimal characters. */
export const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'This is not a valid id.');
