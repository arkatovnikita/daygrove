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
import { CreateServiceDto } from './create-service.dto.js';
import { ServiceDto } from './service.dto.js';
import { ServicesService } from './services.service.js';

@ApiTags('services')
@Controller('services')
export class ServicesController {
  constructor(private readonly servicesService: ServicesService) {}

  @Public()
  @Get()
  @ApiOkResponse({ type: ServiceDto, isArray: true })
  findAll(): Promise<ServiceDto[]> {
    return this.servicesService.findAll();
  }

  @Roles('admin')
  @Post()
  @ApiBearerAuth()
  @ApiCreatedResponse({ type: ServiceDto })
  @ApiBadRequestResponse({ description: 'Invalid name or duration' })
  @ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
  @ApiForbiddenResponse({ description: 'Only an admin can create services' })
  @ApiConflictResponse({
    description: 'A service with this name already exists',
  })
  create(@Body() createServiceDto: CreateServiceDto): Promise<ServiceDto> {
    return this.servicesService.create(createServiceDto);
  }
}
