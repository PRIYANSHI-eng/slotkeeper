import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, getErrorMessage, type FieldError } from '../api/http';
import { createBooking, fetchBusiness, fetchSlots } from '../api/publicApi';
import type { Appointment, Business, DaySlots } from '../api/types';
import { Alert } from '../components/Alert';
import { AppointmentSummary } from '../components/AppointmentSummary';
import { BookingForm } from '../components/BookingForm';
import { DatePicker } from '../components/DatePicker';
import { SlotGrid } from '../components/SlotGrid';
import { formatLongDate, formatTime } from '../utils/format';
import type { BookingFormValues } from '../utils/validation';

/**
 * The customer flow: pick a date -> pick a time -> enter details -> confirmation.
 */
export function BookingPage() {
  const [business, setBusiness] = useState<Business | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [day, setDay] = useState<DaySlots | null>(null);
  const [selectedStartTime, setSelectedStartTime] = useState<string | null>(null);

  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);

  // 1. Load the business once and pre-select the first open date.
  useEffect(() => {
    let ignore = false;

    fetchBusiness()
      .then((data) => {
        if (ignore) return;
        setBusiness(data);
        setSelectedDate(data.bookableDates.find((entry) => entry.isOpen)?.date ?? null);
      })
      .catch((caught) => {
        if (!ignore) setError(getErrorMessage(caught));
      });

    // If the page is closed before the answer arrives, ignore the answer.
    return () => {
      ignore = true;
    };
  }, []);

  // 2. Load the slots whenever the selected date changes.
  const loadSlots = useCallback(async (date: string) => {
    setIsLoadingSlots(true);
    try {
      setDay(await fetchSlots(date));
    } catch (caught) {
      setDay(null);
      setError(getErrorMessage(caught));
    } finally {
      setIsLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDate) void loadSlots(selectedDate);
  }, [selectedDate, loadSlots]);

  function handleSelectDate(date: string) {
    setSelectedDate(date);
    setSelectedStartTime(null);
    setError(null);
    setFieldErrors([]);
  }

  // 3. Send the booking.
  async function handleSubmit(values: BookingFormValues) {
    if (!selectedStartTime || !selectedDate) return;

    setIsSubmitting(true);
    setError(null);
    setFieldErrors([]);

    try {
      const appointment = await createBooking({
        startTime: selectedStartTime,
        customerName: values.customerName,
        customerPhone: values.customerPhone,
        note: values.note || undefined,
      });
      setConfirmed(appointment);
    } catch (caught) {
      setError(getErrorMessage(caught));

      if (caught instanceof ApiError) {
        setFieldErrors(caught.details);

        // Someone else took the slot (409) or it is no longer valid:
        // clear the choice and show the up-to-date slots.
        if (caught.status === 409 || caught.code === 'SLOT_IN_PAST') {
          setSelectedStartTime(null);
          void loadSlots(selectedDate);
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleBookAnother() {
    setConfirmed(null);
    setSelectedStartTime(null);
    if (selectedDate) void loadSlots(selectedDate);
  }

  if (confirmed) {
    return (
      <section className="card narrow">
        <h1>Booking confirmed</h1>
        <Alert kind="success">
          Your appointment is booked. Save your booking code - you need it, together with your
          mobile number, to view or cancel the booking.
        </Alert>
        <AppointmentSummary appointment={confirmed} />
        <div className="actions">
          <button type="button" className="button primary" onClick={handleBookAnother}>
            Book another
          </button>
          <Link to="/manage" className="button">
            View or cancel a booking
          </Link>
        </div>
      </section>
    );
  }

  if (!business) {
    return error ? <Alert kind="error">{error}</Alert> : <p className="muted">Loading…</p>;
  }

  return (
    <>
      <div className="page-heading">
        <h1>Book an appointment</h1>
        <p className="muted">
          {business.businessName} · you can book up to {business.bookingWindowDays} days ahead
        </p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}

      <section className="card">
        <h2>1. Choose a date</h2>
        <DatePicker
          dates={business.bookableDates}
          selectedDate={selectedDate}
          onSelect={handleSelectDate}
        />
        {!selectedDate && <p className="muted">There are no open days in the next two weeks.</p>}
      </section>

      {selectedDate && (
        <section className="card">
          <h2>2. Choose a time</h2>
          {isLoadingSlots && !day && <p className="muted">Loading slots…</p>}
          {day && (
            <SlotGrid
              day={day}
              selectedStartTime={selectedStartTime}
              onSelect={setSelectedStartTime}
            />
          )}
        </section>
      )}

      {selectedStartTime && (
        <section className="card">
          <h2>3. Your details</h2>
          <BookingForm
            slotLabel={`${formatLongDate(selectedStartTime)} at ${formatTime(selectedStartTime)}`}
            isSubmitting={isSubmitting}
            serverErrors={fieldErrors}
            onSubmit={handleSubmit}
          />
        </section>
      )}
    </>
  );
}
