import { useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Link, Navigate } from 'react-router';
import type { Appointment } from '../api/client.ts';
import { withNext } from '../auth/safe-next.ts';
import { useAuth } from '../auth/use-auth.ts';
import { formatLongDay } from '../booking/clinic-date.ts';
import { visitSummary } from '../booking/visit-summary.ts';
import pages from '../pages/pages.module.css';
import styles from './appointments.module.css';
import { appointmentLabel, splitAppointments } from './split-appointments.ts';
import { useCancelAppointment } from './use-cancel-appointment.ts';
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
  const cancel = useCancelAppointment();
  const outcome = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    outcome.current?.focus();
  }, [cancel.status]);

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
      {cancel.isSuccess && (
        <p ref={outcome} role="status" tabIndex={-1} className={styles.done}>
          Visit cancelled: {visitSummary(cancel.data)}
        </p>
      )}
      {cancel.isError && (
        <p ref={outcome} role="alert" tabIndex={-1} className={styles.error}>
          {cancel.error.message}
        </p>
      )}
      <AppointmentSection
        id="upcoming-title"
        title="Upcoming"
        appointments={upcoming}
        action={(appointment) => (
          <CancelVisit
            appointment={appointment}
            isBusy={cancel.isPending}
            isCancelling={
              cancel.isPending && cancel.variables === appointment.id
            }
            onCancel={cancel.mutate}
          />
        )}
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
  action?: (appointment: Appointment) => ReactNode;
}

function AppointmentSection({
  id,
  title,
  appointments,
  empty,
  action,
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
            <AppointmentItem key={appointment.id} appointment={appointment}>
              {action?.(appointment)}
            </AppointmentItem>
          ))}
        </ul>
      )}
    </section>
  );
}

interface AppointmentItemProps {
  appointment: Appointment;
  children?: ReactNode;
}

function AppointmentItem({ appointment, children }: AppointmentItemProps) {
  const label = appointmentLabel(appointment);

  return (
    <li className={styles.item}>
      <span className={styles.service}>{appointment.serviceName}</span>
      {label !== null && <span className={styles.label}>{label}</span>}
      <span className={styles.detail}>{appointment.doctorName}</span>
      <time dateTime={appointment.startsAt} className={styles.detail}>
        {formatLongDay(appointment.date)} at {appointment.time} London time
      </time>
      {children}
    </li>
  );
}

interface CancelVisitProps {
  appointment: Appointment;
  isBusy: boolean;
  isCancelling: boolean;
  onCancel: (appointmentId: number) => void;
}

function CancelVisit({
  appointment,
  isBusy,
  isCancelling,
  onCancel,
}: CancelVisitProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const visit = `${appointment.serviceName} on ${formatLongDay(appointment.date)} at ${appointment.time}`;

  function ask() {
    flushSync(() => setIsConfirming(true));
    keepButton.current?.focus();
  }

  function keep() {
    flushSync(() => setIsConfirming(false));
    cancelButton.current?.focus();
  }

  if (!isConfirming) {
    return (
      <div className={styles.actions}>
        <button
          ref={cancelButton}
          type="button"
          className={styles.secondary}
          aria-label={`Cancel visit: ${visit}`}
          disabled={isBusy}
          onClick={ask}
        >
          Cancel visit
        </button>
      </div>
    );
  }

  return (
    <div
      role="group"
      aria-label={`Cancel ${visit}?`}
      className={styles.actions}
    >
      <span>Cancel this visit?</span>
      <button
        type="button"
        className={styles.danger}
        disabled={isBusy}
        onClick={() => onCancel(appointment.id)}
      >
        {isCancelling ? 'Cancelling…' : 'Yes, cancel'}
      </button>
      <button
        ref={keepButton}
        type="button"
        className={styles.secondary}
        disabled={isBusy}
        onClick={keep}
      >
        Keep it
      </button>
    </div>
  );
}
