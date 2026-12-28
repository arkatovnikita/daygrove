import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import {
  ApiError,
  apiPost,
  type Appointment,
  type CreateAppointmentRequest,
} from '../api/client.ts';

export function useBookAppointment() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: (request: CreateAppointmentRequest) =>
      apiPost<Appointment>('/appointments', request),
    onSuccess: async (appointment) => {
      await queryClient.invalidateQueries({ queryKey: ['availability'] });
      await navigate('/booked', { replace: true, state: appointment });
    },
    onError: async (error) => {
      if (
        error instanceof ApiError &&
        (error.status === 400 || error.status === 409)
      ) {
        await queryClient.invalidateQueries({ queryKey: ['availability'] });
      }
    },
  });
}
