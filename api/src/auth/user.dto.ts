import { ApiProperty } from '@nestjs/swagger';
import type { Role } from './auth-user.js';

export class UserDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'anna@example.com' })
  email: string;

  @ApiProperty({ example: 'Anna Smith' })
  name: string;

  @ApiProperty({ enum: ['client', 'doctor', 'admin'], example: 'client' })
  role: Role;

  @ApiProperty({ example: '2026-12-24T10:00:00.000Z' })
  createdAt: Date;
}
