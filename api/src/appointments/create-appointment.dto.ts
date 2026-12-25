import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Matches, Max, Min } from 'class-validator';
import { MAX_ID } from '../common/parse-id.pipe.js';

const UTC_MINUTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:00(\.000)?)?Z$/;

export class CreateAppointmentDto {
  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  doctorId: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  @Max(MAX_ID)
  serviceId: number;

  @ApiProperty({
    example: '2027-01-18T09:00:00Z',
    description: 'A start from GET /doctors/:id/availability, in UTC',
  })
  @Matches(UTC_MINUTE, {
    message: 'startsAt must be a UTC time like 2027-01-18T09:00:00Z',
  })
  startsAt: string;
}
