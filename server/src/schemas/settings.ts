import { z } from 'zod';
import { ALLOWED_SLOT_MINUTES } from '../constants';
import { isValidTimeString, timeToMinutes } from '../services/time';
import { dateStringSchema } from './common';

const timeSchema = z.string().refine(isValidTimeString, 'Use a 24-hour time such as 09:00.');

const dayHoursSchema = z.object({
  day: z.number().int().min(0).max(6),
  isOpen: z.boolean(),
  openTime: timeSchema,
  closeTime: timeSchema,
});

/**
 * The whole settings form is sent and checked together.
 * superRefine handles the rules that involve more than one field.
 */
export const settingsSchema = z
  .object({
    businessName: z
      .string({ error: 'Business name is required.' })
      .trim()
      .min(2, 'Business name must have at least 2 characters.')
      .max(60, 'Business name must have at most 60 characters.'),
    slotMinutes: z
      .number({ error: 'Slot length is required.' })
      .refine(
        (value) => (ALLOWED_SLOT_MINUTES as readonly number[]).includes(value),
        `Slot length must be one of: ${ALLOWED_SLOT_MINUTES.join(', ')} minutes.`,
      ),
    weeklyHours: z.array(dayHoursSchema).length(7, 'Send opening hours for all 7 days.'),
    holidays: z
      .array(dateStringSchema)
      .max(100, 'At most 100 holidays can be saved.')
      // Remove repeated dates and keep them in calendar order.
      .transform((dates) => [...new Set(dates)].sort()),
  })
  .superRefine((settings, context) => {
    // Rule 1: each weekday (0-6) appears exactly once.
    const days = new Set(settings.weeklyHours.map((entry) => entry.day));
    if (days.size !== 7) {
      context.addIssue({
        code: 'custom',
        path: ['weeklyHours'],
        message: 'Each day of the week must appear exactly once.',
      });
    }

    // Rule 2: on an open day, at least one slot must fit between opening and closing.
    settings.weeklyHours.forEach((entry, index) => {
      if (!entry.isOpen) return;
      if (!isValidTimeString(entry.openTime) || !isValidTimeString(entry.closeTime)) return;

      const openMinutes = timeToMinutes(entry.openTime);
      const closeMinutes = timeToMinutes(entry.closeTime);

      if (closeMinutes <= openMinutes) {
        context.addIssue({
          code: 'custom',
          path: ['weeklyHours', index, 'closeTime'],
          message: 'Closing time must be after opening time.',
        });
      } else if (closeMinutes - openMinutes < settings.slotMinutes) {
        context.addIssue({
          code: 'custom',
          path: ['weeklyHours', index, 'closeTime'],
          message: 'Opening hours are shorter than one slot.',
        });
      }
    });
  })
  // Store the days in order, Sunday first.
  .transform((settings) => ({
    ...settings,
    weeklyHours: [...settings.weeklyHours].sort((a, b) => a.day - b.day),
  }));
