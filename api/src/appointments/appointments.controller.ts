import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user.js';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { Roles } from '../auth/roles.decorator.js';
import { AppointmentDto } from './appointment.dto.js';
import { AppointmentsService } from './appointments.service.js';
import { CreateAppointmentDto } from './create-appointment.dto.js';
import { MarkAttendanceDto } from './mark-attendance.dto.js';

@ApiTags('appointments')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@ApiForbiddenResponse({ description: 'Only a client can do this' })
@Controller('appointments')
export class AppointmentsController {
  constructor(private readonly appointmentsService: AppointmentsService) {}

  @Roles('client')
  @Post()
  @ApiCreatedResponse({ type: AppointmentDto })
  @ApiBadRequestResponse({
    description: 'Invalid data or a time that is not offered',
  })
  @ApiNotFoundResponse({ description: 'Doctor or service not found' })
  @ApiConflictResponse({
    description:
      'The doctor is busy at this time, or the client already has an appointment then',
  })
  book(
    @CurrentUser() user: AuthUser,
    @Body() createAppointmentDto: CreateAppointmentDto,
  ): Promise<AppointmentDto> {
    return this.appointmentsService.book(user.id, createAppointmentDto);
  }

  @Roles('client', 'admin')
  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AppointmentDto })
  @ApiForbiddenResponse({ description: 'Only a client or an admin can cancel' })
  @ApiBadRequestResponse({
    description: 'Invalid id or the appointment has already started',
  })
  @ApiNotFoundResponse({
    description: 'Appointment not found; a client sees only their own',
  })
  @ApiConflictResponse({ description: 'The appointment is already cancelled' })
  cancel(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIdPipe) appointmentId: number,
  ): Promise<AppointmentDto> {
    return this.appointmentsService.cancel(user, appointmentId);
  }

  @Roles('doctor', 'admin')
  @Post(':id/attendance')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ type: AppointmentDto })
  @ApiForbiddenResponse({
    description: 'Only a doctor or an admin can mark attendance',
  })
  @ApiBadRequestResponse({
    description: 'Invalid id or value, or the appointment has not started',
  })
  @ApiNotFoundResponse({
    description: 'Appointment not found; a doctor sees only their own',
  })
  @ApiConflictResponse({ description: 'The appointment is cancelled' })
  markAttendance(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIdPipe) appointmentId: number,
    @Body() markAttendanceDto: MarkAttendanceDto,
  ): Promise<AppointmentDto> {
    return this.appointmentsService.markAttendance(
      user,
      appointmentId,
      markAttendanceDto.attendance,
    );
  }

  @Roles('client')
  @Get('me')
  @ApiOkResponse({ type: AppointmentDto, isArray: true })
  findMine(@CurrentUser() user: AuthUser): Promise<AppointmentDto[]> {
    return this.appointmentsService.findMine(user.id);
  }
}
