import { useMemo } from 'react';
import type { DayHours } from '../api/types';
import { toPreviewDialSlots } from '../utils/dial';
import { WEEKDAY_NAMES, formatClockTime } from '../utils/format';
import { toMinutes } from '../utils/schedule';
import { DayDial } from './DayDial';

interface HoursPreviewProps {
  businessName: string;
  slotMinutes: number;
  weeklyHours: DayHours[];
  /** The weekday being previewed: 0 is Sunday. */
  day: number;
  onPickDay: (day: number) => void;
}

const NOON = 12 * 60;

/**
 * The stage on the Settings page: what one weekday looks like to a customer
 * with the hours and slot length that are in the form right now. It changes
 * while the owner types, before anything is saved.
 */
export function HoursPreview({
  businessName,
  slotMinutes,
  weeklyHours,
  day,
  onPickDay,
}: HoursPreviewProps) {
  const hours = weeklyHours.find((entry) => entry.day === day) ?? weeklyHours[0];
  const { isOpen, openTime, closeTime } = hours;

  // A closed day has no pegs.
  const slots = useMemo(
    () => (isOpen ? toPreviewDialSlots(openTime, closeTime, slotMinutes) : []),
    [isOpen, openTime, closeTime, slotMinutes],
  );

  // The dial's shadow points at opening time.
  const pointerMinute = slots.length > 0 ? toMinutes(openTime) : NOON;

  let note = `${formatClockTime(openTime)} to ${formatClockTime(closeTime)}, ${slotMinutes} minutes each`;
  if (!isOpen) note = 'Customers cannot book on this day.';
  else if (slots.length === 0) note = 'No slot fits between these times.';

  return (
    <section className="stage">
      <div className="stage-top">
        <p className="stage-business">{businessName || 'Your business'}</p>
        <h1>Settings</h1>

        <div className="week-strip" role="group" aria-label="Day to preview">
          {weeklyHours.map((entry) => (
            <button
              key={entry.day}
              type="button"
              className={entry.isOpen ? '' : 'is-closed'}
              aria-pressed={entry.day === day}
              aria-label={WEEKDAY_NAMES[entry.day]}
              onClick={() => onPickDay(entry.day)}
            >
              {WEEKDAY_NAMES[entry.day].slice(0, 3)}
            </button>
          ))}
        </div>
      </div>

      <DayDial slots={slots} slotMinutes={slotMinutes} pointerMinute={pointerMinute} />

      <div className="stage-readout">
        <p className="stage-date">{WEEKDAY_NAMES[hours.day]}</p>
        {isOpen ? (
          <p className="stage-time">
            {slots.length}
            <small> {slots.length === 1 ? 'slot' : 'slots'}</small>
          </p>
        ) : (
          <p className="stage-time is-sentence">Closed</p>
        )}
        <p className="stage-note">{note}</p>
      </div>
    </section>
  );
}
