import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router';
import type {
  DayOff,
  DoctorAppointment,
  WorkingInterval,
} from '../api/client.ts';
import { appointmentLabel } from '../appointments/split-appointments.ts';
import { withNext } from '../auth/safe-next.ts';
import { useAuth } from '../auth/use-auth.ts';
import {
  addDays,
  formatClinicTime,
  formatDayLabel,
  formatLongDay,
  isCalendarDate,
  startOfWeek,
  todayInClinic,
  weekdayOf,
} from '../booking/clinic-date.ts';
import { RadioCards } from '../booking/RadioCards.tsx';
import { readId } from '../booking/read-id.ts';
import pages from '../pages/pages.module.css';
import styles from './admin.module.css';
import {
  useAllDoctors,
  useDaysOff,
  useDoctorWeek,
  useWorkingHours,
} from './use-calendar.ts';

const DAYS_IN_WEEK = 7;

function readMonday(value: string | null, today: string): string | null {
  if (value === null) {
    return startOfWeek(today);
  }
  return isCalendarDate(value) ? startOfWeek(value) : null;
}

function calendarLink(doctorId: number, monday: string, today: string) {
  const query = new URLSearchParams({ doctorId: String(doctorId) });
  if (monday !== startOfWeek(today)) {
    query.set('week', monday);
  }
  return `/calendar?${query}`;
}

export function CalendarPage() {
  const { user, isPending } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isAdmin = user?.role === 'admin';
  const today = todayInClinic();
  const monday = readMonday(searchParams.get('week'), today);

  const doctors = useAllDoctors(isAdmin);
  const doctorId = readId(searchParams.get('doctorId'));
  const doctor =
    doctors.data?.find((candidate) => candidate.id === doctorId) ?? null;
  const shown = doctor !== null && monday !== null ? doctor.id : null;
  const visits = useDoctorWeek(
    shown !== null && monday !== null ? { doctorId: shown, monday } : null,
  );
  const hours = useWorkingHours(shown);
  const daysOff = useDaysOff(shown);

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

  if (!isAdmin) {
    return (
      <>
        <h1 className={pages.title}>Calendar</h1>
        <p className={styles.note}>
          Only the clinic admin can see the calendar. Log out and log in as the
          admin to see it.
        </p>
      </>
    );
  }

  function chooseDoctor(id: number) {
    void navigate(calendarLink(id, monday ?? startOfWeek(today), today));
  }

  return (
    <>
      <h1 className={pages.title}>Calendar</h1>
      {doctors.isPending && <p role="status">Loading doctors…</p>}
      {doctors.error !== null && (
        <p role="alert" className={styles.error}>
          Could not load doctors: {doctors.error.message}
        </p>
      )}
      {doctors.data !== undefined && (
        <RadioCards
          name="doctor"
          legend="Doctor"
          options={doctors.data.map((candidate) => ({
            id: candidate.id,
            title: candidate.name,
            details: [candidate.specialty],
          }))}
          selectedId={doctor === null ? null : doctor.id}
          onSelect={chooseDoctor}
        />
      )}
      {doctors.data !== undefined &&
        searchParams.has('doctorId') &&
        doctor === null && (
          <p role="alert" className={styles.error}>
            This doctor is not in the list. Please choose one above.
          </p>
        )}
      {doctor !== null && monday === null && (
        <p role="alert" className={styles.error}>
          This date does not exist.{' '}
          <Link to={calendarLink(doctor.id, startOfWeek(today), today)}>
            Show this week
          </Link>
        </p>
      )}
      {doctor !== null && monday !== null && (
        <>
          <nav aria-label="Weeks" className={styles.weekNav}>
            <Link
              to={calendarLink(doctor.id, addDays(monday, -7), today)}
              className={styles.weekLink}
            >
              ← Previous week
            </Link>
            <Link
              to={calendarLink(doctor.id, startOfWeek(today), today)}
              className={styles.weekLink}
              aria-current={monday === startOfWeek(today) ? 'date' : undefined}
            >
              This week
            </Link>
            <Link
              to={calendarLink(doctor.id, addDays(monday, 7), today)}
              className={styles.weekLink}
            >
              Next week →
            </Link>
          </nav>
          <section aria-labelledby="week-title">
            <h2 id="week-title" className={styles.weekTitle}>
              Week of {formatLongDay(monday)}
            </h2>
            <p className={styles.timeZone}>Times are in London time.</p>
            <WeekView
              monday={monday}
              today={today}
              visits={visits}
              hours={hours}
              daysOff={daysOff}
            />
          </section>
        </>
      )}
    </>
  );
}

interface WeekViewProps {
  monday: string;
  today: string;
  visits: ReturnType<typeof useDoctorWeek>;
  hours: ReturnType<typeof useWorkingHours>;
  daysOff: ReturnType<typeof useDaysOff>;
}

function WeekView({ monday, today, visits, hours, daysOff }: WeekViewProps) {
  if (visits.isError || hours.isError || daysOff.isError) {
    const error = visits.error ?? hours.error ?? daysOff.error;
    return (
      <p role="alert" className={styles.error}>
        Could not load the week: {error?.message}
      </p>
    );
  }

  if (visits.isPending || hours.isPending || daysOff.isPending) {
    return <p role="status">Loading the week…</p>;
  }

  const days = Array.from({ length: DAYS_IN_WEEK }, (_, offset) =>
    addDays(monday, offset),
  );

  return (
    <div className={styles.week}>
      {days.map((date) => (
        <CalendarDay
          key={date}
          date={date}
          isToday={date === today}
          visits={visits.data.filter((visit) => visit.date === date)}
          hours={hours.data}
          daysOff={daysOff.data}
        />
      ))}
    </div>
  );
}

function workingTime(
  date: string,
  hours: WorkingInterval[],
  daysOff: DayOff[],
): string[] {
  if (daysOff.some((dayOff) => dayOff.date === date)) {
    return ['Day off'];
  }
  const intervals = hours
    .filter((interval) => interval.weekday === weekdayOf(date))
    .toSorted((first, second) =>
      first.startTime.localeCompare(second.startTime),
    );
  if (intervals.length === 0) {
    return ['Not working'];
  }
  return intervals.map(
    (interval) => `${interval.startTime}–${interval.endTime}`,
  );
}

interface CalendarDayProps {
  date: string;
  isToday: boolean;
  visits: DoctorAppointment[];
  hours: WorkingInterval[];
  daysOff: DayOff[];
}

function CalendarDay({
  date,
  isToday,
  visits,
  hours,
  daysOff,
}: CalendarDayProps) {
  const titleId = `day-${date}`;
  const sorted = visits.toSorted(
    (first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt),
  );

  return (
    <section
      aria-labelledby={titleId}
      className={isToday ? `${styles.day} ${styles.today}` : styles.day}
    >
      <h3 id={titleId} className={styles.dayTitle}>
        {formatDayLabel(date)}
        {isToday && (
          <>
            {' '}
            <span className={styles.todayMark}>· Today</span>
          </>
        )}
      </h3>
      <p className={styles.hours}>
        {workingTime(date, hours, daysOff).map((line) => (
          <span key={line} className={styles.hoursLine}>
            {line}
          </span>
        ))}
      </p>
      {sorted.length === 0 ? (
        <p className={styles.empty}>No visits</p>
      ) : (
        <ul className={styles.visits}>
          {sorted.map((visit) => (
            <CalendarVisit key={visit.id} visit={visit} />
          ))}
        </ul>
      )}
    </section>
  );
}

function CalendarVisit({ visit }: { visit: DoctorAppointment }) {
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
      <span className={styles.client}>{visit.clientName}</span>
      {label !== null && <span className={styles.label}>{label}</span>}
    </li>
  );
}
