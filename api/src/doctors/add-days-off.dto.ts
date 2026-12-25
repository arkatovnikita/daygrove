import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';
import { CALENDAR_DATE } from '../common/calendar-date.js';

export class AddDaysOffDto {
  @ApiProperty({ example: '2027-01-10', description: 'First day off' })
  @Matches(CALENDAR_DATE, { message: 'from must look like 2027-01-10' })
  from: string;

  @ApiPropertyOptional({
    example: '2027-01-20',
    description: 'Last day off. Leave it out for a single day',
  })
  @IsOptional()
  @Matches(CALENDAR_DATE, { message: 'to must look like 2027-01-20' })
  to?: string;
}
