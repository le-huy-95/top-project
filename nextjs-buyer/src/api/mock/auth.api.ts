'use client';

import { mockApi, type Envelope } from './client';
import type { BuyerProfile } from '@/lib/types';

/** Phản hồi từ /auth/login và /auth/register của nestjs-mockdata. */
interface AuthResult {
  access_token: string;
  refresh_token: string;
  account: {
    id: string;
    email: string;
    externalId: string;
    accountType: 'buyer' | 'seller';
    shopId: string | null;
    displayName: string;
    avatarUrl: string | null;
  };
}

function toProfile(result: AuthResult): BuyerProfile {
  return {
    buyer_id: result.account.externalId,
    name: result.account.displayName,
    avatar_url: result.account.avatarUrl,
    token: result.access_token,
  };
}

/** Đăng nhập tài khoản người mua thật trên server (JWT). */
export async function loginBuyer(
  email: string,
  password: string,
): Promise<BuyerProfile> {
  const { data } = await mockApi.post<AuthResult>('/auth/login', {
    email,
    password,
  });
  return toProfile(data);
}

/** Đăng ký tài khoản người mua mới trên server và trả về phiên đã đăng nhập. */
export async function registerBuyer(
  email: string,
  displayName: string,
  password: string,
): Promise<BuyerProfile> {
  const { data } = await mockApi.post<AuthResult>('/auth/register', {
    email,
    password,
    displayName,
    accountType: 'buyer',
  });
  return toProfile(data);
}

/**
 * Upsert participant cho người mua (dùng buyer_id) để đồng bộ tên hiển thị với
 * dữ liệu hội thoại. Không bắt buộc cho đăng nhập nhưng giữ participant nhất quán.
 */
export async function ensureBuyerParticipant(
  buyerId: string,
  name?: string,
): Promise<BuyerProfile> {
  const { data } = await mockApi.post<Envelope<BuyerProfile>>(
    '/api/v2/buyer/login',
    { buyerId, name },
  );
  return data.response;
}
