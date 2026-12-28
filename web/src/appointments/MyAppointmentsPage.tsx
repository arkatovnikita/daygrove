import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router';
import type { Appointment } from '../api/client.ts';
import { withNext } from '../auth/safe-next.ts';
import { useAuth } from '../auth/use-auth.ts';
import { formatLongDay } from '../booking/clinic-date.ts';
import pages from '../pages/pages.module.css';
import styles from './appointments.module.css';
import { appointmentLabel, splitAppointments } from './split-appointments.ts';
import { useMyAppointments } from './use-my-appointments.ts';

export function MyAppointmentsPage() {
  const { user, isPending } = useAuth();
  const clientId = user?.role === 'client' ? user.id : null;
  const appointments = useMyAppointments(clientId);

  if (isPending) {
    return null;
  }

  if (user === null) {
    return <Navigate to={withNext('/login', '/appointments')} replace />;
  }

  return (
    <>
      <h1 className={pages.title}>My appointments</h1>
      {clientId === null ? (
        <p className={styles.note}>
          Only clients have appointments here. Log out and log in as a client to
          see them.
        </p>
      ) : (
        <AppointmentLists query={appointments} />
      )}
    </>
  );
}

interface AppointmentListsProps {
  query: ReturnType<typeof useMyAppointments>;
}

function AppointmentLists({ query }: AppointmentListsProps) {
  if (query.isPending) {
    return <p role="status">Loading your appointments…</p>;
  }

  if (query.error !== null) {
    return (
      <p role="alert" className={styles.error}>
        Could not load your appointments: {query.error.message}
      </p>
    );
  }

  const { upcoming, earlier } = splitAppointments(
    query.data,
    query.dataUpdatedAt,
  );

  return (
    <>
      <AppointmentSection
        id="upcoming-title"
        title="Upcoming"
        appointments={upcoming}
        empty={
          <>
            You have no upcoming visits. <Link to="/book">Book a visit</Link>
          </>
        }
      />
      <AppointmentSection
        id="earlier-title"
        title="Past and cancelled"
        appointments={earlier}
        empty="No past or cancelled visits yet."
      />
    </>
  );
}

interface AppointmentSectionProps {
  id: string;
  title: string;
  appointments: Appointment[];
  empty: ReactNode;
}

function AppointmentSection({
  id,
  title,
  appointments,
  empty,
}: AppointmentSectionProps) {
  return (
    <section aria-labelledby={id} className={styles.section}>
      <h2 id={id} className={styles.heading}>
        {title}
      </h2>
      {appointments.length === 0 ? (
        <p className={styles.note}>{empty}</p>
      ) : (
        <ul className={styles.list}>
          {appointments.map((appointment) => (
            <AppointmentItem key={appointment.id} appointment={appointment} />
          ))}
        </ul>
      )}
    </section>
  );
}

function AppointmentItem({ appointment }: { appointment: Appointment }) {
  const label = appointmentLabel(appointment);

  return (
    <li className={styles.item}>
      <span className={styles.service}>{appointment.serviceName}</span>
      {label !== null && <span className={styles.label}>{label}</span>}
      <span className={styles.detail}>{appointment.doctorName}</span>
      <time dateTime={appointment.startsAt} className={styles.detail}>
        {formatLongDay(appointment.date)} at {appointment.time} London time
      </time>
    </li>
  );
}
