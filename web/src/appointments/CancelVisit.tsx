import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Appointment } from '../api/client.ts';
import { formatLongDay } from '../booking/clinic-date.ts';
import forms from '../forms/forms.module.css';
import styles from './cancel-visit.module.css';

interface CancelVisitProps {
  appointment: Appointment;
  isBusy: boolean;
  isCancelling: boolean;
  onCancel: (appointmentId: number) => void;
}

export function CancelVisit({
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
          className={forms.secondary}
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
        className={forms.danger}
        disabled={isBusy}
        onClick={() => onCancel(appointment.id)}
      >
        {isCancelling ? 'Cancelling…' : 'Yes, cancel'}
      </button>
      <button
        ref={keepButton}
        type="button"
        className={forms.secondary}
        disabled={isBusy}
        onClick={keep}
      >
        Keep it
      </button>
    </div>
  );
}
