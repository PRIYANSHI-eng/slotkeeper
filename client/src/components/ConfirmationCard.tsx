import { CalendarPlus, Ticket as TicketIcon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Appointment } from '../api/types';
import type { DialSlot } from '../three/dialMath';
import { buildGoogleCalendarUrl } from '../utils/calendar';
import { formatLongDate, formatTime, minuteOfBusinessDay } from '../utils/format';
import { CopyButton } from './CopyButton';
import { DayDial } from './DayDial';

interface ConfirmationCardProps {
  businessName: string;
  slotMinutes: number;
  appointment: Appointment;
  /** The booked day as dial pegs, with the booked time marked as selected. */
  dialSlots: DialSlot[];
  onBookAnother: () => void;
}

/**
 * The screen after a booking is made: one card, like the appointment card a
 * clinic hands you.
 *
 * The coloured top (the "face") says when: the dial with the booked time, and
 * the time in large type. The lower part opens below it with who the booking
 * is for, the booking code, and what you can do next.
 */
export function ConfirmationCard({
  businessName,
  slotMinutes,
  appointment,
  dialSlots,
  onBookAnother,
}: ConfirmationCardProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The page content was replaced, so move keyboard and screen reader focus to
  // the new heading. Otherwise it would stay on a button that no longer exists.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  const calendarUrl = buildGoogleCalendarUrl({
    title: `Appointment at ${businessName}`,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
  });

  // "10:00 am" -> "10:00" in large type and "am" in small type.
  const [clock, period] = formatTime(appointment.startTime).split(/\s/);

  return (
    <article className="pass rise-in" aria-labelledby="pass-title">
      <header className="pass-face">
        <div className="pass-headline">
          <p className="pass-business">{businessName}</p>
          <h1 id="pass-title" ref={headingRef} tabIndex={-1}>
            Booking confirmed
          </h1>
        </div>

        {/* No onSelect: the pegs only show the day, they cannot be clicked here. */}
        <DayDial
          slots={dialSlots}
          slotMinutes={slotMinutes}
          pointerMinute={minuteOfBusinessDay(appointment.startTime)}
        />

        <div className="pass-when">
          <p className="pass-date">{formatLongDate(appointment.startTime)}</p>
          <p className="pass-time">
            {clock}
            <small> {period}</small>
          </p>
          <p className="pass-length">
            {slotMinutes}-minute visit, until {formatTime(appointment.endTime)}
          </p>
        </div>
      </header>

      {/* This wrapper is what "opens": its one grid row grows from nothing to full height. */}
      <div className="pass-fold">
        <div className="pass-body">
          <div className="pass-info">
            <dl className="pass-details">
              <div>
                <dt>Name</dt>
                <dd>{appointment.customerName}</dd>
              </div>
              <div>
                <dt>Mobile</dt>
                <dd>{appointment.customerPhone}</dd>
              </div>
              {appointment.note && (
                <div>
                  <dt>Note</dt>
                  <dd>{appointment.note}</dd>
                </div>
              )}
            </dl>

            <div className="pass-code">
              <span className="pass-code-label">Booking code</span>
              <span className="booking-code">{appointment.bookingCode}</span>
              <CopyButton value={appointment.bookingCode} label="Copy code" />
            </div>

            <p className="pass-help">
              Keep this code. Together with your mobile number, it lets you view or cancel this
              booking.
            </p>
          </div>

          <div className="pass-actions">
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
              state={{
                bookingCode: appointment.bookingCode,
                customerPhone: appointment.customerPhone,
              }}
            >
              <TicketIcon size={18} aria-hidden />
              Manage booking
            </Link>
            <button type="button" className="button ghost" onClick={onBookAnother}>
              Book another
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
