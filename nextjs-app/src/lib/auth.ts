'use client';

import type { Account, AuthResult } from './types';
import { ACCOUNT_COOKIE, REFRESH_COOKIE, TOKEN_COOKIE } from './cookie-names';

/**
 * Quản lý phiên đăng nhập phía client bằng cookie (không httpOnly) để:
 *  - Server Component đọc được qua next/headers cookies() khi SSR.
 *  - Client Component đọc được để gắn Bearer token cho axios + Socket.IO.
 *
 * Đây là cách đơn giản cho demo. Trong môi trường thật nên cân nhắc cookie
 * httpOnly + route handler để bảo mật token tốt hơn.
 */

export { TOKEN_COOKIE, REFRESH_COOKIE, ACCOUNT_COOKIE };

const MAX_AGE = 60 * 60 * 24 * 7; // 7 ngày

function setCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${MAX_AGE}; samesite=lax`;
}

function deleteCookie(name: string) {
  document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

export function saveSession(result: AuthResult) {
  setCookie(TOKEN_COOKIE, result.access_token);
  setCookie(REFRESH_COOKIE, result.refresh_token);
  setCookie(ACCOUNT_COOKIE, JSON.stringify(result.account));
}

export function updateTokens(accessToken: string, refreshToken: string) {
  setCookie(TOKEN_COOKIE, accessToken);
  setCookie(REFRESH_COOKIE, refreshToken);
}

export function clearSession() {
  deleteCookie(TOKEN_COOKIE);
  deleteCookie(REFRESH_COOKIE);
  deleteCookie(ACCOUNT_COOKIE);
}

export function getToken(): string | null {
  return readCookie(TOKEN_COOKIE);
}

export function getRefreshToken(): string | null {
  return readCookie(REFRESH_COOKIE);
}

export function getAccount(): Account | null {
  const raw = readCookie(ACCOUNT_COOKIE);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as Account;
  } catch {
    return null;
  }
}
