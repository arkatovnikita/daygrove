import { Link, Navigate, useLocation } from 'react-router';
import type { Appointment } from '../api/client.ts';
import styles from '../pages/pages.module.css';
import booking from './booking.module.css';
import { visitSummary } from './visit-summary.ts';

function isAppointment(value: unknown): value is Appointment {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    'serviceName' in value &&
    'doctorName' in value &&
    'date' in value &&
    'time' in value
  );
}

export function BookedPage() {
  const { state } = useLocation();

  if (!isAppointment(state)) {
    return <Navigate to="/book" replace />;
  }

  return (
    <>
      <h1 className={styles.title}>You're booked</h1>
      <p className={booking.summary}>{visitSummary(state)}</p>
      <p className={booking.note}>
        This is a demo, so no real appointment was made.
      </p>
      <p className={booking.links}>
        <Link to="/appointments">See my appointments</Link>
        <Link to="/book">Book another visit</Link>
      </p>
    </>
  );
}
