import { useEffect, useRef } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import type { Attendance, DoctorAppointment } from '../api/client.ts';
import { withNext } from '../auth/safe-next.ts';
import { useAuth } from '../auth/use-auth.ts';
import {
  addDays,
  earliestShownDay,
  formatClinicTime,
  formatLongDay,
  HISTORY_DAYS,
  isCalendarDate,
  todayInClinic,
} from '../booking/clinic-date.ts';
import pages from '../pages/pages.module.css';
import styles from './doctor.module.css';
import { useDoctorDay } from './use-doctor-day.ts';
import { useMarkAttendance } from './use-mark-attendance.ts';

const ATTENDANCE_CHOICES = [
  { value: 'attended', label: 'Attended' },
  { value: 'no_show', label: 'Missed' },
] as const;

function readDate(value: string | null, today: string): string | null {
  if (value === null) {
    return today;
  }
  return isCalendarDate(value) ? value : null;
}

export function DoctorDayPage() {
  const { user, isPending } = useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const today = todayInClinic();
  const date = readDate(searchParams.get('date'), today);
  const earliest = earliestShownDay(today);
  const isTooOld = date !== null && date < earliest;
  const userId = user?.role === 'doctor' ? user.id : null;
  const day = useDoctorDay(
    userId !== null && date !== null && !isTooOld ? { userId, date } : null,
  );

  if (isPending) {
    return null;
  }

  if (user === null) {
    return (
      <Navigate
        to={withNext('/login', `${location.pathname}${location.search}`)}
        replace
      />
    );
  }

  return (
    <>
      <h1 className={pages.title}>My day</h1>
      {userId === null ? (
        <p className={styles.note}>
          Only doctors have a day plan here. Log out and log in as a doctor to
          see it.
        </p>
      ) : date === null ? (
        <p role="alert" className={styles.error}>
          This date does not exist. <Link to="/my-day">Show today</Link>
        </p>
      ) : isTooOld ? (
        <p role="alert" className={styles.error}>
          This day is too far back: the day plan shows the last {HISTORY_DAYS}{' '}
          days. <Link to="/my-day">Show today</Link>
        </p>
      ) : (
        <DayView date={date} today={today} earliest={earliest} query={day} />
      )}
    </>
  );
}

function dayLink(date: string, today: string): string {
  return date === today ? '/my-day' : `/my-day?date=${date}`;
}

interface DayViewProps {
  date: string;
  today: string;
  earliest: string;
  query: ReturnType<typeof useDoctorDay>;
}

function DayView({ date, today, earliest, query }: DayViewProps) {
  const mark = useMarkAttendance();
  const failure = useRef<HTMLParagraphElement>(null);
  const markedHere = mark.variables?.visit.date === date;

  useEffect(() => {
    failure.current?.focus();
  }, [mark.isError]);

  return (
    <>
      <nav aria-label="Days" className={styles.dayNav}>
        {addDays(date, -1) >= earliest && (
          <Link
            to={dayLink(addDays(date, -1), today)}
            className={styles.dayLink}
          >
            ← Previous day
          </Link>
        )}
        <Link
          to="/my-day"
          className={styles.dayLink}
          aria-current={date === today ? 'date' : undefined}
        >
          Today
        </Link>
        <Link to={dayLink(addDays(date, 1), today)} className={styles.dayLink}>
          Next day →
        </Link>
      </nav>
      <section aria-labelledby="day-title">
        <h2 id="day-title" className={styles.day}>
          {formatLongDay(date)}
        </h2>
        <p className={styles.timeZone}>Times are in London time.</p>
        {markedHere && mark.isSuccess && (
          <p role="status" className={styles.done}>
            Marked {mark.variables.visit.clientName} at{' '}
            {mark.variables.visit.time} as{' '}
            {mark.variables.attendance === 'attended' ? 'attended' : 'missed'}.
          </p>
        )}
        {markedHere && mark.isError && (
          <p
            ref={failure}
            role="alert"
            tabIndex={-1}
            className={styles.failure}
          >
            {mark.error.message}
          </p>
        )}
        <DayList
          date={date}
          query={query}
          isBusy={mark.isPending}
          onMark={mark.mutate}
        />
      </section>
    </>
  );
}

interface MarkRequest {
  visit: DoctorAppointment;
  attendance: Attendance;
}

interface DayListProps {
  date: string;
  query: ReturnType<typeof useDoctorDay>;
  isBusy: boolean;
  onMark: (request: MarkRequest) => void;
}

function DayList({ date, query, isBusy, onMark }: DayListProps) {
  if (query.isPending) {
    return <p role="status">Loading your day…</p>;
  }

  if (query.error !== null) {
    return (
      <p role="alert" className={styles.error}>
        Could not load your day: {query.error.message}
      </p>
    );
  }

  if (query.data.length === 0) {
    return <p className={styles.note}>No visits on {formatLongDay(date)}.</p>;
  }

  const visits = query.data.toSorted(
    (first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt),
  );

  return (
    <ul className={styles.list}>
      {visits.map((visit) => (
        <DayVisit
          key={visit.id}
          visit={visit}
          now={query.dataUpdatedAt}
          isBusy={isBusy}
          onMark={onMark}
        />
      ))}
    </ul>
  );
}

interface DayVisitProps {
  visit: DoctorAppointment;
  now: number;
  isBusy: boolean;
  onMark: (request: MarkRequest) => void;
}

function DayVisit({ visit, now, isBusy, onMark }: DayVisitProps) {
  const isCancelled = visit.status === 'cancelled';
  const hasStarted = Date.parse(visit.startsAt) <= now;
  const className = isCancelled
    ? `${styles.visit} ${styles.cancelled}`
    : styles.visit;

  return (
    <li className={className}>
      <span className={styles.time}>
        <time dateTime={visit.startsAt}>{visit.time}</time>–
        <time dateTime={visit.endsAt}>{formatClinicTime(visit.endsAt)}</time>
      </span>
      <span className={styles.heading}>
        <span className={styles.service}>{visit.serviceName}</span>
        {isCancelled && <span className={styles.label}>Cancelled</span>}
      </span>
      <span className={styles.client}>
        {visit.clientName} ·{' '}
        <a href={`mailto:${visit.clientEmail}`}>{visit.clientEmail}</a>
      </span>
      {!isCancelled &&
        (hasStarted ? (
          <AttendanceChoice visit={visit} isBusy={isBusy} onMark={onMark} />
        ) : (
          <p className={styles.waiting}>
            You can mark attendance from {visit.time}.
          </p>
        ))}
    </li>
  );
}

interface AttendanceChoiceProps {
  visit: DoctorAppointment;
  isBusy: boolean;
  onMark: (request: MarkRequest) => void;
}

function AttendanceChoice({ visit, isBusy, onMark }: AttendanceChoiceProps) {
  return (
    <div
      role="group"
      aria-label={`Attendance for ${visit.clientName} at ${visit.time}`}
      className={styles.attendance}
    >
      {ATTENDANCE_CHOICES.map((choice) => (
        <button
          key={choice.value}
          type="button"
          className={styles.choice}
          aria-pressed={visit.attendance === choice.value}
          aria-disabled={isBusy}
          onClick={() => {
            if (!isBusy && visit.attendance !== choice.value) {
              onMark({ visit, attendance: choice.value });
            }
          }}
        >
          {choice.label}
        </button>
      ))}
    </div>
  );
}
