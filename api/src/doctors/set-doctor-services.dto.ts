import { ApiProperty } from '@nestjs/swagger';
import { MAX_ID } from '../common/parse-id.pipe.js';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  Max,
  Min,
} from 'class-validator';

export class SetDoctorServicesDto {
  @ApiProperty({ example: [1, 3], type: [Number] })
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(50)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(MAX_ID, { each: true })
  serviceIds: number[];
}
