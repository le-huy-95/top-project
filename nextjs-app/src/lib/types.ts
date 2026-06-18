export interface Account {
  id: string;
  username: string;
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
  partnerId: string;
  connectedAt: string;
  updatedAt: string;
}

export interface Conversation {
  id: string;
  conversationId: string;
  shopId: string;
  toId: string;
  fromId: string;
  lastMessageId: string;
  lastMessageContent: string;
  unreadCount: number;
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
