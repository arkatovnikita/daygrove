import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Temporal } from 'temporal-polyfill';
import { isRealCalendarDate } from '../common/calendar-date.js';
import { DoctorsService } from '../doctors/doctors.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AvailabilityQueryDto } from './availability-query.dto.js';
import { AvailabilityDto } from './availability.dto.js';
import { buildSlots, CLINIC_TIME_ZONE, weekdayOf } from './slots.js';

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly doctorsService: DoctorsService,
  ) {}

  async findForDoctor(
    doctorId: number,
    query: AvailabilityQueryDto,
  ): Promise<AvailabilityDto> {
    if (!isRealCalendarDate(query.date)) {
      throw new BadRequestException('date must exist in the calendar');
    }

    await this.doctorsService.ensureExists(doctorId);

    const orm = this.prisma.db.orm.public;
    const service = await orm.Service.first({ id: query.serviceId });
    if (service === null) {
      throw new NotFoundException('Service not found');
    }

    const providesService = await orm.DoctorService.first({
      doctorId,
      serviceId: service.id,
    });
    if (providesService === null) {
      throw new BadRequestException(
        'This doctor does not provide this service',
      );
    }

    const dayOff = await orm.DayOff.first({ doctorId, date: query.date });
    const intervals =
      dayOff === null
        ? await orm.WorkingHours.where({
            doctorId,
            weekday: weekdayOf(query.date),
          }).all()
        : [];

    return {
      date: query.date,
      timeZone: CLINIC_TIME_ZONE,
      slots: buildSlots(
        query.date,
        intervals,
        service.durationMinutes,
        Temporal.Now.instant(),
      ),
    };
  }
}
