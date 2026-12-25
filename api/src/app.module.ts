import { Module } from '@nestjs/common';
import { AvailabilityModule } from './availability/availability.module.js';
import { AuthModule } from './auth/auth.module.js';
import { DoctorsModule } from './doctors/doctors.module.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ServicesModule } from './services/services.module.js';

@Module({
  imports: [
    PrismaModule,
    HealthModule,
    ServicesModule,
    AuthModule,
    DoctorsModule,
    AvailabilityModule,
  ],
})
export class AppModule {}
