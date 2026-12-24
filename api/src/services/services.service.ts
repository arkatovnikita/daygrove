import { ConflictException, Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../prisma/database-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateServiceDto } from './create-service.dto.js';
import { ServiceDto } from './service.dto.js';

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<ServiceDto[]> {
    return this.prisma.db.orm.public.Service.orderBy((service) =>
      service.id.asc(),
    ).all();
  }

  async create(createServiceDto: CreateServiceDto): Promise<ServiceDto> {
    try {
      return await this.prisma.db.orm.public.Service.create({
        name: createServiceDto.name.trim(),
        durationMinutes: createServiceDto.durationMinutes,
        pricePence: createServiceDto.pricePence,
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A service with this name already exists');
      }
      throw error;
    }
  }
}
