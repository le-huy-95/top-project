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

export function clearBuyer() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(KEY);
}
