import { Inbox, RefreshCw, Search } from 'lucide-react';
import { Fragment, useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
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
import {
  countByStatus,
  filterAppointments,
  findNextVisit,
  groupByDay,
} from '../utils/appointments';
import { toScheduleDialSlots } from '../utils/dial';
import {
  formatCountdown,
  formatDayHeading,
  formatTime,
  minuteOfBusinessDay,
  relativeDayLabel,
  toBusinessDate,
  todayInBusinessTime,
} from '../utils/format';

type ViewMode = 'upcoming' | 'date';
type StatusFilter = AppointmentStatus | 'all';

const STATUS_TABS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'booked', label: 'Booked' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const SKELETON_ROWS = 4;
const NO_SLOTS: Slot[] = [];
const NOON = 12 * 60;

/** "1 visit", "3 visits". */
const countVisits = (count: number) => `${count} ${count === 1 ? 'visit' : 'visits'}`;

/** True when two ISO texts name the same moment, however each one is written. */
const sameMoment = (a: string, b: string) => new Date(a).getTime() === new Date(b).getTime();

/**
 * The owner's page, in two halves like the booking page.
 *
 * The stage (left) shows one day, today or the date picked in "By date": the
 * dial with a peg for every visit, the next visit in large type and how much
 * of the day is done. The other half lists the appointments along a time line.
 * Pointing at a visit in the list turns the dial's shadow to it.
 */
export function DashboardPage() {
  const { token, logout } = useAuth();

  // What to load from the server.
  const [viewMode, setViewMode] = useState<ViewMode>('upcoming');
  const [date, setDate] = useState(() => todayInBusinessTime());

  // What to show from the loaded list. These filters run in the browser and
  // only change the list; the stage always describes the whole day.
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchText, setSearchText] = useState('');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toCancel, setToCancel] = useState<Appointment | null>(null);
  const [error, setError] = useState<string | null>(null);

  // The slot grid of the day in focus. The dial needs it to know where pegs go.
  const [daySlots, setDaySlots] = useState<DaySlots | null>(null);
  // The start time of the visit being pointed at: its peg on the dial or its card in the list.
  const [pointedStart, setPointedStart] = useState<string | null>(null);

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

  // This also redraws the page every 30 seconds, which keeps "next visit",
  // its countdown and the "now" marker in the list up to date.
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

  const firstVisit = activeVisits[0];
  const pointedVisit = pointedStart
    ? activeVisits.find((visit) => sameMoment(visit.startTime, pointedStart))
    : undefined;

  // The shadow points at the visit being pointed at. Otherwise the dial is a
  // clock today, and on another day it points at the first visit.
  let pointerMinute = NOON;
  if (pointedVisit) pointerMinute = minuteOfBusinessDay(pointedVisit.startTime);
  else if (isToday) pointerMinute = nowMinute;
  else if (firstVisit) pointerMinute = minuteOfBusinessDay(firstVisit.startTime);

  // The stage reads out one visit: the one pointed at, or else the next one.
  const shownVisit = pointedVisit ?? nextVisit;

  let readoutLabel = 'On this day';
  let readoutSentence = activeVisits.length > 0 ? countVisits(activeVisits.length) : 'No visits';
  let readoutNote = firstVisit ? `First at ${formatTime(firstVisit.startTime)}` : '';

  if (isToday) {
    readoutLabel = 'Today';
    readoutSentence = activeVisits.length > 0 ? 'No more visits' : 'No visits yet';
    readoutNote = '';
  }

  if (shownVisit) {
    if (shownVisit.id === nextVisit?.id) {
      const minutesAway = minuteOfBusinessDay(shownVisit.startTime) - nowMinute;
      readoutLabel = `Next visit ${formatCountdown(minutesAway)}`;
    } else {
      readoutLabel = shownVisit.status === 'completed' ? 'Completed visit' : 'Booked visit';
    }
    readoutNote = [shownVisit.customerName, shownVisit.note].filter(Boolean).join(', ');
  }

  // A time such as "2:30 pm" is set large with a small "pm".
  const [clock, period] = shownVisit ? formatTime(shownVisit.startTime).split(/\s/) : [];

  // How much of the day is done: completed visits out of those not cancelled.
  const doneCount = countOf('completed');
  const totalCount = activeVisits.length;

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

  // The tabs show how many appointments each status has, after the search.
  const searched = filterAppointments(appointments, { status: 'all', searchText });
  const counts = countByStatus(searched);
  const visible =
    statusFilter === 'all'
      ? searched
      : searched.filter((appointment) => appointment.status === statusFilter);
  const groups = groupByDay(visible);
  const activeTab = STATUS_TABS.findIndex((tab) => tab.value === statusFilter);
  const isFiltered = statusFilter !== 'all' || searchText.trim() !== '';

  /** An appointment can only be marked completed once it has started. */
  const hasStarted = (appointment: Appointment) => new Date(appointment.startTime) <= now;

  /** Only visits on the stage's day have a peg to point at. */
  const hasPeg = (appointment: Appointment) =>
    appointment.status !== 'cancelled' && toBusinessDate(appointment.startTime) === focusDate;

  const nowMarker = (
    <p className="now-marker">
      <span className="now-dot" aria-hidden />
      Now, {formatTime(now.toISOString())}
    </p>
  );

  return (
    <div className="board">
      <section className="stage">
        <div className="stage-top">
          <p className="stage-business">
            {isToday ? 'Today, ' : ''}
            {formatDayHeading(focusDate)}
          </p>
          <h1>Appointments</h1>
        </div>

        <DayDial
          slots={dialSlots}
          slotMinutes={daySlots?.slotMinutes ?? 30}
          pointerMinute={pointerMinute}
          onHover={setPointedStart}
        />

        <div className="stage-readout">
          <p className="stage-date">{readoutLabel}</p>
          {shownVisit ? (
            <p className="stage-time">
              {clock}
              <small> {period}</small>
            </p>
          ) : (
            <p className="stage-time is-sentence">{readoutSentence}</p>
          )}
          <p className="stage-note">{readoutNote}</p>

          {totalCount > 0 && (
            <div className="day-progress">
              <span className="day-progress-bar" aria-hidden>
                <span style={{ transform: `scaleX(${doneCount / totalCount})` }} />
              </span>
              {doneCount} of {countVisits(totalCount)} done
            </div>
          )}
        </div>
      </section>

      <div className="board-main">
        <div className="toolbar">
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
            className="icon-button"
            aria-label="Refresh"
            title="Refresh"
            disabled={isLoading}
            onClick={() => void loadAppointments()}
          >
            <RefreshCw size={17} className={isLoading ? 'spin' : ''} aria-hidden />
          </button>
        </div>

        {/* The counts are also the status filter. --active tells the CSS which tab the white pill sits under. */}
        <div
          className="status-tabs"
          role="group"
          aria-label="Filter by status"
          style={{ '--active': activeTab } as CSSProperties}
        >
          <span className="status-tabs-pill" aria-hidden />
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              aria-pressed={statusFilter === tab.value}
              onClick={() => setStatusFilter(tab.value)}
            >
              <strong>{counts[tab.value]}</strong>
              {tab.label}
            </button>
          ))}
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

            // In today's list a marker shows where "now" is: before the first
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
                    let cardClass = `visit is-${appointment.status}`;
                    if (appointment.id === nextVisit?.id) cardClass += ' is-next';
                    if (appointment.id === pointedVisit?.id) cardClass += ' is-pointed';

                    // Pointing at a card (mouse or keyboard) turns the dial's shadow to its peg.
                    const point = hasPeg(appointment)
                      ? () => setPointedStart(appointment.startTime)
                      : undefined;
                    const unpoint = point ? () => setPointedStart(null) : undefined;

                    return (
                      <Fragment key={appointment.id}>
                        {index === firstAhead && nowMarker}

                        {/* --i is the card's place in the list: the cards arrive one after another. */}
                        <article
                          className={cardClass}
                          style={{ '--i': index } as CSSProperties}
                          onMouseEnter={point}
                          onMouseLeave={unpoint}
                          onFocus={point}
                          onBlur={unpoint}
                        >
                          <div className="visit-time">
                            <strong>{formatTime(appointment.startTime)}</strong>
                            <span>to {formatTime(appointment.endTime)}</span>
                          </div>

                          <div className="visit-who">
                            <strong>{appointment.customerName}</strong>
                            <span className="visit-contact">
                              <a href={`tel:${appointment.customerPhone}`}>
                                {appointment.customerPhone}
                              </a>
                              <code className="booking-ref">{appointment.bookingCode}</code>
                            </span>
                            {appointment.note && <p className="visit-note">{appointment.note}</p>}
                          </div>

                          {/* The key makes React draw a new badge when the status changes, so it pops in. */}
                          <StatusBadge key={appointment.status} status={appointment.status} />

                          <div className="visit-actions">
                            {appointment.status === 'booked' && (
                              <>
                                {hasStarted(appointment) && (
                                  <button
                                    type="button"
                                    className="button small"
                                    disabled={busyId === appointment.id}
                                    onClick={() =>
                                      void handleStatusChange(appointment, 'completed')
                                    }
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

                  {firstAhead === -1 && nowMarker}
                </div>
              </section>
            );
          })
        )}
      </div>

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
    </div>
  );
}
