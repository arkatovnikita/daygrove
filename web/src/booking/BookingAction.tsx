import { Link, useLocation } from 'react-router';
import { withNext } from '../auth/safe-next.ts';
import { useAuth } from '../auth/use-auth.ts';
import forms from '../forms/forms.module.css';
import booking from './booking.module.css';

interface BookingActionProps {
  isBooking: boolean;
  onConfirm: () => void;
}

export function BookingAction({ isBooking, onConfirm }: BookingActionProps) {
  const { user, isPending } = useAuth();
  const location = useLocation();
  const here = `${location.pathname}${location.search}`;

  if (isPending) {
    return null;
  }

  if (user === null) {
    return (
      <p className={booking.note}>
        <Link to={withNext('/login', here)}>Log in</Link> or{' '}
        <Link to={withNext('/register', here)}>sign up</Link> to book this
        visit.
      </p>
    );
  }

  if (user.role !== 'client') {
    return (
      <p className={booking.note}>
        Only clients can book visits. Log out and log in as a client to try it.
      </p>
    );
  }

  return (
    <button
      type="button"
      className={forms.submit}
      disabled={isBooking}
      onClick={onConfirm}
    >
      {isBooking ? 'Booking…' : 'Confirm booking'}
    </button>
  );
}
