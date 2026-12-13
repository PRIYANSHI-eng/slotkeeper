import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { Admin } from '../src/models/Admin';
import { Appointment } from '../src/models/Appointment';
import { resetTestDb, slotAt, startTestDb, stopTestDb, tomorrow } from './helpers/testDb';

/** API tests for owner login and the owner-only endpoints. */

const app = createApp();

// Test-only login details, created fresh in the test database for every test.
const OWNER_EMAIL = 'owner@test.local';
const OWNER_PASSWORD = 'test-password-123';

let token: string;

/** Books a slot through the public API and returns the saved appointment. */
async function book(time: string, customerPhone = '9876543210') {
  const response = await request(app)
    .post('/api/appointments')
    .send({ startTime: slotAt(tomorrow(), time), customerName: 'Asha Verma', customerPhone });
  return response.body.appointment as { id: string; bookingCode: string };
}

/** Saves an appointment that started an hour ago, straight into the database. */
async function createStartedAppointment() {
  const appointment = await Appointment.create({
    startTime: new Date(Date.now() - 60 * 60 * 1000),
    endTime: new Date(Date.now() - 30 * 60 * 1000),
    customerName: 'Earlier Today',
    customerPhone: '9876543210',
    bookingCode: 'STARTED2',
  });
  return appointment._id.toString();
}

/** Adds the owner's token to a request. */
const asOwner = (test: request.Test) => test.set('Authorization', `Bearer ${token}`);

beforeAll(startTestDb);
afterAll(stopTestDb);

beforeEach(async () => {
  await resetTestDb();

  // A low bcrypt cost (4) keeps the tests fast; the app itself uses 10.
  await Admin.create({ email: OWNER_EMAIL, passwordHash: await bcrypt.hash(OWNER_PASSWORD, 4) });

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: OWNER_EMAIL, password: OWNER_PASSWORD });
  token = login.body.token;
});

describe('POST /api/auth/login', () => {
  it('returns a token for the right email and password', () => {
    expect(token).toEqual(expect.any(String));
  });

  it('accepts the email in any letter case', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .send({ email: OWNER_EMAIL.toUpperCase(), password: OWNER_PASSWORD });

    expect(response.status).toBe(200);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: OWNER_EMAIL, password: 'not-the-password' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.local', password: OWNER_PASSWORD });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
  });

  it('rejects a missing password with 400', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: OWNER_EMAIL });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('never stores the plain password', async () => {
    const admin = await Admin.findOne({ email: OWNER_EMAIL });

    expect(admin?.passwordHash).not.toContain(OWNER_PASSWORD);
  });
});

describe('owner routes need a valid token', () => {
  it('answers 401 without a token', async () => {
    const response = await request(app).get('/api/admin/appointments');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHORIZED');
  });

  it('answers 401 for a made-up token', async () => {
    const response = await request(app)
      .get('/api/admin/settings')
      .set('Authorization', 'Bearer not.a.real.token');

    expect(response.status).toBe(401);
  });
});

describe('GET /api/admin/appointments', () => {
  it('lists the appointments of a date, earliest first', async () => {
    await book('15:00', '9000000002');
    await book('10:00', '9000000001');

    const response = await asOwner(request(app).get('/api/admin/appointments')).query({
      date: tomorrow(),
    });

    expect(response.status).toBe(200);
    const startTimes = response.body.appointments.map(
      (appointment: { startTime: string }) => appointment.startTime,
    );
    expect(startTimes).toEqual([slotAt(tomorrow(), '10:00'), slotAt(tomorrow(), '15:00')]);
  });

  it('lists everything from today onwards when no date is given', async () => {
    await book('10:00');

    const response = await asOwner(request(app).get('/api/admin/appointments'));

    expect(response.body.appointments).toHaveLength(1);
  });

  it('filters by status', async () => {
    const first = await book('10:00', '9000000001');
    await book('11:00', '9000000002');
    await asOwner(request(app).patch(`/api/admin/appointments/${first.id}`)).send({
      status: 'cancelled',
    });

    const response = await asOwner(request(app).get('/api/admin/appointments')).query({
      date: tomorrow(),
      status: 'cancelled',
    });

    expect(response.body.appointments).toHaveLength(1);
    expect(response.body.appointments[0].id).toBe(first.id);
  });

  it('rejects an unknown status filter', async () => {
    const response = await asOwner(request(app).get('/api/admin/appointments')).query({
      status: 'maybe',
    });

    expect(response.status).toBe(400);
  });
});

describe('PATCH /api/admin/appointments/:id', () => {
  it('marks an appointment that has started as completed', async () => {
    const id = await createStartedAppointment();

    const response = await asOwner(request(app).patch(`/api/admin/appointments/${id}`)).send({
      status: 'completed',
    });

    expect(response.status).toBe(200);
    expect(response.body.appointment.status).toBe('completed');
    expect((await Appointment.findById(id))?.status).toBe('completed');
  });

  it('refuses to complete an appointment that has not started yet', async () => {
    const { id } = await book('10:00');

    const response = await asOwner(request(app).patch(`/api/admin/appointments/${id}`)).send({
      status: 'completed',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('NOT_STARTED_YET');
    expect((await Appointment.findById(id))?.status).toBe('booked');
  });

  it('does not allow a second status change', async () => {
    const id = await createStartedAppointment();
    await asOwner(request(app).patch(`/api/admin/appointments/${id}`)).send({
      status: 'completed',
    });

    const response = await asOwner(request(app).patch(`/api/admin/appointments/${id}`)).send({
      status: 'cancelled',
    });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('INVALID_STATUS_CHANGE');
  });

  it('frees the slot when the owner cancels', async () => {
    const { id } = await book('10:00');
    await asOwner(request(app).patch(`/api/admin/appointments/${id}`)).send({
      status: 'cancelled',
    });

    const rebooked = await book('10:00', '9000000009');

    expect(rebooked.id).toBeDefined();
  });

  it('rejects a status the owner may not set', async () => {
    const { id } = await book('10:00');

    const response = await asOwner(request(app).patch(`/api/admin/appointments/${id}`)).send({
      status: 'booked',
    });

    expect(response.status).toBe(400);
  });

  it('answers 400 for a malformed id and 404 for an id that does not exist', async () => {
    const malformed = await asOwner(request(app).patch('/api/admin/appointments/123')).send({
      status: 'cancelled',
    });
    const missing = await asOwner(
      request(app).patch('/api/admin/appointments/64b7f0f0f0f0f0f0f0f0f0f0'),
    ).send({ status: 'cancelled' });

    expect(malformed.status).toBe(400);
    expect(missing.status).toBe(404);
  });
});

describe('settings', () => {
  async function currentSettings() {
    const response = await asOwner(request(app).get('/api/admin/settings'));
    return response.body.settings;
  }

  it('returns the current settings', async () => {
    const settings = await currentSettings();

    expect(settings.businessName).toBe('Test Clinic');
    expect(settings.weeklyHours).toHaveLength(7);
  });

  it('saves changes, and the public slots follow the new slot length', async () => {
    const settings = await currentSettings();

    const update = await asOwner(request(app).put('/api/admin/settings')).send({
      ...settings,
      businessName: 'Verma Dental Care',
      slotMinutes: 60,
    });
    const slots = await request(app).get('/api/slots').query({ date: tomorrow() });

    expect(update.status).toBe(200);
    expect(update.body.settings.businessName).toBe('Verma Dental Care');
    // 09:00-17:00 in 60-minute steps = 8 slots (it was 16 with 30 minutes).
    expect(slots.body.slots).toHaveLength(8);
  });

  it('removes repeated holidays and sorts them', async () => {
    const settings = await currentSettings();

    const update = await asOwner(request(app).put('/api/admin/settings')).send({
      ...settings,
      holidays: ['2027-01-26', '2026-12-25', '2027-01-26'],
    });

    expect(update.body.settings.holidays).toEqual(['2026-12-25', '2027-01-26']);
  });

  it('rejects a closing time before the opening time', async () => {
    const settings = await currentSettings();
    settings.weeklyHours[1] = { day: 1, isOpen: true, openTime: '17:00', closeTime: '09:00' };

    const update = await asOwner(request(app).put('/api/admin/settings')).send(settings);

    expect(update.status).toBe(400);
    expect(update.body.error.details[0]).toEqual({
      field: 'weeklyHours.1.closeTime',
      message: 'Closing time must be after opening time.',
    });
  });

  it('rejects a slot length that is not on the allowed list', async () => {
    const settings = await currentSettings();

    const update = await asOwner(request(app).put('/api/admin/settings')).send({
      ...settings,
      slotMinutes: 7,
    });

    expect(update.status).toBe(400);
    expect(update.body.error.details[0].field).toBe('slotMinutes');
  });

  it('rejects settings where a weekday is missing', async () => {
    const settings = await currentSettings();
    settings.weeklyHours[6] = { ...settings.weeklyHours[0] };

    const update = await asOwner(request(app).put('/api/admin/settings')).send(settings);

    expect(update.status).toBe(400);
  });

  it('keeps the old settings when an update is rejected', async () => {
    const settings = await currentSettings();
    await asOwner(request(app).put('/api/admin/settings')).send({ ...settings, businessName: '' });

    expect((await currentSettings()).businessName).toBe('Test Clinic');
  });
});
