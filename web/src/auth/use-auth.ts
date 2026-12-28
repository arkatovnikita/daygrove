import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ApiError,
  apiGet,
  apiPost,
  type LoginRequest,
  type LoginResponse,
  type RegisterRequest,
  type User,
} from '../api/client.ts';
import { forgetToken, readToken, saveToken } from './token-storage.ts';

const CURRENT_USER_KEY = ['current-user'];

async function fetchCurrentUser(): Promise<User | null> {
  if (readToken() === null) {
    return null;
  }

  try {
    return await apiGet<User>('/auth/me');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      forgetToken();
      return null;
    }
    throw error;
  }
}

export function useAuth() {
  const queryClient = useQueryClient();
  const { data: user, isPending } = useQuery({
    queryKey: CURRENT_USER_KEY,
    queryFn: fetchCurrentUser,
    staleTime: Infinity,
  });

  async function logIn(credentials: LoginRequest): Promise<void> {
    const { accessToken } = await apiPost<LoginResponse>(
      '/auth/login',
      credentials,
    );
    saveToken(accessToken);
    queryClient.setQueryData(CURRENT_USER_KEY, await fetchCurrentUser());
  }

  async function register(details: RegisterRequest): Promise<void> {
    await apiPost<User>('/auth/register', details);
    await logIn({ email: details.email, password: details.password });
  }

  function logOut(): void {
    forgetToken();
    queryClient.setQueryData(CURRENT_USER_KEY, null);
  }

  return { user: user ?? null, isPending, logIn, logOut, register };
}
