'use client';

import { mockApi, type Envelope } from './client';
import type { BuyerShop } from '@/lib/types';

/** Lấy danh sách các shop KHÔNG phải do người mua hiện tại tạo (để nhắn tin). */
export async function fetchOtherShops(buyerId: string): Promise<BuyerShop[]> {
  const { data } = await mockApi.get<Envelope<{ shop_list: BuyerShop[] }>>(
    '/api/v2/buyer/shops',
    { params: { buyer_id: buyerId } },
  );
  return data.response.shop_list;
}

/** Lấy TẤT CẢ shop đang có (kèm cờ is_mine) để hiển thị ở trang quản lý shop. */
export async function fetchAllShops(buyerId: string): Promise<BuyerShop[]> {
  const { data } = await mockApi.get<Envelope<{ shop_list: BuyerShop[] }>>(
    '/api/v2/buyer/shops',
    { params: { buyer_id: buyerId, scope: 'all' } },
  );
  return data.response.shop_list;
}

/** Tạo shop mới do người mua khởi tạo (lưu dữ liệu thật trên server). */
export async function createShop(
  buyerId: string,
  shopName: string,
  description?: string,
  logoUrl?: string,
): Promise<BuyerShop> {
  const { data } = await mockApi.post<Envelope<BuyerShop>>(
    '/api/v2/buyer/shops',
    { buyerId, shopName, description, logoUrl },
  );
  return data.response;
}
