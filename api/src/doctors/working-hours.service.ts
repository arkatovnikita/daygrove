import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { SetWorkingHoursDto } from './set-working-hours.dto.js';
import { WorkingIntervalDto } from './working-interval.dto.js';

@Injectable()
export class WorkingHoursService {
  constructor(private readonly prisma: PrismaService) {}

  async findForDoctor(doctorId: number): Promise<WorkingIntervalDto[]> {
    await this.ensureDoctorExists(doctorId);

    const rows = await this.prisma.db.orm.public.WorkingHours.where({
      doctorId,
    })
      .orderBy([(row) => row.weekday.asc(), (row) => row.startTime.asc()])
      .all();

    return rows.map((row) => ({
      weekday: row.weekday,
      startTime: row.startTime.slice(0, 5),
      endTime: row.endTime.slice(0, 5),
    }));
  }

  async setForDoctor(
    doctorId: number,
    setWorkingHoursDto: SetWorkingHoursDto,
  ): Promise<WorkingIntervalDto[]> {
    const problem = this.findScheduleProblem(setWorkingHoursDto.intervals);
    if (problem !== null) {
      throw new BadRequestException(problem);
    }

    await this.ensureDoctorExists(doctorId);

    await this.prisma.db.transaction(async (tx) => {
      await tx.orm.public.WorkingHours.where({ doctorId }).deleteAll();

      for (const interval of setWorkingHoursDto.intervals) {
        await tx.orm.public.WorkingHours.create({
          doctorId,
          weekday: interval.weekday,
          startTime: interval.startTime,
          endTime: interval.endTime,
        });
      }
    });

    return this.findForDoctor(doctorId);
  }

  private findScheduleProblem(intervals: WorkingIntervalDto[]): string | null {
    for (const interval of intervals) {
      if (interval.startTime >= interval.endTime) {
        return `On day ${interval.weekday}, ${interval.startTime} must be earlier than ${interval.endTime}`;
      }
    }

    const sortedIntervals = [...intervals].sort((first, second) => {
      if (first.weekday !== second.weekday) {
        return first.weekday - second.weekday;
      }
      return first.startTime.localeCompare(second.startTime);
    });

    for (let index = 1; index < sortedIntervals.length; index++) {
      const previous = sortedIntervals[index - 1];
      const current = sortedIntervals[index];

      if (
        previous.weekday === current.weekday &&
        previous.endTime > current.startTime
      ) {
        return `On day ${current.weekday}, ${previous.startTime}-${previous.endTime} overlaps ${current.startTime}-${current.endTime}`;
      }
    }

    return null;
  }

  private async ensureDoctorExists(doctorId: number): Promise<void> {
    const doctor = await this.prisma.db.orm.public.Doctor.first({
      id: doctorId,
    });
    if (doctor === null) {
      throw new NotFoundException('Doctor not found');
    }
  }
}
