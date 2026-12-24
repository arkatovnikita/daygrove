import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'argon2';
import {
  isForeignKeyViolation,
  isUniqueViolation,
} from '../prisma/database-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateDoctorDto } from './create-doctor.dto.js';
import { DoctorDto } from './doctor.dto.js';
import { SetDoctorServicesDto } from './set-doctor-services.dto.js';

interface DoctorRow {
  id: number;
  specialty: string;
  bio: string | null;
  user: { name: string } | null;
  services: { serviceId: number }[];
}

@Injectable()
export class DoctorsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(serviceId?: number): Promise<DoctorDto[]> {
    const doctors = await this.doctorsWithDetails()
      .with(
        (query) =>
          serviceId !== undefined &&
          query.where((doctor) => doctor.services.some({ serviceId })),
      )
      .orderBy((doctor) => doctor.id.asc())
      .all();

    return doctors.map((doctor) => this.toDoctorDto(doctor));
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
          serviceIds: [],
        };
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('Email is already registered');
      }
      throw error;
    }
  }

  async setServices(
    doctorId: number,
    setDoctorServicesDto: SetDoctorServicesDto,
  ): Promise<DoctorDto> {
    try {
      await this.prisma.db.transaction(async (tx) => {
        const doctor = await tx.orm.public.Doctor.first({ id: doctorId });
        if (doctor === null) {
          throw new NotFoundException('Doctor not found');
        }

        await tx.orm.public.DoctorService.where({ doctorId }).deleteAll();

        for (const serviceId of setDoctorServicesDto.serviceIds) {
          await tx.orm.public.DoctorService.create({ doctorId, serviceId });
        }
      });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new BadRequestException('One or more services do not exist');
      }
      throw error;
    }

    const doctor = await this.doctorsWithDetails().first({ id: doctorId });
    if (doctor === null) {
      throw new NotFoundException('Doctor not found');
    }

    return this.toDoctorDto(doctor);
  }

  async ensureExists(doctorId: number): Promise<void> {
    const doctor = await this.prisma.db.orm.public.Doctor.first({
      id: doctorId,
    });
    if (doctor === null) {
      throw new NotFoundException('Doctor not found');
    }
  }

  private doctorsWithDetails() {
    return this.prisma.db.orm.public.Doctor.include('user', (user) =>
      user.select('name'),
    ).include('services', (link) => link.select('serviceId'));
  }

  private toDoctorDto(doctor: DoctorRow): DoctorDto {
    if (doctor.user === null) {
      throw new Error(`Doctor ${doctor.id} has no user`);
    }

    return {
      id: doctor.id,
      name: doctor.user.name,
      specialty: doctor.specialty,
      bio: doctor.bio,
      serviceIds: doctor.services.map((link) => link.serviceId),
    };
  }
}
