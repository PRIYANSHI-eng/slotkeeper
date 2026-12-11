import type { BookableDate } from '../api/types';
import { describeDate } from '../utils/format';

interface DatePickerProps {
  dates: BookableDate[];
  selectedDate: string | null;
  onSelect: (date: string) => void;
}

/** Two weeks of date buttons. Days with nothing left to book cannot be picked. */
export function DatePicker({ dates, selectedDate, onSelect }: DatePickerProps) {
  return (
    <div className="date-picker" role="group" aria-label="Choose a date">
      {dates.map(({ date, isOpen }) => {
        const { weekday, day, month } = describeDate(date);
        const isSelected = date === selectedDate;

        return (
          <button
            key={date}
            type="button"
            className={`date-chip${isSelected ? ' selected' : ''}`}
            disabled={!isOpen}
            aria-pressed={isSelected}
            aria-label={`${weekday} ${day} ${month}${isOpen ? '' : ' (closed)'}`}
            onClick={() => onSelect(date)}
          >
            <span className="date-chip-weekday">{weekday}</span>
            <span className="date-chip-day">{day}</span>
            <span className="date-chip-month">{isOpen ? month : 'Closed'}</span>
          </button>
        );
      })}
    </div>
  );
}
