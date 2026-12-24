import { ApiProperty } from '@nestjs/swagger';

export class ServiceDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Consultation' })
  name: string;

  @ApiProperty({ example: 30 })
  durationMinutes: number;
}
