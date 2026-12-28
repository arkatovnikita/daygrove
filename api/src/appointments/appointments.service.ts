import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Temporal } from 'temporal-polyfill';
import type { AuthUser } from '../auth/auth-user.js';
import { Clock } from '../clock/clock.js';
import { AvailabilityService } from '../availability/availability.service.js';
import { fitsWorkingHours } from '../availability/fits-working-hours.js';
import { clinicDateOf } from '../availability/slots.js';
import {
  isExclusionViolation,
  violatedConstraint,
} from '../prisma/database-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  lockClientSchedule,
  lockDoctorSchedule,
} from '../prisma/schedule-locks.js';
import { toAppointmentDto } from './appointment-mapper.js';
import { AppointmentDto } from './appointment.dto.js';
import { CreateAppointmentDto } from './create-appointment.dto.js';
import type { Attendance } from './mark-attendance.dto.js';

const CLIENT_OVERLAP_CONSTRAINT = 'appointments_client_no_overlap';
export const MAX_UPCOMING_APPOINTMENTS = 3;

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly availabilityService: AvailabilityService,
  ) {}

  async book(
    clientId: number,
    createAppointmentDto: CreateAppointmentDto,
  ): Promise<AppointmentDto> {
    const { doctorId, serviceId } = createAppointmentDto;
    const startsAt = this.parseStart(createAppointmentDto.startsAt);

    const slots = await this.availabilityService.workingSlots(
      doctorId,
      serviceId,
      clinicDateOf(startsAt),
    );
    const slot = slots.find(
      (candidate) =>
        Temporal.Instant.compare(
          Temporal.Instant.from(candidate.startsAt),
          startsAt,
        ) === 0,
    );
    if (slot === undefined) {
      throw new BadRequestException('This time is not offered for booking');
    }

    let appointmentId: number;
    try {
      appointmentId = await this.prisma.db.transaction(async (tx) => {
        await lockDoctorSchedule(tx, doctorId);
        await lockClientSchedule(tx, clientId);

        const dayOff = await tx.orm.public.DayOff.first({
          doctorId,
          date: clinicDateOf(startsAt),
        });
        const workingHours = await tx.orm.public.WorkingHours.where({
          doctorId,
        }).all();
        if (
          dayOff !== null ||
          !fitsWorkingHours(
            new Date(slot.startsAt),
            new Date(slot.endsAt),
            workingHours,
          )
        ) {
          throw new BadRequestException('This time is not offered for booking');
        }

        const now = this.clock.nowAsDate();
        const { upcoming } = await tx.orm.public.Appointment.where({
          clientId,
          status: 'booked',
        })
          .where((appointment) => appointment.startsAt.gt(now))
          .aggregate((aggregate) => ({ upcoming: aggregate.count() }));
        if (upcoming >= MAX_UPCOMING_APPOINTMENTS) {
          throw new ConflictException(
            `You can have at most ${MAX_UPCOMING_APPOINTMENTS} upcoming appointments`,
          );
        }

        const appointment = await tx.orm.public.Appointment.create({
          clientId,
          doctorId,
          serviceId,
          startsAt: new Date(slot.startsAt),
          endsAt: new Date(slot.endsAt),
        });
        return appointment.id;
      });
    } catch (error) {
      if (isExclusionViolation(error)) {
        throw new ConflictException(
          violatedConstraint(error) === CLIENT_OVERLAP_CONSTRAINT
            ? 'You already have an appointment at this time'
            : 'This time has just been taken',
        );
      }
      throw error;
    }

    const [booked] = await this.findAppointments({ id: appointmentId });
    return booked;
  }

  private parseStart(value: string): Temporal.Instant {
    try {
      return Temporal.Instant.from(value);
    } catch {
      throw new BadRequestException('startsAt must exist in the calendar');
    }
  }

  async cancel(user: AuthUser, appointmentId: number): Promise<AppointmentDto> {
    const visibleTo = await this.visibleTo(user);
    const now = this.clock.nowAsDate();
    const cancelledCount = await this.prisma.db.orm.public.Appointment.where({
      id: appointmentId,
      ...visibleTo,
      status: 'booked',
    })
      .where((appointment) => appointment.startsAt.gt(now))
      .updateAndCount({ status: 'cancelled' });

    const [appointment] = await this.findAppointments({
      id: appointmentId,
      ...visibleTo,
    });
    if (appointment === undefined) {
      throw new NotFoundException('Appointment not found');
    }
    if (cancelledCount === 1) {
      return appointment;
    }
    if (appointment.status === 'cancelled') {
      throw new ConflictException('This appointment is already cancelled');
    }
    throw new BadRequestException(
      'An appointment that has started cannot be cancelled',
    );
  }

  async markAttendance(
    user: AuthUser,
    appointmentId: number,
    attendance: Attendance,
  ): Promise<AppointmentDto> {
    const visibleTo = await this.visibleTo(user);
    const now = this.clock.nowAsDate();
    const markedCount = await this.prisma.db.orm.public.Appointment.where({
      id: appointmentId,
      ...visibleTo,
      status: 'booked',
    })
      .where((appointment) => appointment.startsAt.lte(now))
      .updateAndCount({ attendance });

    const [appointment] = await this.findAppointments({
      id: appointmentId,
      ...visibleTo,
    });
    if (appointment === undefined) {
      throw new NotFoundException('Appointment not found');
    }
    if (markedCount === 1) {
      return appointment;
    }
    if (appointment.status === 'cancelled') {
      throw new ConflictException('This appointment is cancelled');
    }
    throw new BadRequestException(
      'Attendance can be marked only after the appointment starts',
    );
  }

  findMine(clientId: number): Promise<AppointmentDto[]> {
    return this.findAppointments({ clientId });
  }

  private async visibleTo(
    user: AuthUser,
  ): Promise<{ clientId?: number; doctorId?: number }> {
    if (user.role === 'admin') {
      return {};
    }
    if (user.role === 'client') {
      return { clientId: user.id };
    }
    const doctor = await this.prisma.db.orm.public.Doctor.first({
      userId: user.id,
    });
    if (doctor === null) {
      throw new NotFoundException('Doctor profile not found');
    }
    return { doctorId: doctor.id };
  }

  private async findAppointments(filter: {
    id?: number;
    clientId?: number;
    doctorId?: number;
  }): Promise<AppointmentDto[]> {
    const appointments = await this.prisma.db.orm.public.Appointment.where(
      filter,
    )
      .include('doctor', (doctor) =>
        doctor.include('user', (user) => user.select('name')),
      )
      .include('service', (service) => service.select('name'))
      .orderBy((appointment) => appointment.startsAt.asc())
      .all();

    return appointments.map(toAppointmentDto);
  }
}
