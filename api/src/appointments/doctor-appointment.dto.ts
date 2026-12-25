import { ApiProperty } from '@nestjs/swagger';
import { AppointmentDto } from './appointment.dto.js';

export class DoctorAppointmentDto extends AppointmentDto {
  @ApiProperty({ example: 4 })
  clientId: number;

  @ApiProperty({ example: 'Anna Smith' })
  clientName: string;

  @ApiProperty({ example: 'anna@example.com' })
  clientEmail: string;
}
