import type { Conversation } from './entities/conversation.entity';

export const CHAT_NEW_MESSAGE_EVENT = 'chat.new_message';

export interface ChatNewMessagePayload {
  conversationId: string;
  messageId: string;
  shopId: string;
  fromId: string;
  toId: string;
  messageType: string;
  content: Record<string, unknown>;
  timestamp: number;
  direction: 'in' | 'out';
}

export const CHAT_CONVERSATION_UPDATED_EVENT = 'chat.conversation_updated';

export interface ChatConversationUpdatedPayload {
  conversation: Conversation;
}
