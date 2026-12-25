import { Module } from '@nestjs/common';
import { AvailabilityModule } from '../availability/availability.module.js';
import { DoctorsModule } from '../doctors/doctors.module.js';
import { AppointmentsController } from './appointments.controller.js';
import { AppointmentsService } from './appointments.service.js';
import { DoctorAppointmentsController } from './doctor-appointments.controller.js';
import { DoctorAppointmentsService } from './doctor-appointments.service.js';

@Module({
  imports: [AvailabilityModule, DoctorsModule],
  controllers: [AppointmentsController, DoctorAppointmentsController],
  providers: [AppointmentsService, DoctorAppointmentsService],
})
export class AppointmentsModule {}
