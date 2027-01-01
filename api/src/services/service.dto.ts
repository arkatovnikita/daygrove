import { ApiProperty } from '@nestjs/swagger';

export class ServiceDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Consultation' })
  name: string;

  @ApiProperty({ example: 30 })
  durationMinutes: number;

  @ApiProperty({ example: 4000, description: 'Price in pence: 4000 is £40.00' })
  pricePence: number;

  @ApiProperty({
    example: true,
    description: 'True when at least one doctor provides this service',
  })
  available: boolean;
}
