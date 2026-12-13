import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import type { AppointmentStatus } from '../src/constants';
import { Appointment } from '../src/models/Appointment';
import { Settings } from '../src/models/Settings';
import { addDays, toBusinessDate } from '../src/services/time';
import { resetTestDb, slotAt, startTestDb, stopTestDb, tomorrow } from './helpers/testDb';

/**
 * API tests for the public (customer) endpoints.
 *
 * Supertest sends real HTTP requests to the Express app without opening a
 * port. Each test follows the same three steps: arrange (set up data),
 * act (call the API), assert (check the response and the database).
 */

const app = createApp();

/** A valid booking request. Tests override single fields to make it invalid. */
function bookingFor(time: string, overrides: Record<string, unknown> = {}) {
  return {
    startTime: slotAt(tomorrow(), time),
    customerName: 'Asha Verma',
    customerPhone: '9876543210',
    ...overrides,
  };
}

beforeAll(startTestDb);
afterAll(stopTestDb);
beforeEach(resetTestDb);

describe('GET /api/health', () => {
  it('answers ok', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});

describe('GET /api/business', () => {
  it('returns the business name and the dates that can be booked', async () => {
    const response = await request(app).get('/api/business');

    expect(response.status).toBe(200);
    expect(response.body.businessName).toBe('Test Clinic');
    expect(response.body.slotMinutes).toBe(30);
    expect(response.body.bookableDates).toHaveLength(14);
    expect(response.body.bookableDates[0].date).toBe(toBusinessDate(new Date()));
    // Tomorrow is open all day in the test settings.
    expect(response.body.bookableDates[1]).toMatchObject({ date: tomorrow(), isOpen: true });
  });
});

describe('GET /api/slots', () => {
  it('returns every slot of the day as available when nothing is booked', async () => {
    const response = await request(app).get('/api/slots').query({ date: tomorrow() });

    expect(response.status).toBe(200);
    // 09:00-17:00 in 30-minute steps = 16 slots.
    expect(response.body.slots).toHaveLength(16);
    expect(response.body.slots[0].startTime).toBe(slotAt(tomorrow(), '09:00'));
    expect(response.body.slots.every((slot: { available: boolean }) => slot.available)).toBe(true);
  });

  it('returns no slots and a reason on a holiday', async () => {
    await Settings.updateOne({ key: 'main' }, { holidays: [tomorrow()] });

    const response = await request(app).get('/api/slots').query({ date: tomorrow() });

    expect(response.status).toBe(200);
    expect(response.body.closedReason).toBe('holiday');
    expect(response.body.slots).toEqual([]);
  });

  it('rejects a missing or badly formatted date with 400', async () => {
    const missing = await request(app).get('/api/slots');
    const wrongFormat = await request(app).get('/api/slots').query({ date: '14-12-2026' });

    expect(missing.status).toBe(400);
    expect(wrongFormat.status).toBe(400);
    expect(wrongFormat.body.error.code).toBe('VALIDATION_ERROR');
    expect(wrongFormat.body.error.details[0].field).toBe('date');
  });

  it('rejects a date outside the booking window', async () => {
    const tooFar = addDays(toBusinessDate(new Date()), 30);

    const response = await request(app).get('/api/slots').query({ date: tooFar });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('OUTSIDE_BOOKING_WINDOW');
  });
});

describe('POST /api/appointments', () => {
  it('books a free slot and saves it in the database', async () => {
    const response = await request(app)
      .post('/api/appointments')
      .send(bookingFor('10:00', { note: 'First visit' }));

    expect(response.status).toBe(201);
    expect(response.body.appointment).toMatchObject({
      startTime: slotAt(tomorrow(), '10:00'),
      endTime: slotAt(tomorrow(), '10:30'),
      customerName: 'Asha Verma',
      status: 'booked',
      note: 'First visit',
    });
    expect(response.body.appointment.bookingCode).toMatch(/^[A-Z2-9]{8}$/);

    // Check the database too, not only the response.
    const saved = await Appointment.findOne({ bookingCode: response.body.appointment.bookingCode });
    expect(saved?.customerPhone).toBe('9876543210');
  });

  it('shows the booked slot as unavailable afterwards', async () => {
    await request(app).post('/api/appointments').send(bookingFor('10:00'));

    const response = await request(app).get('/api/slots').query({ date: tomorrow() });
    const slot = response.body.slots.find(
      (entry: { startTime: string }) => entry.startTime === slotAt(tomorrow(), '10:00'),
    );

    expect(slot.available).toBe(false);
  });

  it('rejects invalid input with one message per wrong field', async () => {
    const response = await request(app)
      .post('/api/appointments')
      .send(bookingFor('10:00', { customerName: 'A', customerPhone: '12345' }));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');

    const fields = response.body.error.details.map((detail: { field: string }) => detail.field);
    expect(fields).toEqual(expect.arrayContaining(['customerName', 'customerPhone']));
    expect(await Appointment.countDocuments()).toBe(0);
  });

  it('rejects a body that is not valid JSON', async () => {
    const response = await request(app)
      .post('/api/appointments')
      .set('Content-Type', 'application/json')
      .send('{ not json');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_JSON');
  });

  it('rejects a time that is not on the slot grid', async () => {
    const response = await request(app).post('/api/appointments').send(bookingFor('10:10'));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_SLOT');
  });

  it('rejects a time outside opening hours', async () => {
    const response = await request(app).post('/api/appointments').send(bookingFor('20:00'));

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_SLOT');
  });

  it('rejects a second booking for the same slot with 409', async () => {
    await request(app).post('/api/appointments').send(bookingFor('10:00'));

    const second = await request(app)
      .post('/api/appointments')
      .send(bookingFor('10:00', { customerName: 'Rohan Mehta', customerPhone: '9123456780' }));

    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('SLOT_TAKEN');
    expect(await Appointment.countDocuments()).toBe(1);
  });

  it('lets only one of several simultaneous requests win the same slot', async () => {
    // Five customers press "Book" for the same slot at the same moment.
    const phones = ['9000000001', '9000000002', '9000000003', '9000000004', '9000000005'];

    const responses = await Promise.all(
      phones.map((customerPhone) =>
        request(app).post('/api/appointments').send(bookingFor('11:00', { customerPhone })),
      ),
    );

    const statuses = responses.map((response) => response.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
    expect(await Appointment.countDocuments()).toBe(1);
  });
});

describe('the unique index itself', () => {
  const appointment = (bookingCode: string, status: AppointmentStatus = 'booked') => ({
    startTime: new Date(slotAt(tomorrow(), '12:00')),
    endTime: new Date(slotAt(tomorrow(), '12:30')),
    customerName: 'Index Test',
    customerPhone: '9876543210',
    bookingCode,
    status,
  });

  it('makes the database refuse two active appointments with the same start time', async () => {
    // Insert straight into the database, skipping the service checks,
    // to prove the index alone stops a double booking.
    await Appointment.create(appointment('AAAAAAAA'));

    await expect(Appointment.create(appointment('BBBBBBBB'))).rejects.toMatchObject({
      code: 11000,
    });
  });

  it('ignores cancelled appointments', async () => {
    await Appointment.create(appointment('AAAAAAAA', 'cancelled'));

    await expect(Appointment.create(appointment('BBBBBBBB'))).resolves.toBeDefined();
  });
});

describe('looking up and cancelling a booking', () => {
  async function createBooking() {
    const response = await request(app).post('/api/appointments').send(bookingFor('14:00'));
    return response.body.appointment as { bookingCode: string };
  }

  it('finds a booking by code and phone (the code is not case-sensitive)', async () => {
    const { bookingCode } = await createBooking();

    const response = await request(app)
      .post('/api/appointments/lookup')
      .send({ bookingCode: bookingCode.toLowerCase(), customerPhone: '9876543210' });

    expect(response.status).toBe(200);
    expect(response.body.appointment.bookingCode).toBe(bookingCode);
  });

  it('answers 404 when the phone number does not match', async () => {
    const { bookingCode } = await createBooking();

    const response = await request(app)
      .post('/api/appointments/lookup')
      .send({ bookingCode, customerPhone: '9999999999' });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });

  it('cancels a booking and frees the slot for someone else', async () => {
    const { bookingCode } = await createBooking();

    const cancel = await request(app)
      .post('/api/appointments/cancel')
      .send({ bookingCode, customerPhone: '9876543210' });

    expect(cancel.status).toBe(200);
    expect(cancel.body.appointment.status).toBe('cancelled');

    // The same slot can now be booked again.
    const rebook = await request(app)
      .post('/api/appointments')
      .send(bookingFor('14:00', { customerPhone: '9123456780' }));
    expect(rebook.status).toBe(201);
  });

  it('refuses to cancel the same booking twice', async () => {
    const { bookingCode } = await createBooking();
    const lookup = { bookingCode, customerPhone: '9876543210' };
    await request(app).post('/api/appointments/cancel').send(lookup);

    const again = await request(app).post('/api/appointments/cancel').send(lookup);

    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('NOT_CANCELLABLE');
  });

  it('refuses to cancel an appointment that has already started', async () => {
    // Put a past appointment straight into the database.
    await Appointment.create({
      startTime: new Date(Date.now() - 60 * 60 * 1000),
      endTime: new Date(Date.now() - 30 * 60 * 1000),
      customerName: 'Past Visit',
      customerPhone: '9876543210',
      bookingCode: 'PASTPAST',
    });

    const response = await request(app)
      .post('/api/appointments/cancel')
      .send({ bookingCode: 'PASTPAST', customerPhone: '9876543210' });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('ALREADY_STARTED');
  });
});

describe('unknown routes', () => {
  it('answers 404 in the standard error shape', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
  });
});
