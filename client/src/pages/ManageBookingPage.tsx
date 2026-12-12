import { Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { getErrorMessage } from '../api/http';
import { cancelBooking, lookupBooking } from '../api/publicApi';
import type { Appointment, BookingLookup } from '../api/types';
import { Alert } from '../components/Alert';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { TextField } from '../components/TextField';
import { Ticket } from '../components/Ticket';
import { hasErrors, validateBookingCode, validatePhone } from '../utils/validation';

interface LookupErrors {
  bookingCode?: string;
  customerPhone?: string;
}

/**
 * The confirmation page links here and passes the code and phone along,
 * so the customer does not have to type them again.
 * Router state can be anything, so check its shape before using it.
 */
function readPassedLookup(state: unknown): BookingLookup | null {
  if (
    typeof state === 'object' &&
    state !== null &&
    'bookingCode' in state &&
    'customerPhone' in state &&
    typeof state.bookingCode === 'string' &&
    typeof state.customerPhone === 'string'
  ) {
    return { bookingCode: state.bookingCode, customerPhone: state.customerPhone };
  }
  return null;
}

/** A customer finds their booking with code + phone, and can cancel it. */
export function ManageBookingPage() {
  const location = useLocation();
  // Read once: the details passed along by the confirmation page, if any.
  const [passedLookup] = useState(() => readPassedLookup(location.state));

  const [bookingCode, setBookingCode] = useState(passedLookup?.bookingCode ?? '');
  const [customerPhone, setCustomerPhone] = useState(passedLookup?.customerPhone ?? '');
  const [errors, setErrors] = useState<LookupErrors>({});

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  // The details that found the booking are kept for the cancel request.
  const [lookup, setLookup] = useState<BookingLookup | null>(null);

  const [isBusy, setIsBusy] = useState(false);
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function findBooking(details: BookingLookup) {
    setIsBusy(true);
    setError(null);
    setNotice(null);
    setAppointment(null);

    try {
      setAppointment(await lookupBooking(details));
      setLookup(details);
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setIsBusy(false);
    }
  }

  // Arriving from the confirmation page: show the booking straight away.
  useEffect(() => {
    if (passedLookup) void findBooking(passedLookup);
  }, [passedLookup]);

  function handleFind(event: FormEvent) {
    event.preventDefault();

    const found: LookupErrors = {};
    const codeError = validateBookingCode(bookingCode);
    const phoneError = validatePhone(customerPhone);
    if (codeError) found.bookingCode = codeError;
    if (phoneError) found.customerPhone = phoneError;
    setErrors(found);
    if (hasErrors(found)) return;

    void findBooking({ bookingCode: bookingCode.trim(), customerPhone: customerPhone.trim() });
  }

  async function handleCancel() {
    if (!lookup) return;

    setIsConfirmingCancel(false);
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
    <div className="narrow stack">
      <header className="page-heading">
        <h1>My booking</h1>
        <p className="lead">Enter your booking code and the mobile number you booked with.</p>
      </header>

      <section className="card">
        <form className="form" onSubmit={handleFind} noValidate>
          <TextField
            label="Booking code"
            value={bookingCode}
            error={errors.bookingCode}
            maxLength={8}
            placeholder="e.g. K7M2QXTB"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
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
          <button type="submit" className="button primary block" disabled={isBusy}>
            <Search size={18} aria-hidden />
            {isBusy && !appointment ? 'Searching…' : 'Find booking'}
          </button>
        </form>
      </section>

      {error && <Alert kind="error">{error}</Alert>}
      {notice && <Alert kind="success">{notice}</Alert>}

      {appointment && (
        <div className="stack rise-in">
          <Ticket appointment={appointment} />
          {canCancel && (
            <div className="actions">
              <button
                type="button"
                className="button danger"
                disabled={isBusy}
                onClick={() => setIsConfirmingCancel(true)}
              >
                {isBusy ? 'Cancelling…' : 'Cancel appointment'}
              </button>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        isOpen={isConfirmingCancel}
        title="Cancel this appointment?"
        message="Your slot will be given back so someone else can book it. This cannot be undone."
        confirmLabel="Yes, cancel it"
        cancelLabel="Keep it"
        onConfirm={() => void handleCancel()}
        onCancel={() => setIsConfirmingCancel(false)}
      />
    </div>
  );
}
