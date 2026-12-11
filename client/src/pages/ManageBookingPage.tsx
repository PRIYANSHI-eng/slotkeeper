import { useState, type FormEvent } from 'react';
import { getErrorMessage } from '../api/http';
import { cancelBooking, lookupBooking } from '../api/publicApi';
import type { Appointment, BookingLookup } from '../api/types';
import { Alert } from '../components/Alert';
import { AppointmentSummary } from '../components/AppointmentSummary';
import { TextField } from '../components/TextField';
import { hasErrors, validateBookingCode, validatePhone } from '../utils/validation';

interface LookupErrors {
  bookingCode?: string;
  customerPhone?: string;
}

/** A customer finds their booking with code + phone, and can cancel it. */
export function ManageBookingPage() {
  const [bookingCode, setBookingCode] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [errors, setErrors] = useState<LookupErrors>({});

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  // The details that found the booking are kept for the cancel request.
  const [lookup, setLookup] = useState<BookingLookup | null>(null);

  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleFind(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setAppointment(null);

    const found: LookupErrors = {};
    const codeError = validateBookingCode(bookingCode);
    const phoneError = validatePhone(customerPhone);
    if (codeError) found.bookingCode = codeError;
    if (phoneError) found.customerPhone = phoneError;
    setErrors(found);
    if (hasErrors(found)) return;

    const details = { bookingCode: bookingCode.trim(), customerPhone: customerPhone.trim() };
    setIsBusy(true);
    try {
      setAppointment(await lookupBooking(details));
      setLookup(details);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  }

  async function handleCancel() {
    if (!lookup) return;
    if (!window.confirm('Cancel this appointment? This cannot be undone.')) return;

    setIsBusy(true);
    setError(null);
    try {
      setAppointment(await cancelBooking(lookup));
      setNotice('Your appointment has been cancelled.');
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  }

  const canCancel =
    appointment?.status === 'booked' && new Date(appointment.startTime) > new Date();

  return (
    <section className="card narrow">
      <h1>My booking</h1>
      <p className="muted">Enter your booking code and the mobile number you booked with.</p>

      <form className="form" onSubmit={handleFind} noValidate>
        <TextField
          label="Booking code"
          value={bookingCode}
          error={errors.bookingCode}
          maxLength={8}
          autoCapitalize="characters"
          autoComplete="off"
          onChange={(event) => setBookingCode(event.target.value.toUpperCase())}
        />
        <TextField
          label="Mobile number"
          value={customerPhone}
          error={errors.customerPhone}
          inputMode="numeric"
          maxLength={10}
          onChange={(event) => setCustomerPhone(event.target.value.replace(/\D/g, ''))}
        />
        <button type="submit" className="button primary" disabled={isBusy}>
          {isBusy && !appointment ? 'Searching…' : 'Find booking'}
        </button>
      </form>

      {error && <Alert kind="error">{error}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}

      {appointment && (
        <>
          <AppointmentSummary appointment={appointment} />
          {canCancel && (
            <button
              type="button"
              className="button danger"
              disabled={isBusy}
              onClick={handleCancel}
            >
              {isBusy ? 'Cancelling…' : 'Cancel appointment'}
            </button>
          )}
        </>
      )}
    </section>
  );
}
