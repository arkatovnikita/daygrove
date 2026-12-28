import { Temporal } from 'temporal-polyfill';
import {
  clinicDateOf,
  clinicTimeOf,
  toUtcString,
} from '../availability/slots.js';
import { AppointmentDto } from './appointment.dto.js';
import type { Attendance } from './mark-attendance.dto.js';

export interface AppointmentRow {
  id: number;
  doctorId: number;
  serviceId: number;
  startsAt: Date;
  endsAt: Date;
  status: 'booked' | 'cancelled';
  attendance: Attendance | null;
  doctor: { user: { name: string } | null } | null;
  service: { name: string } | null;
}

export function toAppointmentDto(appointment: AppointmentRow): AppointmentDto {
  if (appointment.doctor?.user == null || appointment.service === null) {
    throw new Error(`Appointment ${appointment.id} has broken links`);
  }

  const startsAt = Temporal.Instant.fromEpochMilliseconds(
    appointment.startsAt.getTime(),
  );

  return {
    id: appointment.id,
    doctorId: appointment.doctorId,
    doctorName: appointment.doctor.user.name,
    serviceId: appointment.serviceId,
    serviceName: appointment.service.name,
    startsAt: toUtcString(appointment.startsAt),
    endsAt: toUtcString(appointment.endsAt),
    date: clinicDateOf(startsAt),
    time: clinicTimeOf(startsAt),
    status: appointment.status,
    attendance: appointment.attendance,
  };
}
