import type { DaySlots } from '../api/types';
import { formatTime } from '../utils/format';

interface SlotGridProps {
  day: DaySlots;
  selectedStartTime: string | null;
  onSelect: (startTime: string) => void;
}

const CLOSED_MESSAGES = {
  holiday: 'We are closed on this date for a holiday.',
  closed_day: 'We are closed on this day of the week.',
};

/** The time buttons for one day. Taken or past slots are shown but disabled. */
export function SlotGrid({ day, selectedStartTime, onSelect }: SlotGridProps) {
  if (day.closedReason) {
    return <p className="muted">{CLOSED_MESSAGES[day.closedReason]}</p>;
  }

  const freeCount = day.slots.filter((slot) => slot.available).length;
  if (freeCount === 0) {
    return <p className="muted">No free slots are left on this date. Please try another day.</p>;
  }

  return (
    <>
      <p className="muted">
        {freeCount} free {freeCount === 1 ? 'slot' : 'slots'} · {day.slotMinutes} minutes each
      </p>
      <div className="slot-grid" role="group" aria-label="Choose a time">
        {day.slots.map((slot) => {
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
    </>
  );
}
