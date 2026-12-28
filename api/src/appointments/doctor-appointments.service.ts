import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Temporal } from 'temporal-polyfill';
import { clinicDayBounds } from '../availability/slots.js';
import { isRealCalendarDate } from '../common/calendar-date.js';
import { DoctorsService } from '../doctors/doctors.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { toAppointmentDto } from './appointment-mapper.js';
import { DoctorAppointmentDto } from './doctor-appointment.dto.js';
import { DoctorAppointmentsQueryDto } from './doctor-appointments-query.dto.js';

const MAX_DAYS_AT_ONCE = 60;

@Injectable()
export class DoctorAppointmentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly doctorsService: DoctorsService,
  ) {}

  async findForDoctor(
    doctorId: number,
    query: DoctorAppointmentsQueryDto,
  ): Promise<DoctorAppointmentDto[]> {
    this.checkPeriod(query);
    await this.doctorsService.ensureExists(doctorId);
    return this.findInPeriod(doctorId, query);
  }

  async findForDoctorUser(
    userId: number,
    query: DoctorAppointmentsQueryDto,
  ): Promise<DoctorAppointmentDto[]> {
    this.checkPeriod(query);
    const doctor = await this.prisma.db.orm.public.Doctor.first({ userId });
    if (doctor === null) {
      throw new NotFoundException('Doctor profile not found');
    }
    return this.findInPeriod(doctor.id, query);
  }

  private checkPeriod({ from, to }: DoctorAppointmentsQueryDto): void {
    if (!isRealCalendarDate(from) || !isRealCalendarDate(to)) {
      throw new BadRequestException('Dates must exist in the calendar');
    }
    if (from > to) {
      throw new BadRequestException('from must not be later than to');
    }
    const days = Temporal.PlainDate.from(from).until(to).days + 1;
    if (days > MAX_DAYS_AT_ONCE) {
      throw new BadRequestException(
        `At most ${MAX_DAYS_AT_ONCE} days can be listed at once`,
      );
    }
  }

  private async findInPeriod(
    doctorId: number,
    { from, to }: DoctorAppointmentsQueryDto,
  ): Promise<DoctorAppointmentDto[]> {
    const appointments = await this.prisma.db.orm.public.Appointment.where({
      doctorId,
    })
      .where((appointment) => appointment.startsAt.lt(clinicDayBounds(to).end))
      .where((appointment) =>
        appointment.endsAt.gt(clinicDayBounds(from).start),
      )
      .include('doctor', (doctor) =>
        doctor.include('user', (user) => user.select('name')),
      )
      .include('service', (service) => service.select('name'))
      .include('client', (client) => client.select('name', 'email'))
      .orderBy((appointment) => appointment.startsAt.asc())
      .all();

    return appointments.map((appointment) => {
      if (appointment.client === null) {
        throw new Error(`Appointment ${appointment.id} has no client`);
      }

      return Object.assign(toAppointmentDto(appointment), {
        clientId: appointment.clientId,
        clientName: appointment.client.name,
        clientEmail: appointment.client.email,
      });
    });
  }
}
