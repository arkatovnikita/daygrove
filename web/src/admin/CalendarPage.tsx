import { useEffect, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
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
import { CancelVisit } from '../appointments/CancelVisit.tsx';
import { appointmentLabel } from '../appointments/split-appointments.ts';
import { useCancelAppointment } from '../appointments/use-cancel-appointment.ts';
import { withNext } from '../auth/safe-next.ts';
import { useAuth } from '../auth/use-auth.ts';
import {
  addDays,
  earliestShownDay,
  formatClinicTime,
  formatDayLabel,
  formatLongDay,
  HISTORY_DAYS,
  isCalendarDate,
  startOfWeek,
  todayInClinic,
  weekdayOf,
} from '../booking/clinic-date.ts';
import { RadioCards } from '../booking/RadioCards.tsx';
import { readId } from '../booking/read-id.ts';
import { visitSummary } from '../booking/visit-summary.ts';
import forms from '../forms/forms.module.css';
import pages from '../pages/pages.module.css';
import styles from './admin.module.css';
import {
  useAllDoctors,
  useDaysOff,
  useDoctorWeek,
  useWorkingHours,
} from './use-calendar.ts';
import { useDayOff } from './use-day-off.ts';
import { WorkingHours } from './WorkingHours.tsx';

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
  const requestedMonday = readMonday(searchParams.get('week'), today);
  const earliest = earliestShownDay(today);
  const isTooOld =
    requestedMonday !== null && addDays(requestedMonday, 6) < earliest;
  const monday = isTooOld ? null : requestedMonday;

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
      {doctor !== null && isTooOld && (
        <p role="alert" className={styles.error}>
          This week is too far back: the calendar shows the last {HISTORY_DAYS}{' '}
          days.{' '}
          <Link to={calendarLink(doctor.id, startOfWeek(today), today)}>
            Show this week
          </Link>
        </p>
      )}
      {doctor !== null && requestedMonday === null && (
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
            {addDays(monday, -1) >= earliest && (
              <Link
                to={calendarLink(doctor.id, addDays(monday, -7), today)}
                className={styles.weekLink}
              >
                ← Previous week
              </Link>
            )}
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
              key={`${doctor.id}:${monday}`}
              doctorId={doctor.id}
              monday={monday}
              today={today}
              visits={visits}
              hours={hours}
              daysOff={daysOff}
            />
          </section>
          {hours.data !== undefined && (
            <WorkingHours
              key={doctor.id}
              doctorId={doctor.id}
              hours={hours.data}
            />
          )}
        </>
      )}
    </>
  );
}

interface WeekViewProps {
  doctorId: number;
  monday: string;
  today: string;
  visits: ReturnType<typeof useDoctorWeek>;
  hours: ReturnType<typeof useWorkingHours>;
  daysOff: ReturnType<typeof useDaysOff>;
}

function visitButtonId(visitId: number): string {
  return `visit-${visitId}`;
}

function WeekView({
  doctorId,
  monday,
  today,
  visits,
  hours,
  daysOff,
}: WeekViewProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailsTitle = useRef<HTMLHeadingElement>(null);

  function select(visitId: number) {
    if (visitId === selectedId) {
      setSelectedId(null);
      return;
    }
    flushSync(() => setSelectedId(visitId));
    detailsTitle.current?.focus();
  }

  function close(visitId: number) {
    flushSync(() => setSelectedId(null));
    document.getElementById(visitButtonId(visitId))?.focus();
  }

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
  const selected = visits.data.find((visit) => visit.id === selectedId) ?? null;

  return (
    <>
      <div className={styles.week}>
        {days.map((date) => (
          <CalendarDay
            key={date}
            doctorId={doctorId}
            date={date}
            today={today}
            visits={visits.data.filter((visit) => visit.date === date)}
            hours={hours.data}
            daysOff={daysOff.data}
            selectedId={selectedId}
            onSelect={select}
          />
        ))}
      </div>
      {selected !== null && (
        <VisitDetails
          key={selected.id}
          visit={selected}
          now={visits.dataUpdatedAt}
          titleRef={detailsTitle}
          onClose={() => close(selected.id)}
        />
      )}
    </>
  );
}

function workingIntervals(
  date: string,
  hours: WorkingInterval[],
): WorkingInterval[] {
  return hours
    .filter((interval) => interval.weekday === weekdayOf(date))
    .toSorted((first, second) =>
      first.startTime.localeCompare(second.startTime),
    );
}

function workingTime(
  isDayOff: boolean,
  intervals: WorkingInterval[],
): string[] {
  if (isDayOff) {
    return ['Day off'];
  }
  if (intervals.length === 0) {
    return ['Not working'];
  }
  return intervals.map(
    (interval) => `${interval.startTime}–${interval.endTime}`,
  );
}

interface CalendarDayProps {
  doctorId: number;
  date: string;
  today: string;
  visits: DoctorAppointment[];
  hours: WorkingInterval[];
  daysOff: DayOff[];
  selectedId: number | null;
  onSelect: (visitId: number) => void;
}

function CalendarDay({
  doctorId,
  date,
  today,
  visits,
  hours,
  daysOff,
  selectedId,
  onSelect,
}: CalendarDayProps) {
  const titleId = `day-${date}`;
  const isToday = date === today;
  const isDayOff = daysOff.some((dayOff) => dayOff.date === date);
  const intervals = workingIntervals(date, hours);
  const canChange = date >= today && (isDayOff || intervals.length > 0);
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
        {workingTime(isDayOff, intervals).map((line) => (
          <span key={line} className={styles.hoursLine}>
            {line}
          </span>
        ))}
      </p>
      {canChange && (
        <DayOffButton doctorId={doctorId} date={date} isDayOff={isDayOff} />
      )}
      {sorted.length === 0 ? (
        <p className={styles.empty}>No visits</p>
      ) : (
        <ul className={styles.visits}>
          {sorted.map((visit) => (
            <CalendarVisit
              key={visit.id}
              visit={visit}
              isSelected={visit.id === selectedId}
              onSelect={onSelect}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

interface DayOffButtonProps {
  doctorId: number;
  date: string;
  isDayOff: boolean;
}

function DayOffButton({ doctorId, date, isDayOff }: DayOffButtonProps) {
  const dayOff = useDayOff(doctorId);
  const label = isDayOff ? 'Remove day off' : 'Make a day off';

  return (
    <>
      <button
        type="button"
        className={`${forms.secondary} ${styles.dayAction}`}
        aria-label={`${label}: ${formatDayLabel(date)}`}
        aria-disabled={dayOff.isPending}
        onClick={() => {
          if (!dayOff.isPending) {
            dayOff.mutate({ date, isDayOff });
          }
        }}
      >
        {dayOff.isPending ? 'Saving…' : label}
      </button>
      {dayOff.isError && (
        <p role="alert" className={styles.dayError}>
          {dayOff.error.message}
        </p>
      )}
    </>
  );
}

interface CalendarVisitProps {
  visit: DoctorAppointment;
  isSelected: boolean;
  onSelect: (visitId: number) => void;
}

function CalendarVisit({ visit, isSelected, onSelect }: CalendarVisitProps) {
  const label = appointmentLabel(visit);
  const className =
    visit.status === 'cancelled'
      ? `${styles.visit} ${styles.cancelled}`
      : styles.visit;

  return (
    <li>
      <button
        id={visitButtonId(visit.id)}
        type="button"
        className={className}
        aria-pressed={isSelected}
        onClick={() => onSelect(visit.id)}
      >
        <span className={styles.time}>
          <time dateTime={visit.startsAt}>{visit.time}</time>–
          <time dateTime={visit.endsAt}>{formatClinicTime(visit.endsAt)}</time>
        </span>
        <span className={styles.service}>{visit.serviceName}</span>
        <span className={styles.client}>{visit.clientName}</span>
        {label !== null && <span className={styles.label}>{label}</span>}
      </button>
    </li>
  );
}

interface VisitDetailsProps {
  visit: DoctorAppointment;
  now: number;
  titleRef: RefObject<HTMLHeadingElement | null>;
  onClose: () => void;
}

function VisitDetails({ visit, now, titleRef, onClose }: VisitDetailsProps) {
  const cancel = useCancelAppointment(['doctor-week']);
  const outcome = useRef<HTMLParagraphElement>(null);
  const label = appointmentLabel(visit);
  const isBooked = visit.status === 'booked';
  const hasStarted = Date.parse(visit.startsAt) <= now;

  useEffect(() => {
    outcome.current?.focus();
  }, [cancel.status]);

  return (
    <section aria-labelledby="visit-details-title" className={styles.details}>
      <h3
        id="visit-details-title"
        ref={titleRef}
        tabIndex={-1}
        className={styles.detailsTitle}
      >
        {visit.serviceName} with {visit.doctorName}
      </h3>
      <p className={styles.detailsLine}>
        {formatLongDay(visit.date)}, {visit.time}–
        {formatClinicTime(visit.endsAt)} London time
      </p>
      <p className={styles.detailsLine}>
        {visit.clientName} ·{' '}
        <a href={`mailto:${visit.clientEmail}`}>{visit.clientEmail}</a>
      </p>
      {label !== null && <p className={styles.detailsLabel}>{label}</p>}
      {cancel.isSuccess && (
        <p ref={outcome} role="status" tabIndex={-1} className={styles.done}>
          Visit cancelled: {visitSummary(cancel.data)}
        </p>
      )}
      {cancel.isError && (
        <p ref={outcome} role="alert" tabIndex={-1} className={styles.failure}>
          {cancel.error.message}
        </p>
      )}
      {isBooked && hasStarted && (
        <p className={styles.detailsNote}>
          This visit has started, so it can no longer be cancelled.
        </p>
      )}
      <div className={styles.detailsActions}>
        {isBooked && !hasStarted && (
          <CancelVisit
            appointment={visit}
            isBusy={cancel.isPending}
            isCancelling={cancel.isPending}
            onCancel={cancel.mutate}
          />
        )}
        <button type="button" className={forms.secondary} onClick={onClose}>
          Close
        </button>
      </div>
    </section>
  );
}
