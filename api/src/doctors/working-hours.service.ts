import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { DoctorsService } from './doctors.service.js';
import { findScheduleProblem } from './schedule-problems.js';
import { SetWorkingHoursDto } from './set-working-hours.dto.js';
import { WorkingIntervalDto } from './working-interval.dto.js';

@Injectable()
export class WorkingHoursService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly doctorsService: DoctorsService,
  ) {}

  async findForDoctor(doctorId: number): Promise<WorkingIntervalDto[]> {
    await this.doctorsService.ensureExists(doctorId);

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
    const problem = findScheduleProblem(setWorkingHoursDto.intervals);
    if (problem !== null) {
      throw new BadRequestException(problem);
    }

    await this.doctorsService.ensureExists(doctorId);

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
}
