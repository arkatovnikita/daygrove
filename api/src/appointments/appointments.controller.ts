import { Body, Controller, Get, Post } from '@nestjs/common';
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
import { Roles } from '../auth/roles.decorator.js';
import { AppointmentDto } from './appointment.dto.js';
import { AppointmentsService } from './appointments.service.js';
import { CreateAppointmentDto } from './create-appointment.dto.js';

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

  @Roles('client')
  @Get('me')
  @ApiOkResponse({ type: AppointmentDto, isArray: true })
  findMine(@CurrentUser() user: AuthUser): Promise<AppointmentDto[]> {
    return this.appointmentsService.findMine(user.id);
  }
}
