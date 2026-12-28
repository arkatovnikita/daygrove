import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export const ATTENDANCE_VALUES = ['attended', 'no_show'] as const;

export type Attendance = (typeof ATTENDANCE_VALUES)[number];

export class MarkAttendanceDto {
  @ApiProperty({ enum: ATTENDANCE_VALUES, example: 'attended' })
  @IsIn(ATTENDANCE_VALUES, {
    message: 'attendance must be attended or no_show',
  })
  attendance: Attendance;
}
