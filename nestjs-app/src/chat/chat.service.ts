import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  CHAT_CONVERSATION_READ_EVENT,
  CHAT_CONVERSATION_UPDATED_EVENT,
  CHAT_NEW_MESSAGE_EVENT,
  ChatConversationReadPayload,
  ChatConversationUpdatedPayload,
  ChatNewMessagePayload,
} from './chat.events';
import { ChatMessage } from './entities/chat-message.entity';
import { Conversation } from './entities/conversation.entity';
import { ShopeeConversationItem } from './shopee-client.service';

export interface IngestMessageInput {
  conversation_id: string;
  message_id: string;
  from_id: string;
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);

  constructor(
    @InjectRepository(ChatMessage)
    private readonly messageRepository: Repository<ChatMessage>,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  /**
   * Nhận tin nhắn từ Webchat Push: lưu idempotent theo message_id,
   * cập nhật conversation, rồi phát sự kiện nội bộ cho Socket.IO Gateway.
   */
  async ingestPushMessage(
    shopId: string,
    input: IngestMessageInput,
  ): Promise<{ stored: boolean }> {
    const existing = await this.messageRepository.findOne({
      where: { messageId: input.message_id },
    });
    if (existing) {
      this.logger.debug(`Duplicate push ignored: ${input.message_id}`);
      return { stored: false };
    }

    const direction = input.from_id.startsWith('buyer') ? 'in' : 'out';

    const message = this.messageRepository.create({
      messageId: input.message_id,
      conversationId: input.conversation_id,
      shopId,
      fromId: input.from_id,
      toId: input.to_id,
      messageType: input.message_type,
      content: input.content ?? {},
      direction,
      timestamp: String(input.timestamp),
    });
    await this.messageRepository.save(message);

    const conversation = await this.touchConversation(shopId, input, direction);

    const payload: ChatNewMessagePayload = {
      conversationId: input.conversation_id,
      messageId: input.message_id,
      shopId,
      fromId: input.from_id,
      toId: input.to_id,
      messageType: input.message_type,
      content: input.content ?? {},
      timestamp: input.timestamp,
      direction,
    };
    this.eventEmitter.emit(CHAT_NEW_MESSAGE_EVENT, payload);
    this.eventEmitter.emit(CHAT_CONVERSATION_UPDATED_EVENT, {
      conversation,
    } satisfies ChatConversationUpdatedPayload);

    return { stored: true };
  }

  private contentToText(
    messageType: string,
    content: Record<string, unknown>,
  ): string {
    if (messageType === 'text' && typeof content?.text === 'string') {
      return content.text;
    }
    return `[${messageType}]`;
  }

  private async touchConversation(
    shopId: string,
    input: IngestMessageInput,
    direction: 'in' | 'out',
  ): Promise<Conversation> {
    let conversation = await this.conversationRepository.findOne({
      where: { conversationId: input.conversation_id },
    });

    if (!conversation) {
      // seller là phía không phải buyer.
      const sellerId = input.from_id.startsWith('buyer')
        ? input.to_id
        : input.from_id;
      const buyerId = input.from_id.startsWith('buyer')
        ? input.from_id
        : input.to_id;
      conversation = this.conversationRepository.create({
        conversationId: input.conversation_id,
        shopId,
        fromId: sellerId,
        toId: buyerId,
        unreadCount: 0,
      });
    }

    conversation.lastMessageId = input.message_id;
    conversation.lastMessageContent = this.contentToText(
      input.message_type,
      input.content ?? {},
    );
    conversation.lastMessageTimestamp = String(input.timestamp);
    // Chỉ tin nhắn của người khác ('in' = từ buyer) mà mình chưa đọc mới báo đỏ.
    // Tin do chính seller gửi ('out') nghĩa là mình đang xem hội thoại -> coi như đã
    // đọc hết và xoá badge, tránh tự báo đỏ trên tin nhắn của chính mình.
    if (direction === 'in') {
      conversation.unreadCount += 1;
    } else {
      conversation.unreadCount = 0;
    }
    return this.conversationRepository.save(conversation);
  }

  async upsertConversationFromShopee(
    shopId: string,
    item: ShopeeConversationItem,
    shopName?: string,
  ): Promise<void> {
    let conversation = await this.conversationRepository.findOne({
      where: { conversationId: item.conversation_id },
    });
    if (!conversation) {
      conversation = this.conversationRepository.create({
        conversationId: item.conversation_id,
      });
    }
    conversation.shopId = shopId;
    if (shopName) {
      conversation.shopName = shopName;
    }
    conversation.fromId = item.from_id;
    conversation.toId = item.to_id;
    conversation.lastMessageId = item.last_message_id;
    conversation.lastMessageContent = item.last_message_content;
    conversation.unreadCount = item.unread_count;
    if (item.buyer_last_read_timestamp !== undefined) {
      conversation.buyerLastReadTimestamp = String(
        item.buyer_last_read_timestamp,
      );
    }
    if (item.seller_last_read_timestamp !== undefined) {
      conversation.sellerLastReadTimestamp = String(
        item.seller_last_read_timestamp,
      );
    }
    conversation.lastMessageTimestamp = String(item.last_message_timestamp);
    await this.conversationRepository.save(conversation);
  }

  listConversationsForSeller(shopId: string): Promise<Conversation[]> {
    return this.conversationRepository.find({
      where: { shopId },
      order: { lastMessageTimestamp: 'DESC' },
    });
  }

  /**
   * Liệt kê hội thoại của TẤT CẢ shop đã đồng bộ (partner quản lý nhiều shop).
   * Dùng cho người bán để thấy toàn bộ hội thoại thực tế từ Shopee mock.
   */
  listAllConversations(): Promise<Conversation[]> {
    return this.conversationRepository.find({
      order: { lastMessageTimestamp: 'DESC' },
    });
  }

  listConversationsForBuyer(buyerExternalId: string): Promise<Conversation[]> {
    return this.conversationRepository.find({
      where: { toId: buyerExternalId },
      order: { lastMessageTimestamp: 'DESC' },
    });
  }

  listMessages(conversationId: string): Promise<ChatMessage[]> {
    return this.messageRepository.find({
      where: { conversationId },
      order: { timestamp: 'ASC' },
    });
  }

  getConversation(conversationId: string): Promise<Conversation | null> {
    return this.conversationRepository.findOne({
      where: { conversationId },
    });
  }

  /**
   * Đánh dấu hội thoại đã đọc (reset unread) và phát lại sự kiện
   * conversation.updated để các client đồng bộ badge realtime.
   */
  async markConversationRead(
    conversationId: string,
  ): Promise<Conversation | null> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) {
      return null;
    }
    const now = Math.floor(Date.now() / 1000);
    conversation.unreadCount = 0;
    conversation.sellerLastReadTimestamp = String(now);
    await this.conversationRepository.save(conversation);

    this.eventEmitter.emit(CHAT_CONVERSATION_UPDATED_EVENT, {
      conversation,
    } satisfies ChatConversationUpdatedPayload);
    this.emitReadEvent(conversation, 'seller', now);
    return conversation;
  }

  /**
   * Áp dụng sự kiện "đã đọc" nhận từ Shopee mock (webhook code=5). Cập nhật
   * mốc đọc tương ứng rồi phát realtime để dashboard người bán hiển thị "Đã xem".
   */
  async applyRemoteRead(
    conversationId: string,
    reader: 'buyer' | 'seller',
    lastReadTimestamp: number,
  ): Promise<void> {
    const conversation = await this.getConversation(conversationId);
    if (!conversation) {
      return;
    }

    if (reader === 'buyer') {
      conversation.buyerLastReadTimestamp = String(lastReadTimestamp);
    } else {
      conversation.sellerLastReadTimestamp = String(lastReadTimestamp);
    }
    await this.conversationRepository.save(conversation);

    this.emitReadEvent(conversation, reader, lastReadTimestamp);
  }

  private emitReadEvent(
    conversation: Conversation,
    reader: 'buyer' | 'seller',
    lastReadTimestamp: number,
  ): void {
    this.eventEmitter.emit(CHAT_CONVERSATION_READ_EVENT, {
      conversationId: conversation.conversationId,
      shopId: conversation.shopId,
      toId: conversation.toId,
      fromId: conversation.fromId,
      reader,
      lastReadTimestamp,
    } satisfies ChatConversationReadPayload);
  }
}
