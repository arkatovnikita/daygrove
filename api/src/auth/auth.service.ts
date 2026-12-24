import { ConflictException, Injectable } from '@nestjs/common';
import { hash } from 'argon2';
import { isUniqueViolation } from '../prisma/database-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './register.dto.js';
import { UserDto } from './user.dto.js';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(registerDto: RegisterDto): Promise<UserDto> {
    const passwordHash = await hash(registerDto.password);

    try {
      const user = await this.prisma.db.orm.public.User.create({
        email: registerDto.email.toLowerCase(),
        name: registerDto.name.trim(),
        passwordHash,
      });

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        createdAt: user.createdAt,
      };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }
}
