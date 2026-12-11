import { z } from 'zod';
import { connectDb, disconnectDb } from '../config/db';
import { env } from '../config/env';
import { Admin } from '../models/Admin';
import { Appointment } from '../models/Appointment';
import { bookAppointment, getSlotsForDate } from '../services/appointmentService';
import { hashPassword } from '../services/authService';
import { getSettings } from '../services/settingsService';
import { getBookableDates } from '../services/slots';

/**
 * Prepares a new database:
 *   npm run seed            -> creates the owner account and default settings
 *   npm run seed -- --demo  -> also adds a few sample appointments
 *
 * It is safe to run more than once: the owner account is updated, not duplicated.
 */

const seedEnvSchema = z.object({
  ADMIN_EMAIL: z.email('ADMIN_EMAIL must be a valid email address').trim().toLowerCase(),
  ADMIN_PASSWORD: z.string().min(8, 'ADMIN_PASSWORD must be at least 8 characters'),
});

const SAMPLE_CUSTOMERS = [
  { customerName: 'Asha Verma', customerPhone: '9876543210', note: 'First visit' },
  { customerName: 'Rohan Mehta', customerPhone: '9123456780' },
  { customerName: 'Neha Sharma', customerPhone: '9988776655', note: 'Follow-up' },
  { customerName: 'Imran Khan', customerPhone: '9090909090' },
];

async function seedAdmin() {
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = seedEnvSchema.parse(process.env);

  await Admin.findOneAndUpdate(
    { email: ADMIN_EMAIL },
    { passwordHash: await hashPassword(ADMIN_PASSWORD) },
    { upsert: true },
  );
  console.log(`Owner account ready: ${ADMIN_EMAIL}`);
}

/** Books the first free slots of the next open day, through the normal booking rules. */
async function seedSampleAppointments() {
  if ((await Appointment.countDocuments()) > 0) {
    console.log('Appointments already exist - skipping sample data.');
    return;
  }

  const now = new Date();
  const settings = await getSettings();
  const openDates = getBookableDates(settings, now).filter((entry) => entry.isOpen);

  for (const { date } of openDates) {
    const { slots } = await getSlotsForDate(date, now);
    const freeSlots = slots.filter((slot) => slot.available);
    if (freeSlots.length < SAMPLE_CUSTOMERS.length * 2) continue;

    // Use every second free slot so the day looks realistic.
    for (const [index, customer] of SAMPLE_CUSTOMERS.entries()) {
      await bookAppointment({ ...customer, startTime: freeSlots[index * 2].startTime }, now);
    }
    console.log(`Added ${SAMPLE_CUSTOMERS.length} sample appointments on ${date}.`);
    return;
  }

  console.log('No open day with enough free slots - no sample data added.');
}

async function main() {
  await connectDb(env.MONGODB_URI);

  await seedAdmin();
  const settings = await getSettings();
  console.log(`Settings ready for "${settings.businessName}".`);

  if (process.argv.includes('--demo')) {
    await seedSampleAppointments();
  }
}

main()
  .catch((error) => {
    console.error('Seed failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => disconnectDb());
