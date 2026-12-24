import { ApiProperty } from '@nestjs/swagger';

export class DayOffDto {
  @ApiProperty({ example: '2026-12-31' })
  date: string;
}
