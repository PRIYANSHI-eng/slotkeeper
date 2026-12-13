import mongoose from 'mongoose';
import { Admin } from '../models/Admin';
import { Appointment } from '../models/Appointment';
import { Settings } from '../models/Settings';

/**
 * Connects to MongoDB and waits until every index exists.
 *
 * Waiting for the indexes matters: the unique index on appointments is what
 * prevents double booking, so we must not accept requests before it is built.
 */
export async function connectDb(uri: string): Promise<void> {
  await mongoose.connect(uri);
  await Promise.all([Appointment.init(), Admin.init(), Settings.init()]);
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}
