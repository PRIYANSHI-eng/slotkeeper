import { CalendarX, Sun, Sunrise, Sunset } from 'lucide-react';
import type { DaySlots } from '../api/types';
import { formatTime, getDayPart, type DayPart } from '../utils/format';
import { EmptyState } from './EmptyState';

interface SlotGridProps {
  day: DaySlots;
  selectedStartTime: string | null;
  onSelect: (startTime: string) => void;
}

const CLOSED_MESSAGES = {
  holiday: 'We are closed on this date for a holiday.',
  closed_day: 'We are closed on this day of the week.',
};

/** Slots are grouped by part of the day, which is easier to scan than one long list. */
const DAY_PARTS: { key: DayPart; label: string; Icon: typeof Sun }[] = [
  { key: 'morning', label: 'Morning', Icon: Sunrise },
  { key: 'afternoon', label: 'Afternoon', Icon: Sun },
  { key: 'evening', label: 'Evening', Icon: Sunset },
];

/** The time buttons for one day. Taken or past slots are shown but disabled. */
export function SlotGrid({ day, selectedStartTime, onSelect }: SlotGridProps) {
  if (day.closedReason) {
    return (
      <EmptyState icon={CalendarX} title="Closed">
        {CLOSED_MESSAGES[day.closedReason]}
      </EmptyState>
    );
  }

  const freeCount = day.slots.filter((slot) => slot.available).length;
  if (freeCount === 0) {
    return (
      <EmptyState icon={CalendarX} title="Fully booked">
        No free slots are left on this date. Please try another day.
      </EmptyState>
    );
  }

  const groups = DAY_PARTS.map((part) => ({
    ...part,
    slots: day.slots.filter((slot) => getDayPart(slot.startTime) === part.key),
  })).filter((group) => group.slots.length > 0);

  return (
    <>
      <div className="slot-summary">
        <span>
          {freeCount} free {freeCount === 1 ? 'slot' : 'slots'} · {day.slotMinutes} minutes each
        </span>
        <ul className="legend" aria-hidden>
          <li>
            <span className="legend-dot" /> Free
          </li>
          <li>
            <span className="legend-dot selected" /> Selected
          </li>
          <li>
            <span className="legend-dot taken" /> Taken
          </li>
        </ul>
      </div>

      {groups.map(({ key, label, Icon, slots }) => (
        <div key={key} className="slot-group" role="group" aria-label={label}>
          <div className="slot-group-header">
            <Icon size={16} aria-hidden />
            {label}
            <span className="slot-group-count">
              {slots.filter((slot) => slot.available).length} of {slots.length} free
            </span>
          </div>

          <div className="slot-grid">
            {slots.map((slot) => {
              const isSelected = slot.startTime === selectedStartTime;

              return (
                <button
                  key={slot.startTime}
                  type="button"
                  className={`slot${isSelected ? ' selected' : ''}`}
                  disabled={!slot.available}
                  aria-pressed={isSelected}
                  onClick={() => onSelect(slot.startTime)}
                >
                  {formatTime(slot.startTime)}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </>
  );
}
