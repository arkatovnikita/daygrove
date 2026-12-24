import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '../common/trim.decorator.js';
import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

export class CreateDoctorDto {
  @ApiProperty({ example: 'james.wilson@daygrove.test' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Dr. James Wilson' })
  @Trim()
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: 'first-login-password', minLength: 8 })
  @IsString()
  @Length(8, 128)
  password: string;

  @ApiProperty({ example: 'Orthodontist' })
  @Trim()
  @IsString()
  @Length(1, 100)
  specialty: string;

  @ApiPropertyOptional({ example: 'Ten years of experience with braces.' })
  @Trim()
  @IsOptional()
  @IsString()
  @Length(1, 500)
  bio?: string;
}
