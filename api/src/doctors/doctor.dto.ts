import { ApiProperty } from '@nestjs/swagger';

export class DoctorDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Dr. Olivia Brown' })
  name: string;

  @ApiProperty({ example: 'General dentist' })
  specialty: string;

  @ApiProperty({
    example: 'Gentle care for the whole family.',
    type: String,
    nullable: true,
  })
  bio: string | null;

  @ApiProperty({ example: [1, 3], type: [Number] })
  serviceIds: number[];
}
