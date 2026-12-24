import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, ValidateNested } from 'class-validator';
import { WorkingIntervalDto } from './working-interval.dto.js';

export class SetWorkingHoursDto {
  @ApiProperty({
    type: [WorkingIntervalDto],
    example: [
      { weekday: 1, startTime: '09:00', endTime: '13:00' },
      { weekday: 1, startTime: '14:00', endTime: '18:00' },
    ],
  })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => WorkingIntervalDto)
  intervals: WorkingIntervalDto[];
}
