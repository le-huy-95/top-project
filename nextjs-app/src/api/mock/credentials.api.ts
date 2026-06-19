'use client';

import { api } from './client';
import type { ShopeeCredentialView } from '@/lib/types';

export interface SaveCredentialPayload {
  userId: string;
  shopId: string;
  shopName?: string;
  accessToken: string;
  refreshToken: string;
  partnerId: string;
}

/** Lấy danh sách shop Shopee đã kết nối của tài khoản hiện tại. */
export async function getCredentials(): Promise<ShopeeCredentialView[]> {
  const { data } = await api.get<ShopeeCredentialView[]>('/shopee/credentials');
  return data;
}

/** Lưu uỷ quyền (credential) Shopee vừa đăng nhập vào nestjs-app. */
export async function saveCredential(
  payload: SaveCredentialPayload,
): Promise<void> {
  await api.post('/shopee/credentials', payload);
}
