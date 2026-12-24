import { Module } from '@nestjs/common';
import { DoctorsController } from './doctors.controller.js';
import { DoctorsService } from './doctors.service.js';
import { WorkingHoursController } from './working-hours.controller.js';
import { WorkingHoursService } from './working-hours.service.js';

@Module({
  controllers: [DoctorsController, WorkingHoursController],
  providers: [DoctorsService, WorkingHoursService],
})
export class DoctorsModule {}
