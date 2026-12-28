import { skipToken, useQuery } from '@tanstack/react-query';
import { apiGet, type Appointment } from '../api/client.ts';

export function useMyAppointments(clientId: number | null) {
  return useQuery({
    queryKey: ['appointments', clientId],
    queryFn:
      clientId === null
        ? skipToken
        : () => apiGet<Appointment[]>('/appointments/me'),
  });
}
