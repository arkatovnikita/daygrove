import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '../common/trim.decorator.js';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';

export class CreateServiceDto {
  @ApiProperty({ example: 'Teeth whitening' })
  @Trim()
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: 45, minimum: 5, maximum: 480 })
  @IsInt()
  @Min(5)
  @Max(480)
  durationMinutes: number;

  @ApiProperty({
    example: 15000,
    minimum: 0,
    description: 'Price in pence: 15000 is £150.00',
  })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  pricePence: number;
}
