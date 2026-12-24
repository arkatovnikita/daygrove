import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ServicesModule } from './services/services.module.js';
import { AuthModule } from './auth/auth.module.js';
import { DoctorsModule } from './doctors/doctors.module.js';

@Module({
  imports: [PrismaModule, ServicesModule, AuthModule, DoctorsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
