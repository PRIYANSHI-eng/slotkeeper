import { Inbox, RefreshCw, Search } from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { fetchAppointments, updateAppointmentStatus } from '../api/adminApi';
import { getErrorMessage, isUnauthorized } from '../api/http';
import { fetchSlots } from '../api/publicApi';
import type { Appointment, AppointmentStatus, DaySlots, Slot } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { Alert } from '../components/Alert';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DayDial } from '../components/DayDial';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { useBusinessMinute } from '../hooks/useBusinessMinute';
import { filterAppointments, findNextVisit, groupByDay } from '../utils/appointments';
import { toScheduleDialSlots } from '../utils/dial';
import {
  formatDayHeading,
  formatTime,
  minuteOfBusinessDay,
  relativeDayLabel,
  toBusinessDate,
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
const NO_SLOTS: Slot[] = [];
const NOON = 12 * 60;

/** "1 visit", "3 visits". */
const countVisits = (count: number) => `${count} ${count === 1 ? 'visit' : 'visits'}`;

/**
 * The owner's page.
 *
 * At the top, one day in focus (today, or the date picked in "By date"): the
 * dial with a peg for every visit, the next visit in large type and the
 * day's counts. Below it, the appointments as an agenda, grouped by day.
 */
export function DashboardPage() {
  const { token, logout } = useAuth();

  // What to load from the server.
  const [viewMode, setViewMode] = useState<ViewMode>('upcoming');
  const [date, setDate] = useState(() => todayInBusinessTime());

  // What to show from the loaded list. These filters run in the browser and
  // only change the agenda; the day in focus always describes the whole day.
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchText, setSearchText] = useState('');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toCancel, setToCancel] = useState<Appointment | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The slot grid of the day in focus. The dial needs it to know where pegs go.
  const [daySlots, setDaySlots] = useState<DaySlots | null>(null);
  // The visit whose peg is under the mouse.
  const [hoveredStart, setHoveredStart] = useState<string | null>(null);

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

  // This also redraws the page every 30 seconds, which keeps "next visit"
  // and the "now" line in the agenda up to date.
  const nowMinute = useBusinessMinute();
  const now = new Date();
  const today = todayInBusinessTime();

  /* ---------- The day in focus ---------- */
  const focusDate = viewMode === 'date' ? date : today;
  const isToday = focusDate === today;

  useEffect(() => {
    let cancelled = false;

    fetchSlots(focusDate)
      .then((result) => {
        // Ignore an answer that arrives after the owner moved to another date.
        if (!cancelled) setDaySlots(result);
      })
      .catch(() => {
        // Without the slot grid the dial has no pegs; the page still works.
      });

    return () => {
      cancelled = true;
    };
  }, [focusDate]);

  const slotsOfDay = daySlots?.date === focusDate ? daySlots.slots : NO_SLOTS;

  const dayVisits = useMemo(
    () => appointments.filter((visit) => toBusinessDate(visit.startTime) === focusDate),
    [appointments, focusDate],
  );
  const countOf = (status: AppointmentStatus) =>
    dayVisits.filter((visit) => visit.status === status).length;
  const activeVisits = dayVisits.filter((visit) => visit.status !== 'cancelled');

  // "Next" only means something for today.
  const nextVisit = isToday ? findNextVisit(dayVisits, now) : null;
  const nextStart = nextVisit?.startTime ?? null;

  const dialSlots = useMemo(
    () => toScheduleDialSlots(slotsOfDay, dayVisits, nextStart),
    [slotsOfDay, dayVisits, nextStart],
  );

  // Today the dial is a clock. On another day its shadow points at the first visit.
  const firstVisit = activeVisits[0];
  const pointerMinute = isToday
    ? nowMinute
    : firstVisit
      ? minuteOfBusinessDay(firstVisit.startTime)
      : NOON;

  // The three lines of text on the left of the banner.
  let focusLabel = 'On this day';
  let focusHeadline = activeVisits.length > 0 ? countVisits(activeVisits.length) : 'No visits';
  let focusDetail = firstVisit ? `First at ${formatTime(firstVisit.startTime)}` : '';

  if (isToday) {
    focusLabel = nextVisit ? 'Next visit' : 'Today';
    focusHeadline = nextVisit ? formatTime(nextVisit.startTime) : 'No more visits today';
    focusDetail = nextVisit
      ? [nextVisit.customerName, nextVisit.note].filter(Boolean).join(', ')
      : '';
  }

  // While the mouse rests on a peg, the last line names that visit instead.
  const hoveredVisit = hoveredStart
    ? activeVisits.find(
        (visit) => new Date(visit.startTime).getTime() === new Date(hoveredStart).getTime(),
      )
    : undefined;
  if (hoveredVisit) {
    focusDetail = `${formatTime(hoveredVisit.startTime)}, ${hoveredVisit.customerName}`;
  }

  // A time such as "2:30 pm" is set large with a small "pm"; a sentence is set smaller.
  const isClock = isToday && nextVisit !== null;
  const [clock, period] = isClock ? focusHeadline.split(/\s/) : [];

  /* ---------- The agenda ---------- */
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

  const visible = filterAppointments(appointments, { status: statusFilter, searchText });
  const groups = groupByDay(visible);
  const isFiltered = statusFilter !== 'all' || searchText.trim() !== '';

  /** An appointment can only be marked completed once it has started. */
  const hasStarted = (appointment: Appointment) => new Date(appointment.startTime) <= now;

  const nowLine = (
    <p className="now-line">
      <span>Now, {formatTime(now.toISOString())}</span>
    </p>
  );

  return (
    <>
      <section className="today">
        <div className="today-top">
          <h1>Appointments</h1>
          <p className="today-date">
            {isToday ? 'Today, ' : ''}
            {formatDayHeading(focusDate)}
          </p>
        </div>

        <DayDial
          slots={dialSlots}
          slotMinutes={daySlots?.slotMinutes ?? 30}
          pointerMinute={pointerMinute}
          onHover={setHoveredStart}
        />

        <div className="today-next">
          <p className="today-label">{focusLabel}</p>
          <p className={isClock ? 'today-headline is-clock' : 'today-headline'}>
            {isClock ? (
              <>
                {clock}
                <small> {period}</small>
              </>
            ) : (
              focusHeadline
            )}
          </p>
          <p className="today-detail">{focusDetail}</p>
        </div>

        <dl className="today-tally">
          <div>
            <dt>Booked</dt>
            <dd>{countOf('booked')}</dd>
          </div>
          <div>
            <dt>Completed</dt>
            <dd>{countOf('completed')}</dd>
          </div>
          <div>
            <dt>Cancelled</dt>
            <dd>{countOf('cancelled')}</dd>
          </div>
        </dl>
      </section>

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
          <input
            type="date"
            aria-label="Date"
            value={date}
            onChange={(event) => event.target.value && setDate(event.target.value)}
          />
        )}

        <select
          aria-label="Status"
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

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

          // In today's list a line shows where "now" is: before the first
          // appointment that has not started (-1 means all of them have).
          const firstAhead =
            group.date === today
              ? group.appointments.findIndex((appointment) => !hasStarted(appointment))
              : null;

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

              <div className="agenda">
                {group.appointments.map((appointment, index) => {
                  let rowClass = 'appointment-row';
                  if (appointment.status === 'cancelled') rowClass += ' is-cancelled';
                  if (appointment.id === nextVisit?.id) rowClass += ' is-next';

                  return (
                    <Fragment key={appointment.id}>
                      {index === firstAhead && nowLine}

                      <article className={rowClass}>
                        <div className="appointment-time">
                          <strong>{formatTime(appointment.startTime)}</strong>
                          <span>to {formatTime(appointment.endTime)}</span>
                        </div>

                        <div className="appointment-name">
                          <strong>{appointment.customerName}</strong>
                          <a href={`tel:${appointment.customerPhone}`}>
                            {appointment.customerPhone}
                          </a>
                        </div>

                        <p className="appointment-note" title={appointment.note}>
                          {appointment.note}
                        </p>

                        <div className="appointment-meta">
                          <code className="booking-ref">{appointment.bookingCode}</code>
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
                    </Fragment>
                  );
                })}

                {firstAhead === -1 && nowLine}
              </div>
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
