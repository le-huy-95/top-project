'use client';

import type { BuyerProfile } from './types';

/**
 * Phiên người mua lưu ở localStorage. Việc xác thực (đăng nhập/đăng ký) được
 * thực hiện thật trên server nestjs-mockdata qua /auth/login và /auth/register;
 * ở client chỉ lưu lại hồ sơ + token trả về để dùng cho chat realtime.
 */
const KEY = 'buyer_profile';

export function saveBuyer(profile: BuyerProfile) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(KEY, JSON.stringify(profile));
}

export function getBuyer(): BuyerProfile | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as BuyerProfile;
  } catch {
    return null;
  }
}

/**
 * Đăng xuất: xoá SẠCH toàn bộ dữ liệu lưu phía client (localStorage,
 * sessionStorage và mọi cookie) để không còn dấu vết phiên người mua.
 */
export function clearBuyer() {
  if (typeof window === 'undefined') return;

  window.localStorage.removeItem(KEY);

  try {
    window.localStorage.clear();
  } catch {
    // bỏ qua nếu trình duyệt chặn truy cập localStorage
  }
  try {
    window.sessionStorage.clear();
  } catch {
    // bỏ qua nếu trình duyệt chặn truy cập sessionStorage
  }

  if (typeof document !== 'undefined') {
    const cookies = document.cookie.split('; ');
    for (const cookie of cookies) {
      const name = cookie.split('=')[0]?.trim();
      if (!name) continue;
      document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
      document.cookie = `${name}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
    }
  }
}
