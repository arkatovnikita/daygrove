import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/public.decorator.js';
import { ParseIdPipe } from '../common/parse-id.pipe.js';
import { AvailabilityQueryDto } from './availability-query.dto.js';
import { AvailabilityDto } from './availability.dto.js';
import { AvailabilityService } from './availability.service.js';

@ApiTags('availability')
@Controller('doctors/:id/availability')
export class AvailabilityController {
  constructor(private readonly availabilityService: AvailabilityService) {}

  @Public()
  @Get()
  @ApiOkResponse({ type: AvailabilityDto })
  @ApiBadRequestResponse({
    description: 'Invalid date or the doctor does not provide this service',
  })
  @ApiNotFoundResponse({ description: 'Doctor or service not found' })
  findForDoctor(
    @Param('id', ParseIdPipe) doctorId: number,
    @Query() query: AvailabilityQueryDto,
  ): Promise<AvailabilityDto> {
    return this.availabilityService.findForDoctor(doctorId, query);
  }
}
