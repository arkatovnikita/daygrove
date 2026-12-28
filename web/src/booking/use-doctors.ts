import { useQuery } from '@tanstack/react-query';
import { apiGet, type Doctor } from '../api/client.ts';

export function useDoctors(serviceId: number | null) {
  return useQuery({
    queryKey: ['doctors', { serviceId }],
    queryFn: () => apiGet<Doctor[]>(`/doctors?serviceId=${serviceId}`),
    enabled: serviceId !== null,
  });
}
