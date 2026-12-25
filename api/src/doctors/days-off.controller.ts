import {
  Body,
  Controller,
  Delete,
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
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { Public } from '../auth/public.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { AddDaysOffDto } from './add-days-off.dto.js';
import { DayOffDto } from './day-off.dto.js';
import { DaysOffService } from './days-off.service.js';

@ApiTags('doctors')
@Controller('doctors/:id/days-off')
export class DaysOffController {
  constructor(private readonly daysOffService: DaysOffService) {}

  @Public()
  @Get()
  @ApiOkResponse({ type: DayOffDto, isArray: true })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  findForDoctor(
    @Param('id', ParseIdPipe) doctorId: number,
  ): Promise<DayOffDto[]> {
    return this.daysOffService.findForDoctor(doctorId);
  }

  @Roles('admin')
  @Post()
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: DayOffDto, isArray: true })
  @ApiBadRequestResponse({
    description: 'Invalid dates, too many days or a day in the past',
  })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Only an admin can add days off' })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  @ApiConflictResponse({
    description: 'The doctor has booked appointments on these days',
  })
  addForDoctor(
    @Param('id', ParseIdPipe) doctorId: number,
    @Body() addDaysOffDto: AddDaysOffDto,
  ): Promise<DayOffDto[]> {
    return this.daysOffService.addForDoctor(doctorId, addDaysOffDto);
  }

  @Roles('admin')
  @Delete(':date')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiNoContentResponse({ description: 'Day off removed' })
  @ApiBadRequestResponse({ description: 'Invalid date' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Only an admin can remove days off' })
  @ApiNotFoundResponse({ description: 'Doctor or day off not found' })
  removeForDoctor(
    @Param('id', ParseIdPipe) doctorId: number,
    @Param('date') date: string,
  ): Promise<void> {
    return this.daysOffService.removeForDoctor(doctorId, date);
  }
}
