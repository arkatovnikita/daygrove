import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hash, verify } from 'argon2';
import { isUniqueViolation } from '../prisma/database-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AccessTokenPayload, Role } from './auth-user.js';
import { LoginResponseDto } from './login-response.dto.js';
import { LoginDto } from './login.dto.js';
import { RegisterDto } from './register.dto.js';
import { UserDto } from './user.dto.js';

interface UserRow {
  id: number;
  email: string;
  name: string;
  role: Role;
  createdAt: Date;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(registerDto: RegisterDto): Promise<UserDto> {
    const passwordHash = await hash(registerDto.password);

    try {
      const user = await this.prisma.db.orm.public.User.create({
        email: registerDto.email.toLowerCase(),
        name: registerDto.name.trim(),
        passwordHash,
      });

      return this.toUserDto(user);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  async login(loginDto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.prisma.db.orm.public.User.first({
      email: loginDto.email.toLowerCase(),
    });

    if (user === null) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordCorrect = await verify(
      user.passwordHash,
      loginDto.password,
    );
    if (!isPasswordCorrect) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const payload: AccessTokenPayload = { sub: user.id, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);

    return { accessToken };
  }

  async findCurrentUser(userId: number): Promise<UserDto> {
    const user = await this.prisma.db.orm.public.User.first({ id: userId });

    if (user === null) {
      throw new UnauthorizedException('User no longer exists');
    }

    return this.toUserDto(user);
  }

  private toUserDto(user: UserRow): UserDto {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      createdAt: user.createdAt,
    };
  }
}
