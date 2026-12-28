import { Link, Navigate, useLocation, useSearchParams } from 'react-router';
import type { DoctorAppointment } from '../api/client.ts';
import { appointmentLabel } from '../appointments/split-appointments.ts';
import { withNext } from '../auth/safe-next.ts';
import { useAuth } from '../auth/use-auth.ts';
import {
  addDays,
  formatClinicTime,
  formatLongDay,
  isCalendarDate,
  todayInClinic,
} from '../booking/clinic-date.ts';
import pages from '../pages/pages.module.css';
import styles from './doctor.module.css';
import { useDoctorDay } from './use-doctor-day.ts';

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
  const userId = user?.role === 'doctor' ? user.id : null;
  const day = useDoctorDay(
    userId !== null && date !== null ? { userId, date } : null,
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
      ) : (
        <DayView date={date} today={today} query={day} />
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
  query: ReturnType<typeof useDoctorDay>;
}

function DayView({ date, today, query }: DayViewProps) {
  return (
    <>
      <nav aria-label="Days" className={styles.dayNav}>
        <Link to={dayLink(addDays(date, -1), today)} className={styles.dayLink}>
          ← Previous day
        </Link>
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
        <DayList date={date} query={query} />
      </section>
    </>
  );
}

interface DayListProps {
  date: string;
  query: ReturnType<typeof useDoctorDay>;
}

function DayList({ date, query }: DayListProps) {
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
        <DayVisit key={visit.id} visit={visit} />
      ))}
    </ul>
  );
}

function DayVisit({ visit }: { visit: DoctorAppointment }) {
  const label = appointmentLabel(visit);
  const className =
    visit.status === 'cancelled'
      ? `${styles.visit} ${styles.cancelled}`
      : styles.visit;

  return (
    <li className={className}>
      <span className={styles.time}>
        <time dateTime={visit.startsAt}>{visit.time}</time>–
        <time dateTime={visit.endsAt}>{formatClinicTime(visit.endsAt)}</time>
      </span>
      <span className={styles.service}>{visit.serviceName}</span>
      {label !== null && <span className={styles.label}>{label}</span>}
      <span className={styles.client}>
        {visit.clientName} ·{' '}
        <a href={`mailto:${visit.clientEmail}`}>{visit.clientEmail}</a>
      </span>
    </li>
  );
}
