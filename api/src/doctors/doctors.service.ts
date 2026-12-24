import { ConflictException, Injectable } from '@nestjs/common';
import { hash } from 'argon2';
import { isUniqueViolation } from '../prisma/database-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateDoctorDto } from './create-doctor.dto.js';
import { DoctorDto } from './doctor.dto.js';

@Injectable()
export class DoctorsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<DoctorDto[]> {
    const doctors = await this.prisma.db.orm.public.Doctor.include(
      'user',
      (user) => user.select('name'),
    )
      .orderBy((doctor) => doctor.id.asc())
      .all();

    return doctors.map((doctor) => {
      if (doctor.user === null) {
        throw new Error(`Doctor ${doctor.id} has no user`);
      }

      return {
        id: doctor.id,
        name: doctor.user.name,
        specialty: doctor.specialty,
        bio: doctor.bio,
      };
    });
  }

  async create(createDoctorDto: CreateDoctorDto): Promise<DoctorDto> {
    const passwordHash = await hash(createDoctorDto.password);

    try {
      return await this.prisma.db.transaction(async (tx) => {
        const user = await tx.orm.public.User.create({
          email: createDoctorDto.email.toLowerCase(),
          name: createDoctorDto.name.trim(),
          role: 'doctor',
          passwordHash,
        });

        const doctor = await tx.orm.public.Doctor.create({
          userId: user.id,
          specialty: createDoctorDto.specialty.trim(),
          bio: createDoctorDto.bio?.trim() ?? null,
        });

        return {
          id: doctor.id,
          name: user.name,
          specialty: doctor.specialty,
          bio: doctor.bio,
        };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }
}
