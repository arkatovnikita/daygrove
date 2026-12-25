import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';
import { CALENDAR_DATE } from '../common/calendar-date.js';

export class DoctorAppointmentsQueryDto {
  @ApiProperty({ example: '2027-01-18', description: 'First day, clinic time' })
  @Matches(CALENDAR_DATE, { message: 'from must look like 2027-01-18' })
  from: string;

  @ApiProperty({ example: '2027-01-24', description: 'Last day, clinic time' })
  @Matches(CALENDAR_DATE, { message: 'to must look like 2027-01-24' })
  to: string;
}
