export interface BuyerProfile {
  buyer_id: string;
  name: string;
  avatar_url: string | null;
  token: string;
}

export interface BuyerConversation {
  conversation_id: string;
  shop_id: string;
  shop_name: string;
  shop_avatar: string | null;
  seller_id: string;
  buyer_id: string;
  last_message_id: string;
  last_message_content: string;
  unread_count: number;
  last_message_timestamp: number;
}

export type Direction = 'in' | 'out';

export interface BuyerMessage {
  message_id: string;
  conversation_id: string;
  from_id: string;
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
  direction: Direction;
}

/** Payload realtime new_message phát từ mock RealtimeGateway. */
export interface RealtimeMessage {
  conversation_id: string;
  message_id: string;
  from_id: string;
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
}

export function messageText(
  messageType: string,
  content: Record<string, unknown>,
): string {
  if (messageType === 'text' && typeof content?.text === 'string') {
    return content.text;
  }
  if (messageType === 'image' && typeof content?.url === 'string') {
    return '[Hình ảnh]';
  }
  return `[${messageType}]`;
}
