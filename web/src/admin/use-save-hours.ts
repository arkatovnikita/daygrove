import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiPut, type WorkingInterval } from '../api/client.ts';

export function useSaveHours(doctorId: number) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (intervals: WorkingInterval[]) =>
      apiPut<WorkingInterval[]>(`/doctors/${doctorId}/working-hours`, {
        intervals,
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ['working-hours', doctorId],
      }),
    onError: async (error) => {
      if (error instanceof ApiError && error.status === 409) {
        await queryClient.invalidateQueries({ queryKey: ['doctor-week'] });
      }
    },
  });
}
