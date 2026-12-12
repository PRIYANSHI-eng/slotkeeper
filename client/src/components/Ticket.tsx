import type { Appointment } from '../api/types';
import { formatLongDate, formatTimeRange } from '../utils/format';
import { CopyButton } from './CopyButton';
import { StatusBadge } from './StatusBadge';

/** One booking drawn like a ticket: details on one side, the booking code on the other. */
export function Ticket({ appointment }: { appointment: Appointment }) {
  return (
    <div className="ticket">
      <div className="ticket-main">
        <p className="ticket-date">{formatLongDate(appointment.startTime)}</p>
        <p className="ticket-time">{formatTimeRange(appointment.startTime, appointment.endTime)}</p>

        <dl className="ticket-details">
          <div>
            <dt>Name</dt>
            <dd>{appointment.customerName}</dd>
          </div>
          {appointment.note && (
            <div>
              <dt>Note</dt>
              <dd>{appointment.note}</dd>
            </div>
          )}
          <div>
            <dt>Status</dt>
            <dd>
              <StatusBadge status={appointment.status} />
            </dd>
          </div>
        </dl>
      </div>

      <div className="ticket-stub">
        <span className="ticket-label">Booking code</span>
        <span className="booking-code">{appointment.bookingCode}</span>
        <CopyButton value={appointment.bookingCode} label="Copy code" />
      </div>
    </div>
  );
}
