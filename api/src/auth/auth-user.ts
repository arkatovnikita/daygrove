import type { Request } from 'express';

export type Role = 'client' | 'doctor' | 'admin';

export interface AccessTokenPayload {
  sub: number;
  role: Role;
}

export interface AuthUser {
  id: number;
  role: Role;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}
