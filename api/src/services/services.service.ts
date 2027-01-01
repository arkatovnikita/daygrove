import { ConflictException, Injectable } from '@nestjs/common';
import { isUniqueViolation } from '../prisma/database-errors.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { CreateServiceDto } from './create-service.dto.js';
import { ServiceDto } from './service.dto.js';

interface ServiceRow {
  id: number;
  name: string;
  durationMinutes: number;
  pricePence: number;
}

function toServiceDto(service: ServiceRow, available: boolean): ServiceDto {
  return {
    id: service.id,
    name: service.name,
    durationMinutes: service.durationMinutes,
    pricePence: service.pricePence,
    available,
  };
}

@Injectable()
export class ServicesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<ServiceDto[]> {
    const services = await this.prisma.db.orm.public.Service.include(
      'doctors',
      (link) => link.select('doctorId'),
    )
      .orderBy((service) => service.id.asc())
      .all();

    return services.map((service) =>
      toServiceDto(service, service.doctors.length > 0),
    );
  }

  async create(createServiceDto: CreateServiceDto): Promise<ServiceDto> {
    try {
      const service = await this.prisma.db.orm.public.Service.create({
        name: createServiceDto.name,
        durationMinutes: createServiceDto.durationMinutes,
        pricePence: createServiceDto.pricePence,
      });
      return toServiceDto(service, false);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A service with this name already exists');
      }
      throw error;
    }
  }
}
