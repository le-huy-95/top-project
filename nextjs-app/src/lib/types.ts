export interface Account {
  id: string;
  email: string;
  externalId: string;
  accountType: 'seller' | 'buyer';
  shopId: string | null;
  displayName: string;
}

export interface AuthResult {
  access_token: string;
  refresh_token: string;
  account: Account;
}

export interface ShopeeCredentialView {
  id: string;
  shopId: string;
  shopName: string;
  partnerId: string;
  connectedAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: string;
  conversationId: string;
  shopId: string;
  shopName: string;
  toId: string;
  fromId: string;
  lastMessageId: string;
  lastMessageContent: string;
  unreadCount: number;
  buyerLastReadTimestamp: string;
  sellerLastReadTimestamp: string;
  lastMessageTimestamp: string;
  createdAt: string;
  updatedAt: string;
}

export type MessageDirection = 'in' | 'out';

export interface ChatMessage {
  id: string;
  messageId: string;
  conversationId: string;
  shopId: string;
  fromId: string;
  toId: string;
  messageType: string;
  content: Record<string, unknown>;
  direction: MessageDirection;
  timestamp: string;
  createdAt: string;
}

/** Payload realtime new_message phát từ nestjs-app Socket.IO. */
export interface NewMessageEvent {
  conversationId: string;
  messageId: string;
  shopId: string;
  fromId: string;
  toId: string;
  messageType: string;
  content: Record<string, unknown>;
  timestamp: number;
  direction: MessageDirection;
}

/** Payload realtime conversation_read phát từ nestjs-app Socket.IO. */
export interface ConversationReadEvent {
  conversation_id: string;
  reader: 'buyer' | 'seller';
  last_read_timestamp: number;
}

/** Trích nội dung text hiển thị từ content của tin nhắn. */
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
