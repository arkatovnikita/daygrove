import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiDelete, apiPost } from '../api/client.ts';

interface DayOffChange {
  date: string;
  isDayOff: boolean;
}

export function useDayOff(doctorId: number) {
  const queryClient = useQueryClient();

  function refreshWeek() {
    return Promise.all([
      queryClient.invalidateQueries({ queryKey: ['days-off', doctorId] }),
      queryClient.invalidateQueries({ queryKey: ['doctor-week'] }),
    ]);
  }

  return useMutation({
    mutationFn: ({ date, isDayOff }: DayOffChange) =>
      isDayOff
        ? apiDelete(`/doctors/${doctorId}/days-off/${date}`)
        : apiPost(`/doctors/${doctorId}/days-off`, { from: date }),
    onSuccess: refreshWeek,
    onError: async (error) => {
      if (error instanceof ApiError && [400, 404, 409].includes(error.status)) {
        await refreshWeek();
      }
    },
  });
}
