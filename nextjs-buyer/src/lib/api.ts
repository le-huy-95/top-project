'use client';

import axios from 'axios';
import { MOCK_BASE_URL } from './config';
import type {
  BuyerConversation,
  BuyerMessage,
  BuyerProfile,
} from './types';

/** Axios instance gọi sang Shopee mock (nestjs-mockdata) cho phía người mua. */
export const mockApi = axios.create({
  baseURL: MOCK_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

interface Envelope<T> {
  error: string;
  message: string;
  response: T;
}

/** Phản hồi từ /auth/login và /auth/register của nestjs-mockdata. */
interface AuthResult {
  access_token: string;
  refresh_token: string;
  account: {
    id: string;
    username: string;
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
  username: string,
  password: string,
): Promise<BuyerProfile> {
  const { data } = await mockApi.post<AuthResult>('/auth/login', {
    username,
    password,
  });
  return toProfile(data);
}

/** Đăng ký tài khoản người mua mới trên server và trả về phiên đã đăng nhập. */
export async function registerBuyer(
  username: string,
  displayName: string,
  password: string,
): Promise<BuyerProfile> {
  const { data } = await mockApi.post<AuthResult>('/auth/register', {
    username,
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

export async function fetchConversations(
  buyerId: string,
): Promise<BuyerConversation[]> {
  const { data } = await mockApi.get<
    Envelope<{ conversation_list: BuyerConversation[] }>
  >('/api/v2/buyer/conversations', { params: { buyer_id: buyerId } });
  return data.response.conversation_list;
}

export async function fetchMessages(
  buyerId: string,
  conversationId: string,
): Promise<BuyerMessage[]> {
  const { data } = await mockApi.get<
    Envelope<{ message_list: BuyerMessage[] }>
  >('/api/v2/buyer/messages', {
    params: { buyer_id: buyerId, conversation_id: conversationId },
  });
  return data.response.message_list;
}

export async function sendBuyerMessage(
  buyerId: string,
  conversationId: string,
  text: string,
): Promise<BuyerMessage> {
  const { data } = await mockApi.post<Envelope<BuyerMessage>>(
    '/api/v2/buyer/send',
    {
      buyerId,
      conversationId,
      messageType: 'text',
      content: { text },
    },
  );
  return data.response;
}

export function getErrorMessage(error: unknown, fallback = 'Đã có lỗi xảy ra'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string | string[] } | undefined;
    if (data?.message) {
      return Array.isArray(data.message) ? data.message.join(', ') : data.message;
    }
    return error.message;
  }
  return fallback;
}
