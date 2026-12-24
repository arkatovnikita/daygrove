import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

export class CreateDoctorDto {
  @ApiProperty({ example: 'james.wilson@daygrove.test' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Dr. James Wilson' })
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: 'first-login-password', minLength: 8 })
  @IsString()
  @Length(8, 128)
  password: string;

  @ApiProperty({ example: 'Orthodontist' })
  @IsString()
  @Length(1, 100)
  specialty: string;

  @ApiPropertyOptional({ example: 'Ten years of experience with braces.' })
  @IsOptional()
  @IsString()
  @Length(1, 500)
  bio?: string;
}
