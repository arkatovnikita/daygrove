import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator.js';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { DoctorAppointmentDto } from './doctor-appointment.dto.js';
import { DoctorAppointmentsQueryDto } from './doctor-appointments-query.dto.js';
import { DoctorAppointmentsService } from './doctor-appointments.service.js';

@ApiTags('appointments')
@Controller('doctors/:id/appointments')
export class DoctorAppointmentsController {
  constructor(
    private readonly doctorAppointmentsService: DoctorAppointmentsService,
  ) {}

  @Roles('admin')
  @Get()
  @ApiBearerAuth()
  @ApiOkResponse({ type: DoctorAppointmentDto, isArray: true })
  @ApiBadRequestResponse({ description: 'Invalid dates or too many days' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Only an admin can see this list' })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  findForDoctor(
    @Param('id', ParseIdPipe) doctorId: number,
    @Query() query: DoctorAppointmentsQueryDto,
  ): Promise<DoctorAppointmentDto[]> {
    return this.doctorAppointmentsService.findForDoctor(doctorId, query);
  }
}
