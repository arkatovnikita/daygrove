import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { Public } from '../auth/public.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { SetWorkingHoursDto } from './set-working-hours.dto.js';
import { WorkingHoursService } from './working-hours.service.js';
import { WorkingIntervalDto } from './working-interval.dto.js';

@ApiTags('doctors')
@Controller('doctors/:id/working-hours')
export class WorkingHoursController {
  constructor(private readonly workingHoursService: WorkingHoursService) {}

  @Public()
  @Get()
  @ApiOkResponse({ type: WorkingIntervalDto, isArray: true })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  findForDoctor(
    @Param('id', ParseIdPipe) doctorId: number,
  ): Promise<WorkingIntervalDto[]> {
    return this.workingHoursService.findForDoctor(doctorId);
  }

  @Roles('admin')
  @Put()
  @ApiBearerAuth()
  @ApiOkResponse({ type: WorkingIntervalDto, isArray: true })
  @ApiBadRequestResponse({
    description: 'Invalid time, end before start or overlapping intervals',
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Only an admin can change schedules' })
  @ApiConflictResponse({
    description: 'Booked appointments would fall outside the new hours',
  })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  setForDoctor(
    @Param('id', ParseIdPipe) doctorId: number,
    @Body() setWorkingHoursDto: SetWorkingHoursDto,
  ): Promise<WorkingIntervalDto[]> {
    return this.workingHoursService.setForDoctor(doctorId, setWorkingHoursDto);
  }
}
