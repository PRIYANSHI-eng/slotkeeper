import { Inbox, RefreshCw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fetchAppointments, updateAppointmentStatus } from '../api/adminApi';
import { getErrorMessage, isUnauthorized } from '../api/http';
import type { Appointment, AppointmentStatus } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { filterAppointments, groupByDay } from '../utils/appointments';
import {
  formatDayHeading,
  formatTime,
  getInitials,
  relativeDayLabel,
  todayInBusinessTime,
} from '../utils/format';

type ViewMode = 'upcoming' | 'date';
type StatusFilter = AppointmentStatus | 'all';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: 'booked', label: 'Booked' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const SKELETON_ROWS = 4;

/** An appointment can only be marked completed once it has started. */
const hasStarted = (appointment: Appointment) => new Date(appointment.startTime) <= new Date();

/** The owner's list of appointments, with filters and status actions. */
export function DashboardPage() {
  const { token, logout } = useAuth();

  // What to load from the server.
  const [viewMode, setViewMode] = useState<ViewMode>('upcoming');
  const [date, setDate] = useState(() => todayInBusinessTime());

  // What to show from the loaded list. These filters run in the browser,
  // so the numbers at the top always describe the whole view.
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchText, setSearchText] = useState('');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toCancel, setToCancel] = useState<Appointment | null>(null);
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
      });
      setAppointments(list);
    } catch (caught) {
      handleError(caught);
    } finally {
      setIsLoading(false);
    }
  }, [token, viewMode, date, handleError]);

  // Reload whenever the view changes.
  useEffect(() => {
    void loadAppointments();
  }, [loadAppointments]);

  async function handleStatusChange(appointment: Appointment, status: 'completed' | 'cancelled') {
    if (!token) return;

    setBusyId(appointment.id);
    setError(null);
    try {
      await updateAppointmentStatus(token, appointment.id, status);
      await loadAppointments();
    } catch (caught) {
      handleError(caught);
    } finally {
      setBusyId(null);
    }
  }

  function handleConfirmCancel() {
    if (toCancel) void handleStatusChange(toCancel, 'cancelled');
    setToCancel(null);
  }

  const countOf = (status: AppointmentStatus) =>
    appointments.filter((appointment) => appointment.status === status).length;

  const visible = filterAppointments(appointments, { status: statusFilter, searchText });
  const groups = groupByDay(visible);
  const today = todayInBusinessTime();
  const isFiltered = statusFilter !== 'all' || searchText.trim() !== '';

  return (
    <>
      <div className="page-heading heading-row">
        <div>
          <h1>Appointments</h1>
          <p className="lead">
            {viewMode === 'upcoming' ? 'Everything from today onwards' : 'One day at a time'}
          </p>
        </div>
        <button
          type="button"
          className="button"
          disabled={isLoading}
          onClick={() => void loadAppointments()}
        >
          <RefreshCw size={16} aria-hidden />
          Refresh
        </button>
      </div>

      <div className="stats">
        <div className="stat-card total">
          <span className="stat-number">{appointments.length}</span>
          <span className="stat-label">Total</span>
        </div>
        <div className="stat-card booked">
          <span className="stat-number">{countOf('booked')}</span>
          <span className="stat-label">Booked</span>
        </div>
        <div className="stat-card completed">
          <span className="stat-number">{countOf('completed')}</span>
          <span className="stat-label">Completed</span>
        </div>
        <div className="stat-card">
          <span className="stat-number">{countOf('cancelled')}</span>
          <span className="stat-label">Cancelled</span>
        </div>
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

          <div className="search-field">
            <Search size={17} aria-hidden />
            <input
              type="search"
              aria-label="Search by name, phone or booking code"
              placeholder="Search name, phone or code"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>
        </div>
      </section>

      {error && (
        <div className="day-group">
          <Alert kind="error">{error}</Alert>
        </div>
      )}

      {isLoading && appointments.length === 0 ? (
        <div className="day-group" aria-busy="true" aria-label="Loading appointments">
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <div key={index} className="skeleton row-skeleton" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={isFiltered ? 'Nothing matches these filters' : 'No appointments yet'}
        >
          {isFiltered
            ? 'Try another status, or clear the search box.'
            : 'New bookings will appear here as soon as customers make them.'}
        </EmptyState>
      ) : (
        groups.map((group) => {
          const relativeLabel = relativeDayLabel(group.date, today);

          return (
            <section key={group.date} className="day-group">
              <header className="day-heading">
                <h2>{formatDayHeading(group.date)}</h2>
                {relativeLabel && <span className="day-relative">{relativeLabel}</span>}
                <span className="day-count">
                  {group.appointments.length}{' '}
                  {group.appointments.length === 1 ? 'appointment' : 'appointments'}
                </span>
              </header>

              {group.appointments.map((appointment) => (
                <article
                  key={appointment.id}
                  className={`appointment-row${appointment.status === 'cancelled' ? ' is-cancelled' : ''}`}
                >
                  <div className="appointment-time">
                    <strong>{formatTime(appointment.startTime)}</strong>
                    <span>to {formatTime(appointment.endTime)}</span>
                  </div>

                  <div className="appointment-customer">
                    <span className="avatar" aria-hidden>
                      {getInitials(appointment.customerName)}
                    </span>
                    <div className="appointment-name">
                      <strong>{appointment.customerName}</strong>
                      <a href={`tel:${appointment.customerPhone}`}>{appointment.customerPhone}</a>
                    </div>
                  </div>

                  <p className="appointment-note" title={appointment.note}>
                    {appointment.note}
                  </p>

                  <div className="appointment-meta">
                    <code className="code-chip">{appointment.bookingCode}</code>
                    <StatusBadge status={appointment.status} />
                  </div>

                  <div className="row-actions">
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
                          onClick={() => setToCancel(appointment)}
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ))}
            </section>
          );
        })
      )}

      <ConfirmDialog
        isOpen={toCancel !== null}
        title="Cancel this appointment?"
        message={
          toCancel
            ? `${toCancel.customerName}'s ${formatTime(toCancel.startTime)} slot will be free for someone else to book. This cannot be undone.`
            : ''
        }
        confirmLabel="Yes, cancel it"
        cancelLabel="Keep it"
        onConfirm={handleConfirmCancel}
        onCancel={() => setToCancel(null)}
      />
    </>
  );
}
