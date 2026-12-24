import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';

export class CreateServiceDto {
  @ApiProperty({ example: 'Teeth whitening' })
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: 45, minimum: 5, maximum: 480 })
  @IsInt()
  @Min(5)
  @Max(480)
  durationMinutes: number;
}
