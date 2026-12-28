import type { Appointment } from '../api/client.ts';
import { appointmentLabel, splitAppointments } from './split-appointments.ts';

const now = Date.parse('2026-12-28T12:00:00Z');

function visit(
  id: number,
  startsAt: string,
  changes: Partial<Appointment> = {},
) {
  return {
    id,
    doctorId: 1,
    doctorName: 'Dr. Olivia Brown',
    serviceId: 1,
    serviceName: 'Consultation',
    startsAt,
    endsAt: startsAt,
    date: startsAt.slice(0, 10),
    time: startsAt.slice(11, 16),
    status: 'booked',
    attendance: null,
    ...changes,
  } satisfies Appointment;
}

const ids = (appointments: Appointment[]) =>
  appointments.map((appointment) => appointment.id);

describe('splitAppointments', () => {
  it('keeps booked visits that have not started as upcoming, soonest first', () => {
    const { upcoming } = splitAppointments(
      [visit(2, '2027-01-05T10:00:00Z'), visit(1, '2026-12-28T12:15:00Z')],
      now,
    );

    expect(ids(upcoming)).toEqual([1, 2]);
  });

  it('moves a visit that starts right now out of upcoming', () => {
    const { upcoming, earlier } = splitAppointments(
      [visit(1, '2026-12-28T12:00:00Z')],
      now,
    );

    expect(upcoming).toEqual([]);
    expect(ids(earlier)).toEqual([1]);
  });

  it('puts past and cancelled visits together, latest first', () => {
    const { upcoming, earlier } = splitAppointments(
      [
        visit(1, '2026-12-14T09:00:00Z'),
        visit(2, '2027-01-02T09:00:00Z', { status: 'cancelled' }),
        visit(3, '2026-12-21T09:00:00Z'),
      ],
      now,
    );

    expect(upcoming).toEqual([]);
    expect(ids(earlier)).toEqual([2, 3, 1]);
  });
});

describe('appointmentLabel', () => {
  it.each([
    [{ status: 'cancelled' }, 'Cancelled'],
    [{ attendance: 'attended' }, 'Attended'],
    [{ attendance: 'no_show' }, 'Missed'],
    [{}, null],
  ] as const)('labels %o as %s', (changes, label) => {
    expect(appointmentLabel(visit(1, '2026-12-21T09:00:00Z', changes))).toBe(
      label,
    );
  });
});
