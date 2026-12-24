import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Matches, Max, Min } from 'class-validator';

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/;

export class WorkingIntervalDto {
  @ApiProperty({ example: 1, description: '1 is Monday, 7 is Sunday' })
  @IsInt()
  @Min(1)
  @Max(7)
  weekday: number;

  @ApiProperty({ example: '09:00', description: 'Clinic time, HH:MM' })
  @Matches(TIME_OF_DAY, { message: 'startTime must look like 09:00' })
  startTime: string;

  @ApiProperty({ example: '13:00', description: 'Clinic time, HH:MM' })
  @Matches(TIME_OF_DAY, { message: 'endTime must look like 13:00' })
  endTime: string;
}
