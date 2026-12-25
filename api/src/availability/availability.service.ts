import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Clock } from '../clock/clock.js';
import { isRealCalendarDate } from '../common/calendar-date.js';
import { DoctorsService } from '../doctors/doctors.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AvailabilityQueryDto } from './availability-query.dto.js';
import { AvailabilityDto } from './availability.dto.js';
import {
  buildSlots,
  clinicDayBounds,
  CLINIC_TIME_ZONE,
  isWithinBookingHorizon,
  removeTakenSlots,
  Slot,
  weekdayOf,
} from './slots.js';

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly doctorsService: DoctorsService,
  ) {}

  async findForDoctor(
    doctorId: number,
    query: AvailabilityQueryDto,
  ): Promise<AvailabilityDto> {
    const slots = await this.workingSlots(
      doctorId,
      query.serviceId,
      query.date,
    );

    const { start, end } = clinicDayBounds(query.date);
    const taken = await this.prisma.db.orm.public.Appointment.where({
      doctorId,
      status: 'booked',
    })
      .where((appointment) => appointment.startsAt.lt(end))
      .where((appointment) => appointment.endsAt.gt(start))
      .all();

    return {
      date: query.date,
      timeZone: CLINIC_TIME_ZONE,
      slots: removeTakenSlots(slots, taken),
    };
  }

  async workingSlots(
    doctorId: number,
    serviceId: number,
    date: string,
  ): Promise<Slot[]> {
    if (!isRealCalendarDate(date)) {
      throw new BadRequestException('date must exist in the calendar');
    }

    await this.doctorsService.ensureExists(doctorId);

    const orm = this.prisma.db.orm.public;
    const service = await orm.Service.first({ id: serviceId });
    if (service === null) {
      throw new NotFoundException('Service not found');
    }

    const providesService = await orm.DoctorService.first({
      doctorId,
      serviceId,
    });
    if (providesService === null) {
      throw new BadRequestException(
        'This doctor does not provide this service',
      );
    }

    const now = this.clock.now();
    if (!isWithinBookingHorizon(date, now)) {
      return [];
    }

    const dayOff = await orm.DayOff.first({ doctorId, date });
    const intervals =
      dayOff === null
        ? await orm.WorkingHours.where({
            doctorId,
            weekday: weekdayOf(date),
          }).all()
        : [];

    return buildSlots(date, intervals, service.durationMinutes, now);
  }
}
