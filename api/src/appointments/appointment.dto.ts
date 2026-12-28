import { ApiProperty } from '@nestjs/swagger';
import { ATTENDANCE_VALUES, type Attendance } from './mark-attendance.dto.js';

export class AppointmentDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 1 })
  doctorId: number;

  @ApiProperty({ example: 'Dr. Olivia Brown' })
  doctorName: string;

  @ApiProperty({ example: 1 })
  serviceId: number;

  @ApiProperty({ example: 'Consultation' })
  serviceName: string;

  @ApiProperty({ example: '2027-01-18T09:00:00Z', description: 'UTC' })
  startsAt: string;

  @ApiProperty({ example: '2027-01-18T09:30:00Z', description: 'UTC' })
  endsAt: string;

  @ApiProperty({ example: '2027-01-18', description: 'Date in clinic time' })
  date: string;

  @ApiProperty({ example: '09:00', description: 'Start in clinic time' })
  time: string;

  @ApiProperty({ enum: ['booked', 'cancelled'], example: 'booked' })
  status: 'booked' | 'cancelled';

  @ApiProperty({
    enum: ATTENDANCE_VALUES,
    nullable: true,
    example: null,
    description: 'Set by the doctor after the start; null until then',
  })
  attendance: Attendance | null;
}
