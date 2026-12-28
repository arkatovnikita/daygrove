import { useQuery } from '@tanstack/react-query';
import { apiGet, type Service } from '../api/client.ts';

export function useServices() {
  return useQuery({
    queryKey: ['services'],
    queryFn: () => apiGet<Service[]>('/services'),
  });
}
