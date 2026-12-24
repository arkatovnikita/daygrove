import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { Public } from '../auth/public.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { CreateDoctorDto } from './create-doctor.dto.js';
import { DoctorDto } from './doctor.dto.js';
import { DoctorsService } from './doctors.service.js';
import { SetDoctorServicesDto } from './set-doctor-services.dto.js';

@ApiTags('doctors')
@Controller('doctors')
export class DoctorsController {
  constructor(private readonly doctorsService: DoctorsService) {}

  @Public()
  @Get()
  @ApiQuery({
    name: 'serviceId',
    required: false,
    type: Number,
    description: 'Only doctors who provide this service',
  })
  @ApiOkResponse({ type: DoctorDto, isArray: true })
  @ApiBadRequestResponse({ description: 'serviceId is not a number' })
  findAll(
    @Query('serviceId', new ParseIdPipe({ optional: true }))
    serviceId?: number,
  ): Promise<DoctorDto[]> {
    return this.doctorsService.findAll(serviceId);
  }

  @Roles('admin')
  @Post()
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: DoctorDto })
  @ApiBadRequestResponse({ description: 'Invalid doctor data' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Only an admin can add doctors' })
  @ApiConflictResponse({ description: 'Email is already registered' })
  create(@Body() createDoctorDto: CreateDoctorDto): Promise<DoctorDto> {
    return this.doctorsService.create(createDoctorDto);
  }

  @Roles('admin')
  @Put(':id/services')
  @ApiBearerAuth()
  @ApiOkResponse({ type: DoctorDto })
  @ApiBadRequestResponse({ description: 'Invalid list or unknown service' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Only an admin can change services' })
  @ApiNotFoundResponse({ description: 'Doctor not found' })
  setServices(
    @Param('id', ParseIdPipe) doctorId: number,
    @Body() setDoctorServicesDto: SetDoctorServicesDto,
  ): Promise<DoctorDto> {
    return this.doctorsService.setServices(doctorId, setDoctorServicesDto);
  }
}
