import type { Appointment } from '../api/types';
import { formatLongDate, formatTimeRange } from '../utils/format';
import { StatusBadge } from './StatusBadge';

/** The details of one booking, shown after booking and on "My booking". */
export function AppointmentSummary({ appointment }: { appointment: Appointment }) {
  return (
    <dl className="summary">
      <div>
        <dt>Booking code</dt>
        <dd className="booking-code">{appointment.bookingCode}</dd>
      </div>
      <div>
        <dt>Date</dt>
        <dd>{formatLongDate(appointment.startTime)}</dd>
      </div>
      <div>
        <dt>Time</dt>
        <dd>{formatTimeRange(appointment.startTime, appointment.endTime)}</dd>
      </div>
      <div>
        <dt>Name</dt>
        <dd>{appointment.customerName}</dd>
      </div>
      <div>
        <dt>Status</dt>
        <dd>
          <StatusBadge status={appointment.status} />
        </dd>
      </div>
      {appointment.note && (
        <div>
          <dt>Note</dt>
          <dd>{appointment.note}</dd>
        </div>
      )}
    </dl>
  );
}
