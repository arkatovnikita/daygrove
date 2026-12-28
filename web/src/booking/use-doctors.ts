import { skipToken, useQuery } from '@tanstack/react-query';
import { apiGet, type Doctor } from '../api/client.ts';

export function useDoctors(serviceId: number | null) {
  return useQuery({
    queryKey: ['doctors', { serviceId }],
    queryFn:
      serviceId === null
        ? skipToken
        : () => apiGet<Doctor[]>(`/doctors?serviceId=${serviceId}`),
  });
}
