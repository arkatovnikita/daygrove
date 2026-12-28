import type { Appointment } from '../api/client.ts';

interface SplitAppointments {
  upcoming: Appointment[];
  earlier: Appointment[];
}

function startTime(appointment: Appointment): number {
  return Date.parse(appointment.startsAt);
}

export function splitAppointments(
  appointments: Appointment[],
  now: number,
): SplitAppointments {
  const isUpcoming = (appointment: Appointment) =>
    appointment.status === 'booked' && startTime(appointment) > now;

  return {
    upcoming: appointments
      .filter(isUpcoming)
      .toSorted((first, second) => startTime(first) - startTime(second)),
    earlier: appointments
      .filter((appointment) => !isUpcoming(appointment))
      .toSorted((first, second) => startTime(second) - startTime(first)),
  };
}

export function appointmentLabel(appointment: Appointment): string | null {
  if (appointment.status === 'cancelled') {
    return 'Cancelled';
  }
  if (appointment.attendance === 'attended') {
    return 'Attended';
  }
  if (appointment.attendance === 'no_show') {
    return 'Missed';
  }
  return null;
}
