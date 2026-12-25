import { Module } from '@nestjs/common';
import { AvailabilityModule } from './availability/availability.module.js';
import { AppointmentsModule } from './appointments/appointments.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ClockModule } from './clock/clock.module.js';
import { DoctorsModule } from './doctors/doctors.module.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ServicesModule } from './services/services.module.js';

@Module({
  imports: [
    PrismaModule,
    ClockModule,
    HealthModule,
    ServicesModule,
    AuthModule,
    DoctorsModule,
    AvailabilityModule,
    AppointmentsModule,
  ],
})
export class AppModule {}
