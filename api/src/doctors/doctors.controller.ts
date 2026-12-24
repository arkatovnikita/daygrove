import { Body, Controller, Get, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { Roles } from '../auth/roles.decorator.js';
import { CreateDoctorDto } from './create-doctor.dto.js';
import { DoctorDto } from './doctor.dto.js';
import { DoctorsService } from './doctors.service.js';

@ApiTags('doctors')
@Controller('doctors')
export class DoctorsController {
  constructor(private readonly doctorsService: DoctorsService) {}

  @Public()
  @Get()
  @ApiOkResponse({ type: DoctorDto, isArray: true })
  findAll(): Promise<DoctorDto[]> {
    return this.doctorsService.findAll();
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
}
