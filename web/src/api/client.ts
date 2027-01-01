import { readToken } from '../auth/token-storage.ts';
import type { components } from './schema';

export type Service = components['schemas']['ServiceDto'];
export type User = components['schemas']['UserDto'];
export type Doctor = components['schemas']['DoctorDto'];
export type WorkingInterval = components['schemas']['WorkingIntervalDto'];
export type DayOff = components['schemas']['DayOffDto'];
export type Availability = components['schemas']['AvailabilityDto'];
export type Appointment = components['schemas']['AppointmentDto'];
export type DoctorAppointment = components['schemas']['DoctorAppointmentDto'];
export type Attendance =
  components['schemas']['MarkAttendanceDto']['attendance'];
export type CreateAppointmentRequest =
  components['schemas']['CreateAppointmentDto'];
export type LoginRequest = components['schemas']['LoginDto'];
export type LoginResponse = components['schemas']['LoginResponseDto'];
export type RegisterRequest = components['schemas']['RegisterDto'];

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>('GET', path);
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return request<T>('POST', path, body);
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return request<T>('PUT', path, body);
}

export async function apiDelete(path: string): Promise<void> {
  await send('DELETE', path);
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  body?: unknown,
): Promise<T> {
  const response = await send(method, path, body);
  return (await response.json()) as T;
}

async function send(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = readToken();
  if (token !== null) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (!response.ok) {
    throw new ApiError(response.status, await errorMessage(response));
  }

  return response;
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === 'object' && body !== null && 'message' in body) {
      const { message } = body;
      if (typeof message === 'string') {
        return message;
      }
      if (Array.isArray(message)) {
        return message.join('. ');
      }
    }
  } catch {
    return response.statusText;
  }
  return response.statusText;
}
