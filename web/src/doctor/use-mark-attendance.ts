import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ApiError,
  apiPost,
  type Appointment,
  type Attendance,
  type DoctorAppointment,
} from '../api/client.ts';

interface MarkAttendanceRequest {
  visit: DoctorAppointment;
  attendance: Attendance;
}

export function useMarkAttendance() {
  const queryClient = useQueryClient();

  function refreshDay() {
    return queryClient.invalidateQueries({ queryKey: ['doctor-day'] });
  }

  return useMutation({
    mutationFn: ({ visit, attendance }: MarkAttendanceRequest) =>
      apiPost<Appointment>(`/appointments/${visit.id}/attendance`, {
        attendance,
      }),
    onSuccess: refreshDay,
    onError: async (error) => {
      if (
        error instanceof ApiError &&
        (error.status === 400 || error.status === 409)
      ) {
        await refreshDay();
      }
    },
  });
}
