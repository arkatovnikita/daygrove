import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, apiPost, type Appointment } from '../api/client.ts';

export function useCancelAppointment() {
  const queryClient = useQueryClient();

  function refreshList() {
    return queryClient.invalidateQueries({ queryKey: ['appointments'] });
  }

  return useMutation({
    mutationFn: (appointmentId: number) =>
      apiPost<Appointment>(`/appointments/${appointmentId}/cancel`),
    onSuccess: refreshList,
    onError: async (error) => {
      if (
        error instanceof ApiError &&
        (error.status === 400 || error.status === 409)
      ) {
        await refreshList();
      }
    },
  });
}
