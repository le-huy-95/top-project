'use client';

import { mockApi, type Envelope } from './client';
import type { BuyerConversation, BuyerMessage } from '@/lib/types';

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

/** Đánh dấu hội thoại đã đọc (trạng thái "Đã xem"). */
export async function markConversationRead(
  buyerId: string,
  conversationId: string,
): Promise<{ buyer_last_read_timestamp: number }> {
  const { data } = await mockApi.post<
    Envelope<{ buyer_last_read_timestamp: number }>
  >('/api/v2/buyer/conversations/read', { buyerId, conversationId });
  return data.response;
}

/** Bắt đầu (hoặc lấy lại) hội thoại giữa người mua và một shop. */
export async function startConversation(
  buyerId: string,
  shopId: string,
): Promise<BuyerConversation> {
  const { data } = await mockApi.post<Envelope<BuyerConversation>>(
    '/api/v2/buyer/conversations',
    { buyerId, shopId },
  );
  return data.response;
}
