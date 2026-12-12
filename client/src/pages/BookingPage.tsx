import {
  CalendarDays,
  CalendarPlus,
  Clock,
  MapPin,
  ShieldCheck,
  Ticket as TicketIcon,
  Timer,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, getErrorMessage, type FieldError } from '../api/http';
import { createBooking, fetchBusiness, fetchSlots } from '../api/publicApi';
import type { Appointment, Business, DaySlots } from '../api/types';
import { Alert } from '../components/Alert';
import { BookingForm } from '../components/BookingForm';
import { DatePicker } from '../components/DatePicker';
import { SlotGrid } from '../components/SlotGrid';
import { StepCard } from '../components/StepCard';
import { SuccessCheck } from '../components/SuccessCheck';
import { Ticket } from '../components/Ticket';
import { buildGoogleCalendarUrl } from '../utils/calendar';
import { formatDayHeading, formatTime, todayInBusinessTime } from '../utils/format';
import type { BookingFormValues } from '../utils/validation';

const SKELETON_SLOTS = 12;

/**
 * The customer flow: pick a date -> pick a time -> enter details -> confirmation.
 */
export function BookingPage() {
  const [business, setBusiness] = useState<Business | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [day, setDay] = useState<DaySlots | null>(null);
  const [selectedStartTime, setSelectedStartTime] = useState<string | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldError[]>([]);
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);

  const detailsRef = useRef<HTMLElement>(null);
  // The date whose slots were asked for most recently (see loadSlots).
  const latestDateRef = useRef<string | null>(null);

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
    latestDateRef.current = date;

    try {
      const slots = await fetchSlots(date);
      // If the customer has picked another date in the meantime, this answer
      // is out of date - showing it would put the wrong day's slots on screen.
      if (latestDateRef.current === date) setDay(slots);
    } catch (caught) {
      if (latestDateRef.current !== date) return;
      setDay(null);
      setError(getErrorMessage(caught));
    }
  }, []);

  useEffect(() => {
    if (selectedDate) void loadSlots(selectedDate);
  }, [selectedDate, loadSlots]);

  // On a phone the details card is below the slots, so bring it into view.
  useEffect(() => {
    if (selectedStartTime) {
      detailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedStartTime]);

  function handleSelectDate(date: string) {
    if (date === selectedDate) return;

    setSelectedDate(date);
    // Remove the previous day's slots straight away, so they cannot be clicked
    // while the new ones are loading.
    setDay(null);
    setSelectedStartTime(null);
    setError(null);
    setFieldErrors([]);
  }

  function handleSelectSlot(startTime: string) {
    setSelectedStartTime(startTime);
    setError(null);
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
      window.scrollTo({ top: 0 });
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

  if (!business) {
    return error ? <Alert kind="error">{error}</Alert> : <p className="muted">Loading…</p>;
  }

  if (confirmed) {
    const calendarUrl = buildGoogleCalendarUrl({
      title: `Appointment at ${business.businessName}`,
      startTime: confirmed.startTime,
      endTime: confirmed.endTime,
    });

    return (
      <section className="confirmation rise-in">
        <SuccessCheck />
        <h1>Booking confirmed</h1>
        <p className="lead">
          See you at <strong>{business.businessName}</strong>. Keep your booking code: together with
          your mobile number, it lets you view or cancel this booking.
        </p>

        <Ticket appointment={confirmed} />

        <div className="actions">
          <a
            className="button primary"
            href={calendarUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <CalendarPlus size={18} aria-hidden />
            Add to Google Calendar
          </a>
          <Link
            className="button"
            to="/manage"
            state={{ bookingCode: confirmed.bookingCode, customerPhone: confirmed.customerPhone }}
          >
            <TicketIcon size={18} aria-hidden />
            Manage booking
          </Link>
          <button type="button" className="button ghost" onClick={handleBookAnother}>
            Book another
          </button>
        </div>
      </section>
    );
  }

  return (
    <>
      <header className="hero">
        <span className="eyebrow">
          <MapPin size={14} aria-hidden />
          {business.businessName}
        </span>
        <h1>Book an appointment</h1>
        <p className="lead">
          Pick a time that suits you. No account needed, and it takes less than a minute.
        </p>
        <ul className="pill-list">
          <li className="pill">
            <Timer size={15} aria-hidden />
            {business.slotMinutes}-minute visits
          </li>
          <li className="pill">
            <CalendarDays size={15} aria-hidden />
            Book up to {business.bookingWindowDays} days ahead
          </li>
          <li className="pill">
            <ShieldCheck size={15} aria-hidden />
            Cancel any time before it starts
          </li>
        </ul>
      </header>

      <div className="booking-grid">
        <div className="stack">
          <StepCard
            step={1}
            title="Choose a date"
            isDone={selectedDate !== null}
            hint={selectedDate ? formatDayHeading(selectedDate) : undefined}
          >
            <DatePicker
              dates={business.bookableDates}
              today={todayInBusinessTime()}
              selectedDate={selectedDate}
              onSelect={handleSelectDate}
            />
            {!selectedDate && (
              <p className="muted">There are no open days in the next two weeks.</p>
            )}
          </StepCard>

          {selectedDate && (
            <StepCard
              step={2}
              title="Choose a time"
              isDone={selectedStartTime !== null}
              hint={selectedStartTime ? formatTime(selectedStartTime) : undefined}
            >
              {day ? (
                <SlotGrid
                  day={day}
                  selectedStartTime={selectedStartTime}
                  onSelect={handleSelectSlot}
                />
              ) : (
                <div className="slot-grid" aria-busy="true" aria-label="Loading times">
                  {Array.from({ length: SKELETON_SLOTS }, (_, index) => (
                    <div key={index} className="skeleton slot-skeleton" />
                  ))}
                </div>
              )}
            </StepCard>
          )}
        </div>

        <aside className="booking-aside" ref={detailsRef}>
          <StepCard step={3} title="Your details" isDone={false}>
            <dl className="summary-list">
              <div>
                <CalendarDays size={17} aria-hidden />
                <dt>Date</dt>
                <dd className={selectedDate ? undefined : 'empty'}>
                  {selectedDate ? formatDayHeading(selectedDate) : 'Not chosen'}
                </dd>
              </div>
              <div>
                <Clock size={17} aria-hidden />
                <dt>Time</dt>
                <dd className={selectedStartTime ? undefined : 'empty'}>
                  {selectedStartTime ? formatTime(selectedStartTime) : 'Not chosen'}
                </dd>
              </div>
              <div>
                <Timer size={17} aria-hidden />
                <dt>Length</dt>
                <dd>{business.slotMinutes} minutes</dd>
              </div>
            </dl>

            <div className="form">
              {error && <Alert kind="error">{error}</Alert>}

              {selectedStartTime ? (
                <BookingForm
                  isSubmitting={isSubmitting}
                  serverErrors={fieldErrors}
                  onSubmit={handleSubmit}
                />
              ) : (
                <p className="muted">Choose a date and a time to continue.</p>
              )}
            </div>
          </StepCard>
        </aside>
      </div>
    </>
  );
}
