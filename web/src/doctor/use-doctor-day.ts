import { skipToken, useQuery } from '@tanstack/react-query';
import { apiGet, type DoctorAppointment } from '../api/client.ts';

interface DoctorDayRequest {
  userId: number;
  date: string;
}

export function useDoctorDay(request: DoctorDayRequest | null) {
  return useQuery({
    queryKey: ['doctor-day', request],
    queryFn:
      request === null
        ? skipToken
        : () => {
            const query = new URLSearchParams({
              from: request.date,
              to: request.date,
            });
            return apiGet<DoctorAppointment[]>(
              `/doctors/me/appointments?${query}`,
            );
          },
    refetchInterval: 60_000,
  });
}
