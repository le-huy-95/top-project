import axios from 'axios';
import { cookies } from 'next/headers';
import { API_BASE_URL } from './config';
import { ACCOUNT_COOKIE, TOKEN_COOKIE } from './cookie-names';
import type { Account } from './types';

/**
 * Tiện ích gọi API phía SERVER (Server Components / Route Handlers).
 * Đọc token từ cookie request để render sẵn dữ liệu (SSR) trước khi
 * trả HTML về client.
 */

export async function getServerToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(TOKEN_COOKIE)?.value ?? null;
}

export async function getServerAccount(): Promise<Account | null> {
  const store = await cookies();
  const raw = store.get(ACCOUNT_COOKIE)?.value;
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw) as Account;
  } catch {
    return null;
  }
}

/**
 * GET có kèm Bearer token từ cookie. Trả về null nếu chưa đăng nhập hoặc
 * backend lỗi (để trang vẫn render được và client tự thử lại).
 */
export async function serverGet<T>(path: string): Promise<T | null> {
  const token = await getServerToken();
  if (!token) {
    return null;
  }
  try {
    const { data } = await axios.get<T>(`${API_BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 5000,
    });
    return data;
  } catch {
    return null;
  }
}
