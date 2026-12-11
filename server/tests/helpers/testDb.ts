import mongoose from 'mongoose';
import { connectDb, disconnectDb } from '../../src/config/db';
import { env } from '../../src/config/env';
import { Settings } from '../../src/models/Settings';
import { addDays, businessTimeToUtc, timeToMinutes, toBusinessDate } from '../../src/services/time';

/**
 * Test database helpers.
 *
 * The API tests run against a real MongoDB, in a separate database that is
 * emptied before every test. Using a real MongoDB (not a fake) matters because
 * the double-booking protection is a database index - a fake would not test it.
 */

export async function startTestDb(): Promise<void> {
  await connectDb(env.MONGODB_URI);

  // Safety net: these helpers delete data, so refuse to run on anything
  // that is not clearly a test database.
  const databaseName = mongoose.connection.name;
  if (!databaseName.endsWith('_test')) {
    await disconnectDb();
    throw new Error(`Refusing to run tests on "${databaseName}": the name must end with "_test".`);
  }
}

export async function stopTestDb(): Promise<void> {
  await disconnectDb();
}

/** Empties every collection and stores simple, predictable settings. */
export async function resetTestDb(): Promise<void> {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));

  // Open every day 09:00-17:00 so the tests pass on any day of the week.
  await Settings.create({
    key: 'main',
    businessName: 'Test Clinic',
    slotMinutes: 30,
    weeklyHours: [0, 1, 2, 3, 4, 5, 6].map((day) => ({
      day,
      isOpen: true,
      openTime: '09:00',
      closeTime: '17:00',
    })),
    holidays: [],
  });
}

/** Tomorrow's date in business time - always inside the booking window. */
export function tomorrow(): string {
  return addDays(toBusinessDate(new Date()), 1);
}

/** The UTC start time (ISO text) of a slot, e.g. slotAt(tomorrow(), '10:00'). */
export function slotAt(date: string, time: string): string {
  return businessTimeToUtc(date, timeToMinutes(time)).toISOString();
}
