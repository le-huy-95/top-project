'use client';

import { api } from './client';
import type { AuthResult } from '@/lib/types';

export type AuthMode = 'login' | 'register';

export interface AuthPayload {
  email: string;
  password: string;
  displayName?: string;
}

/** Đăng nhập hoặc đăng ký tài khoản người bán trên nestjs-app. */
export async function authenticate(
  mode: AuthMode,
  payload: AuthPayload,
): Promise<AuthResult> {
  const { data } = await api.post<AuthResult>(`/auth/${mode}`, payload);
  return data;
}
