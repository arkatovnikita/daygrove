import { useState } from 'react';
import styles from './booking.module.css';
import {
  addDays,
  BOOKING_HORIZON_DAYS,
  daysBetween,
  formatDayLabel,
} from './clinic-date.ts';
import { RadioCards } from './RadioCards.tsx';

const DAYS_IN_WEEK = 7;
const LAST_WEEK = Math.floor(BOOKING_HORIZON_DAYS / DAYS_IN_WEEK);

interface DayPickerProps {
  today: string;
  selectedDate: string | null;
  onSelect: (date: string) => void;
}

function weekOf(today: string, date: string | null): number {
  if (date === null) {
    return 0;
  }
  return Math.floor(daysBetween(today, date) / DAYS_IN_WEEK);
}

export function DayPicker({ today, selectedDate, onSelect }: DayPickerProps) {
  const [week, setWeek] = useState(() => weekOf(today, selectedDate));
  const [weekShownFor, setWeekShownFor] = useState(selectedDate);

  if (selectedDate !== weekShownFor) {
    setWeekShownFor(selectedDate);
    if (selectedDate !== null) {
      setWeek(weekOf(today, selectedDate));
    }
  }

  const firstDay = week * DAYS_IN_WEEK;
  const days = Array.from({ length: DAYS_IN_WEEK }, (_, index) => {
    const offset = firstDay + index;
    const date = addDays(today, offset);
    return {
      id: date,
      title: formatDayLabel(date),
      details: offset === 0 ? ['Today'] : [],
    };
  });

  return (
    <RadioCards
      name="day"
      legend="3. Choose a day"
      options={days}
      selectedId={selectedDate}
      onSelect={onSelect}
      compact
      header={
        <div className={styles.weekNav}>
          <button
            type="button"
            className={styles.weekButton}
            disabled={week === 0}
            onClick={() => setWeek(week - 1)}
          >
            ← Earlier days
          </button>
          <button
            type="button"
            className={styles.weekButton}
            disabled={week === LAST_WEEK}
            onClick={() => setWeek(week + 1)}
          >
            Later days →
          </button>
        </div>
      }
    />
  );
}
