import { ApiProperty } from '@nestjs/swagger';

export class SlotDto {
  @ApiProperty({ example: '2027-01-05T09:00:00Z', description: 'UTC' })
  startsAt: string;

  @ApiProperty({ example: '2027-01-05T09:30:00Z', description: 'UTC' })
  endsAt: string;

  @ApiProperty({ example: '09:00', description: 'Start in clinic time' })
  time: string;
}

export class AvailabilityDto {
  @ApiProperty({ example: '2027-01-05' })
  date: string;

  @ApiProperty({ example: 'Europe/London' })
  timeZone: string;

  @ApiProperty({ type: [SlotDto] })
  slots: SlotDto[];
}
