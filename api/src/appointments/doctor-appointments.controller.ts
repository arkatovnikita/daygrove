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
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { DoctorAppointmentDto } from './doctor-appointment.dto.js';
import { DoctorAppointmentsQueryDto } from './doctor-appointments-query.dto.js';
import { DoctorAppointmentsService } from './doctor-appointments.service.js';

@ApiTags('appointments')
@Controller('doctors')
export class DoctorAppointmentsController {
  constructor(
    private readonly doctorAppointmentsService: DoctorAppointmentsService,
  ) {}

  @Roles('doctor')
  @Get('me/appointments')
  @ApiBearerAuth()
  @ApiOkResponse({ type: DoctorAppointmentDto, isArray: true })
  @ApiBadRequestResponse({ description: 'Invalid dates or too many days' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Only a doctor can see this list' })
  @ApiNotFoundResponse({ description: 'The user has no doctor profile' })
  findMine(
    @CurrentUser() user: AuthUser,
    @Query() query: DoctorAppointmentsQueryDto,
  ): Promise<DoctorAppointmentDto[]> {
    return this.doctorAppointmentsService.findForDoctorUser(user.id, query);
  }

  @Roles('admin')
  @Get(':id/appointments')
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
