'use client';

import { api } from './client';
import type { ChatMessage, Conversation } from '@/lib/types';

export interface SendMessagePayload {
  conversationId: string;
  messageType: string;
  content: Record<string, unknown>;
}

export interface SendMessageResult {
  message_id: string;
  to_id: string;
  timestamp: number;
}

/** Đồng bộ hội thoại từ Shopee mock (bỏ qua lỗi sync). */
export async function syncConversations(): Promise<void> {
  await api.post('/chat/sync').catch(() => undefined);
}

/** Lấy danh sách hội thoại, lọc theo shop nếu có. */
export async function getConversations(
  shopId?: string | null,
): Promise<Conversation[]> {
  const { data } = await api.get<Conversation[]>('/chat/conversations', {
    params: shopId ? { shopId } : undefined,
  });
  return data;
}

/** Lấy tin nhắn của một hội thoại. */
export async function getMessages(
  conversationId: string,
): Promise<ChatMessage[]> {
  const { data } = await api.get<ChatMessage[]>(
    `/chat/conversations/${conversationId}/messages`,
  );
  return data;
}

/** Gửi tin nhắn cho người mua. */
export async function sendMessage(
  payload: SendMessagePayload,
): Promise<SendMessageResult> {
  const { data } = await api.post<SendMessageResult>('/chat/send', payload);
  return data;
}
