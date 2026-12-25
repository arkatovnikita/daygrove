import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Temporal } from 'temporal-polyfill';
import { AvailabilityService } from '../availability/availability.service.js';
import {
  clinicDateOf,
  clinicTimeOf,
  toUtcString,
} from '../availability/slots.js';
import {
  isExclusionViolation,
  violatedConstraint,
} from '../prisma/database-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  lockClientSchedule,
  lockDoctorSchedule,
} from '../prisma/schedule-locks.js';
import { AppointmentDto } from './appointment.dto.js';
import { CreateAppointmentDto } from './create-appointment.dto.js';

const CLIENT_OVERLAP_CONSTRAINT = 'appointments_client_no_overlap';
export const MAX_UPCOMING_APPOINTMENTS = 3;

@Injectable()
export class AppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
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
        if (dayOff !== null) {
          throw new BadRequestException('This time is not offered for booking');
        }

        const now = new Date();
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

    const [booked] = await this.findForClient(clientId, appointmentId);
    return booked;
  }

  private parseStart(value: string): Temporal.Instant {
    try {
      return Temporal.Instant.from(value);
    } catch {
      throw new BadRequestException('startsAt must exist in the calendar');
    }
  }

  async cancel(
    clientId: number,
    appointmentId: number,
  ): Promise<AppointmentDto> {
    const now = new Date();
    const cancelledCount = await this.prisma.db.orm.public.Appointment.where({
      id: appointmentId,
      clientId,
      status: 'booked',
    })
      .where((appointment) => appointment.startsAt.gt(now))
      .updateAndCount({ status: 'cancelled' });

    const [appointment] = await this.findForClient(clientId, appointmentId);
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

  findMine(clientId: number): Promise<AppointmentDto[]> {
    return this.findForClient(clientId);
  }

  private async findForClient(
    clientId: number,
    appointmentId?: number,
  ): Promise<AppointmentDto[]> {
    const appointments = await this.prisma.db.orm.public.Appointment.where({
      clientId,
    })
      .with(
        (query) =>
          appointmentId !== undefined && query.where({ id: appointmentId }),
      )
      .include('doctor', (doctor) =>
        doctor.include('user', (user) => user.select('name')),
      )
      .include('service', (service) => service.select('name'))
      .orderBy((appointment) => appointment.startsAt.asc())
      .all();

    return appointments.map((appointment) => {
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
      };
    });
  }
}
