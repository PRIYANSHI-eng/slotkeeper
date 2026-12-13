import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, getErrorMessage, type FieldError } from '../api/http';
import { createBooking, fetchBusiness, fetchSlots } from '../api/publicApi';
import type { Appointment, Business, DaySlots } from '../api/types';
import { Alert } from '../components/Alert';
import { BookingForm } from '../components/BookingForm';
import { BookingStep } from '../components/BookingStep';
import { ConfirmationCard } from '../components/ConfirmationCard';
import { DatePicker } from '../components/DatePicker';
import { DayDial } from '../components/DayDial';
import { SlotGrid } from '../components/SlotGrid';
import { useBusinessMinute } from '../hooks/useBusinessMinute';
import { toDialSlots } from '../utils/dial';
import {
  formatDayHeading,
  formatTime,
  minuteOfBusinessDay,
  todayInBusinessTime,
} from '../utils/format';
import type { BookingFormValues } from '../utils/validation';

const SKELETON_SLOTS = 12;

/** What the stage says under the big time. */
function describeAvailability(day: DaySlots | null): string {
  if (!day) return 'Loading times…';
  if (day.closedReason) return 'Closed on this day';

  const free = day.slots.filter((slot) => slot.available).length;
  return `${free} of ${day.slots.length} times free`;
}

/**
 * The customer flow: pick a date -> pick a time -> enter details -> confirmation.
 *
 * While booking, the page has two halves. The stage (left) shows the chosen
 * day as a 3D dial and repeats the choice in large type. The steps (right)
 * are the real controls: ordinary buttons and a form.
 *
 * After booking, both halves are replaced by one card (ConfirmationCard).
 */
export function BookingPage() {
  const [business, setBusiness] = useState<Business | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [day, setDay] = useState<DaySlots | null>(null);
  const [selectedStartTime, setSelectedStartTime] = useState<string | null>(null);
  // The time under the mouse on the dial. It is named on the stage, but it is not a choice.
  const [hoveredStartTime, setHoveredStartTime] = useState<string | null>(null);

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

  // On a phone the details are below the slots, so bring them into view.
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
    setHoveredStartTime(null);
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

  /* ---------- What the dial shows ---------- */
  const nowMinute = useBusinessMinute();

  // useMemo keeps the same list between renders unless the day or the choice
  // changed, so the 3D scene is only told about real changes.
  const dialSlots = useMemo(
    () => toDialSlots(day?.slots ?? [], selectedStartTime),
    [day, selectedStartTime],
  );

  // Before a time is chosen the dial is a clock: its shadow shows the time now.
  const pointerMinute = selectedStartTime ? minuteOfBusinessDay(selectedStartTime) : nowMinute;

  if (!business) {
    return error ? <Alert kind="error">{error}</Alert> : <p className="muted">Loading…</p>;
  }

  if (confirmed) {
    return (
      <ConfirmationCard
        businessName={business.businessName}
        slotMinutes={business.slotMinutes}
        appointment={confirmed}
        dialSlots={dialSlots}
        onBookAnother={handleBookAnother}
      />
    );
  }

  // "11:30 am" -> "11:30" in large type and "am" in small type.
  const [clock, period] = selectedStartTime ? formatTime(selectedStartTime).split(/\s/) : [];

  // The small line under the big time. While the mouse is on a peg it names that peg's time.
  let stageNote = describeAvailability(day);
  if (hoveredStartTime && hoveredStartTime !== selectedStartTime) {
    stageNote = `${formatTime(hoveredStartTime)} is free`;
  }

  const stage = (
    <section className="stage">
      <div className="stage-top">
        <p className="stage-business">{business.businessName}</p>
        <h1>Book an appointment</h1>
      </div>

      <DayDial
        slots={dialSlots}
        slotMinutes={business.slotMinutes}
        pointerMinute={pointerMinute}
        onSelect={handleSelectSlot}
        onHover={setHoveredStartTime}
      />

      <div className="stage-readout">
        <p className="stage-date">
          {selectedDate ? formatDayHeading(selectedDate) : 'No open days'}
        </p>
        <p className={clock ? 'stage-time' : 'stage-time is-prompt'}>
          {clock ? (
            <>
              {clock}
              <small> {period}</small>
            </>
          ) : (
            'Pick a time'
          )}
        </p>
        <p className="stage-note">{stageNote}</p>
      </div>
    </section>
  );

  return (
    <div className="booking">
      {stage}

      <div className="steps">
        <p className="steps-intro">
          {business.slotMinutes}-minute visits. You can book up to {business.bookingWindowDays} days
          ahead and cancel any time before the visit starts.
        </p>

        <BookingStep
          step={1}
          title="Choose a date"
          hint={selectedDate ? formatDayHeading(selectedDate) : undefined}
        >
          <DatePicker
            dates={business.bookableDates}
            today={todayInBusinessTime()}
            selectedDate={selectedDate}
            onSelect={handleSelectDate}
          />
          {!selectedDate && <p className="muted">There are no open days in the next two weeks.</p>}
        </BookingStep>

        {selectedDate && (
          <BookingStep
            step={2}
            title="Choose a time"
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
          </BookingStep>
        )}

        <BookingStep step={3} title="Your details" ref={detailsRef}>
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
        </BookingStep>
      </div>
    </div>
  );
}
