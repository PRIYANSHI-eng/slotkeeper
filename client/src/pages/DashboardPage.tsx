import { useCallback, useEffect, useState } from 'react';
import { fetchAppointments, updateAppointmentStatus } from '../api/adminApi';
import { getErrorMessage, isUnauthorized } from '../api/http';
import type { Appointment, AppointmentStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { StatusBadge } from '../components/StatusBadge';
import { formatLongDate, formatTimeRange, todayInBusinessTime } from '../utils/format';

type ViewMode = 'upcoming' | 'date';
type StatusFilter = AppointmentStatus | 'all';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'booked', label: 'Booked' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

/** An appointment can only be marked completed once it has started. */
const hasStarted = (appointment: Appointment) => new Date(appointment.startTime) <= new Date();

/** The owner's list of appointments, with filters and status actions. */
export function DashboardPage() {
  const { token, logout } = useAuth();

  const [viewMode, setViewMode] = useState<ViewMode>('upcoming');
  const [date, setDate] = useState(() => todayInBusinessTime());
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  /** An expired login sends the owner back to the login page. */
  const handleError = useCallback(
    (caught: unknown) => {
      if (isUnauthorized(caught)) {
        logout();
        return;
      }
      setError(getErrorMessage(caught));
    },
    [logout],
  );

  const loadAppointments = useCallback(async () => {
    if (!token) return;

    setIsLoading(true);
    setError(null);
    try {
      const list = await fetchAppointments(token, {
        date: viewMode === 'date' ? date : undefined,
        status: statusFilter === 'all' ? undefined : statusFilter,
      });
      setAppointments(list);
    } catch (caught) {
      handleError(caught);
    } finally {
      setIsLoading(false);
    }
  }, [token, viewMode, date, statusFilter, handleError]);

  // Reload whenever a filter changes.
  useEffect(() => {
    void loadAppointments();
  }, [loadAppointments]);

  async function handleStatusChange(appointment: Appointment, status: 'completed' | 'cancelled') {
    if (!token) return;
    if (
      status === 'cancelled' &&
      !window.confirm(`Cancel the appointment of ${appointment.customerName}?`)
    ) {
      return;
    }

    setBusyId(appointment.id);
    setError(null);
    try {
      await updateAppointmentStatus(token, appointment.id, status);
      // Reload so the list still matches the chosen filters.
      await loadAppointments();
    } catch (caught) {
      handleError(caught);
    } finally {
      setBusyId(null);
    }
  }

  const countOf = (status: AppointmentStatus) =>
    appointments.filter((appointment) => appointment.status === status).length;

  return (
    <>
      <div className="page-heading">
        <h1>Appointments</h1>
        <p className="muted">
          {viewMode === 'upcoming' ? 'Everything from today onwards' : 'One day at a time'}
        </p>
      </div>

      <section className="card">
        <div className="filters">
          <div className="segmented" role="group" aria-label="Which appointments to show">
            <button
              type="button"
              className={viewMode === 'upcoming' ? 'active' : ''}
              aria-pressed={viewMode === 'upcoming'}
              onClick={() => setViewMode('upcoming')}
            >
              Upcoming
            </button>
            <button
              type="button"
              className={viewMode === 'date' ? 'active' : ''}
              aria-pressed={viewMode === 'date'}
              onClick={() => setViewMode('date')}
            >
              By date
            </button>
          </div>

          {viewMode === 'date' && (
            <label className="inline-field">
              Date
              <input
                type="date"
                value={date}
                onChange={(event) => event.target.value && setDate(event.target.value)}
              />
            </label>
          )}

          <label className="inline-field">
            Status
            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <button type="button" className="button" onClick={() => void loadAppointments()}>
            Refresh
          </button>
        </div>

        <div className="stats">
          <div className="stat">
            <span className="stat-number">{countOf('booked')}</span> booked
          </div>
          <div className="stat">
            <span className="stat-number">{countOf('completed')}</span> completed
          </div>
          <div className="stat">
            <span className="stat-number">{countOf('cancelled')}</span> cancelled
          </div>
        </div>

        {error && <Alert kind="error">{error}</Alert>}

        {isLoading && appointments.length === 0 ? (
          <p className="muted">Loading appointments…</p>
        ) : appointments.length === 0 ? (
          <p className="muted">No appointments match these filters.</p>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>When</th>
                  <th>Customer</th>
                  <th>Note</th>
                  <th>Code</th>
                  <th>Status</th>
                  <th>
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {appointments.map((appointment) => (
                  <tr key={appointment.id}>
                    <td>
                      <strong>{formatTimeRange(appointment.startTime, appointment.endTime)}</strong>
                      <br />
                      <span className="muted">{formatLongDate(appointment.startTime)}</span>
                    </td>
                    <td>
                      {appointment.customerName}
                      <br />
                      <a href={`tel:${appointment.customerPhone}`}>{appointment.customerPhone}</a>
                    </td>
                    <td>{appointment.note || <span className="muted">-</span>}</td>
                    <td>
                      <code>{appointment.bookingCode}</code>
                    </td>
                    <td>
                      <StatusBadge status={appointment.status} />
                    </td>
                    <td className="row-actions">
                      {appointment.status === 'booked' && (
                        <>
                          {hasStarted(appointment) && (
                            <button
                              type="button"
                              className="button small"
                              disabled={busyId === appointment.id}
                              onClick={() => void handleStatusChange(appointment, 'completed')}
                            >
                              Complete
                            </button>
                          )}
                          <button
                            type="button"
                            className="button small danger"
                            disabled={busyId === appointment.id}
                            onClick={() => void handleStatusChange(appointment, 'cancelled')}
                          >
                            Cancel
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
