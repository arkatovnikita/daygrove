import { Module } from '@nestjs/common';
import { DaysOffController } from './days-off.controller.js';
import { DaysOffService } from './days-off.service.js';
import { DoctorsController } from './doctors.controller.js';
import { DoctorsService } from './doctors.service.js';
import { WorkingHoursController } from './working-hours.controller.js';
import { WorkingHoursService } from './working-hours.service.js';

@Module({
  controllers: [DoctorsController, WorkingHoursController, DaysOffController],
  providers: [DoctorsService, WorkingHoursService, DaysOffService],
  exports: [DoctorsService],
})
export class DoctorsModule {}
