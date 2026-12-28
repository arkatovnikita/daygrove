import { skipToken, useQuery } from '@tanstack/react-query';
import { apiGet, type Availability } from '../api/client.ts';

interface AvailabilityRequest {
  doctorId: number;
  serviceId: number;
  date: string;
}

export function useAvailability(request: AvailabilityRequest | null) {
  return useQuery({
    queryKey: ['availability', request],
    queryFn:
      request === null
        ? skipToken
        : () => {
            const query = new URLSearchParams({
              serviceId: String(request.serviceId),
              date: request.date,
            });
            return apiGet<Availability>(
              `/doctors/${request.doctorId}/availability?${query}`,
            );
          },
  });
}
