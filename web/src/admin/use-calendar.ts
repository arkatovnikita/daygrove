import { skipToken, useQuery } from '@tanstack/react-query';
import {
  apiGet,
  type DayOff,
  type Doctor,
  type DoctorAppointment,
  type WorkingInterval,
} from '../api/client.ts';
import { addDays } from '../booking/clinic-date.ts';

interface DoctorWeekRequest {
  doctorId: number;
  monday: string;
}

export function useAllDoctors(enabled: boolean) {
  return useQuery({
    queryKey: ['doctors', 'all'],
    queryFn: enabled ? () => apiGet<Doctor[]>('/doctors') : skipToken,
  });
}

export function useDoctorWeek(request: DoctorWeekRequest | null) {
  return useQuery({
    queryKey: ['doctor-week', request],
    queryFn:
      request === null
        ? skipToken
        : () => {
            const query = new URLSearchParams({
              from: request.monday,
              to: addDays(request.monday, 6),
            });
            return apiGet<DoctorAppointment[]>(
              `/doctors/${request.doctorId}/appointments?${query}`,
            );
          },
  });
}

export function useWorkingHours(doctorId: number | null) {
  return useQuery({
    queryKey: ['working-hours', doctorId],
    queryFn:
      doctorId === null
        ? skipToken
        : () => apiGet<WorkingInterval[]>(`/doctors/${doctorId}/working-hours`),
  });
}

export function useDaysOff(doctorId: number | null) {
  return useQuery({
    queryKey: ['days-off', doctorId],
    queryFn:
      doctorId === null
        ? skipToken
        : () => apiGet<DayOff[]>(`/doctors/${doctorId}/days-off`),
  });
}
