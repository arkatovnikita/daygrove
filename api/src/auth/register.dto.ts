import { ApiProperty } from '@nestjs/swagger';
import { Trim } from '../common/trim.decorator.js';
import { IsEmail, IsString, Length } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'anna@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: 'Anna Smith' })
  @Trim()
  @IsString()
  @Length(1, 100)
  name: string;

  @ApiProperty({ example: 'correct-horse-battery', minLength: 8 })
  @IsString()
  @Length(8, 128)
  password: string;
}
