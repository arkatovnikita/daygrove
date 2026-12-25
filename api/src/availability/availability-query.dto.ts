import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Matches, Max, Min } from 'class-validator';
import { CALENDAR_DATE } from '../common/calendar-date.js';
import { MAX_ID } from '../common/parse-id.pipe.js';

export class AvailabilityQueryDto {
  @ApiProperty({ example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  serviceId: number;

  @ApiProperty({ example: '2027-01-05', description: 'Date in clinic time' })
  @Matches(CALENDAR_DATE, { message: 'date must look like 2027-01-05' })
  date: string;
}
