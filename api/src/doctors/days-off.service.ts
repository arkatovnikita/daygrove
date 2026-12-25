import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { clinicDateOf, clinicDayBounds } from '../availability/slots.js';
import { Clock } from '../clock/clock.js';
import { datesFromTo, isRealCalendarDate } from '../common/calendar-date.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { lockDoctorSchedule } from '../prisma/schedule-locks.js';
import { AddDaysOffDto } from './add-days-off.dto.js';
import { DayOffDto } from './day-off.dto.js';
import { DoctorsService } from './doctors.service.js';

const MAX_DAYS_AT_ONCE = 60;

@Injectable()
export class DaysOffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly clock: Clock,
    private readonly doctorsService: DoctorsService,
  ) {}

  async findForDoctor(doctorId: number): Promise<DayOffDto[]> {
    await this.doctorsService.ensureExists(doctorId);

    const daysOff = await this.prisma.db.orm.public.DayOff.where({ doctorId })
      .orderBy((dayOff) => dayOff.date.asc())
      .all();

    return daysOff.map((dayOff) => ({ date: dayOff.date }));
  }

  async addForDoctor(
    doctorId: number,
    addDaysOffDto: AddDaysOffDto,
  ): Promise<DayOffDto[]> {
    const from = addDaysOffDto.from;
    const to = addDaysOffDto.to ?? addDaysOffDto.from;

    if (!isRealCalendarDate(from) || !isRealCalendarDate(to)) {
      throw new BadRequestException('Dates must exist in the calendar');
    }
    if (from > to) {
      throw new BadRequestException('from must not be later than to');
    }
    if (from < clinicDateOf(this.clock.now())) {
      throw new BadRequestException('Days off cannot be in the past');
    }

    const dates = datesFromTo(from, to);
    if (dates.length > MAX_DAYS_AT_ONCE) {
      throw new BadRequestException(
        `At most ${MAX_DAYS_AT_ONCE} days can be added at once`,
      );
    }

    await this.doctorsService.ensureExists(doctorId);

    await this.prisma.db.transaction(async (tx) => {
      await lockDoctorSchedule(tx, doctorId);

      const { booked } = await tx.orm.public.Appointment.where({
        doctorId,
        status: 'booked',
      })
        .where((appointment) =>
          appointment.startsAt.lt(clinicDayBounds(to).end),
        )
        .where((appointment) =>
          appointment.endsAt.gt(clinicDayBounds(from).start),
        )
        .aggregate((aggregate) => ({ booked: aggregate.count() }));
      if (booked > 0) {
        throw new ConflictException(
          `The doctor has ${booked} ${booked === 1 ? 'appointment' : 'appointments'} on these days`,
        );
      }

      const existingDaysOff = await tx.orm.public.DayOff.where({ doctorId })
        .where((dayOff) => dayOff.date.in(dates))
        .all();
      const existingDates = new Set(
        existingDaysOff.map((dayOff) => dayOff.date),
      );

      for (const date of dates) {
        if (!existingDates.has(date)) {
          await tx.orm.public.DayOff.create({ doctorId, date });
        }
      }
    });

    return this.findForDoctor(doctorId);
  }

  async removeForDoctor(doctorId: number, date: string): Promise<void> {
    if (!isRealCalendarDate(date)) {
      throw new BadRequestException('Date must look like 2026-12-31');
    }

    await this.doctorsService.ensureExists(doctorId);

    const deletedCount = await this.prisma.db.orm.public.DayOff.where({
      doctorId,
      date,
    }).deleteAndCount();

    if (deletedCount === 0) {
      throw new NotFoundException('This day off does not exist');
    }
  }
}
