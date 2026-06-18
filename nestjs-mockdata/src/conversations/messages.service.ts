import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Repository } from 'typeorm';
import { PushService } from '../push/push.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';

export interface MessageItem {
  message_id: string;
  from_id: string;
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
}

export interface MessageListResponse {
  message_list: MessageItem[];
  next_cursor: string;
  is_more: boolean;
}

export interface SendMessageResponse {
  message_id: string;
  status: 'success';
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
}

interface CursorPayload {
  offset: number;
}

@Injectable()
export class MessagesService {
  constructor(
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    private readonly pushService: PushService,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  /**
   * Buyer của một hội thoại luôn là conversation.toId (theo dữ liệu seed:
   * fromId = seller_shop, toId = buyer_xxxx), bất kể chiều của tin nhắn.
   */
  private buyerOf(conversation: Conversation): string {
    return conversation.toId;
  }

  async getMessage(
    shopId: string,
    conversationId: string,
    pageSize = 20,
    cursor?: string,
  ): Promise<MessageListResponse> {
    await this.getOwnedConversationOrThrow(shopId, conversationId);

    const offset = this.decodeCursor(cursor);
    const limit = pageSize + 1;

    // Sắp xếp mới -> cũ; cursor dùng để tải các tin nhắn cũ hơn.
    const rows = await this.messageRepository
      .createQueryBuilder('m')
      .where('m.conversation_id = :conversationId', { conversationId })
      .orderBy('m.timestamp', 'DESC')
      .addOrderBy('m.message_id', 'DESC')
      .skip(offset)
      .take(limit)
      .getMany();

    const hasMore = rows.length > pageSize;
    const pageRows = hasMore ? rows.slice(0, pageSize) : rows;

    return {
      message_list: pageRows.map((row) => this.toMessageItem(row)),
      next_cursor: hasMore
        ? this.encodeCursor({ offset: offset + pageSize })
        : '',
      is_more: hasMore,
    };
  }

  async sendMessage(
    shopId: string,
    conversationId: string,
    messageType: string,
    content: Record<string, unknown>,
  ): Promise<SendMessageResponse> {
    const conversation = await this.getOwnedConversationOrThrow(
      shopId,
      conversationId,
    );

    const now = Math.floor(Date.now() / 1000);
    const messageId = `msg_${randomUUID().replace(/-/g, '').slice(0, 16)}`;

    // Người bán gửi cho người mua: from = seller, to = buyer của hội thoại.
    const message = this.messageRepository.create({
      messageId,
      conversationId,
      shopId,
      fromId: conversation.fromId,
      toId: conversation.toId,
      messageType,
      content,
      timestamp: String(now),
    });
    await this.messageRepository.save(message);

    // Đồng bộ tin nhắn cuối cùng vào hội thoại để get_conversation_list nhất quán.
    conversation.lastMessageId = messageId;
    conversation.lastMessageContent = this.contentToText(messageType, content);
    conversation.lastMessageTimestamp = String(now);
    await this.conversationRepository.save(conversation);

    // Webchat Push: thông báo realtime cho ISV (seller -> buyer).
    void this.pushService.pushNewMessage(shopId, {
      conversation_id: conversationId,
      message_id: messageId,
      from_id: conversation.fromId,
      to_id: conversation.toId,
      message_type: messageType,
      content,
      timestamp: now,
    });

    // Realtime trực tiếp xuống app người mua (mô phỏng Shopee).
    this.realtimeGateway.emitNewMessage(this.buyerOf(conversation), shopId, {
      conversation_id: conversationId,
      message_id: messageId,
      from_id: conversation.fromId,
      to_id: conversation.toId,
      message_type: messageType,
      content,
      timestamp: now,
    });

    return {
      message_id: messageId,
      status: 'success',
      to_id: conversation.toId,
      message_type: messageType,
      content,
      timestamp: now,
    };
  }

  /**
   * Giả lập một tin nhắn ĐẾN từ người mua gửi cho người bán, dùng để
   * tạo dữ liệu realtime cho demo Webchat Push.
   */
  async simulateIncomingMessage(
    shopId: string,
    conversationId: string,
    messageType: string,
    content: Record<string, unknown>,
  ): Promise<SendMessageResponse> {
    const conversation = await this.getOwnedConversationOrThrow(
      shopId,
      conversationId,
    );

    const now = Math.floor(Date.now() / 1000);
    const messageId = `msg_${randomUUID().replace(/-/g, '').slice(0, 16)}`;

    // Người mua gửi cho người bán: from = buyer (toId), to = seller (fromId).
    const message = this.messageRepository.create({
      messageId,
      conversationId,
      shopId,
      fromId: conversation.toId,
      toId: conversation.fromId,
      messageType,
      content,
      timestamp: String(now),
    });
    await this.messageRepository.save(message);

    conversation.lastMessageId = messageId;
    conversation.lastMessageContent = this.contentToText(messageType, content);
    conversation.lastMessageTimestamp = String(now);
    conversation.unreadCount += 1;
    await this.conversationRepository.save(conversation);

    // Webchat Push: thông báo realtime cho ISV (buyer -> seller).
    void this.pushService.pushNewMessage(shopId, {
      conversation_id: conversationId,
      message_id: messageId,
      from_id: conversation.toId,
      to_id: conversation.fromId,
      message_type: messageType,
      content,
      timestamp: now,
    });

    // Realtime trực tiếp xuống app người mua (echo lại tin vừa gửi).
    this.realtimeGateway.emitNewMessage(this.buyerOf(conversation), shopId, {
      conversation_id: conversationId,
      message_id: messageId,
      from_id: conversation.toId,
      to_id: conversation.fromId,
      message_type: messageType,
      content,
      timestamp: now,
    });

    return {
      message_id: messageId,
      status: 'success',
      to_id: conversation.fromId,
      message_type: messageType,
      content,
      timestamp: now,
    };
  }

  private async getOwnedConversationOrThrow(
    shopId: string,
    conversationId: string,
  ): Promise<Conversation> {
    const conversation = await this.conversationRepository.findOne({
      where: { conversationId, shopId },
    });

    if (!conversation) {
      throw new NotFoundException(
        'Conversation not found or does not belong to this shop',
      );
    }

    return conversation;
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

  private toMessageItem(row: Message): MessageItem {
    return {
      message_id: row.messageId,
      from_id: row.fromId,
      to_id: row.toId,
      message_type: row.messageType,
      content: row.content ?? {},
      timestamp: Number(row.timestamp),
    };
  }

  private encodeCursor(payload: CursorPayload): string {
    return Buffer.from(JSON.stringify(payload)).toString('base64url');
  }

  private decodeCursor(cursor?: string): number {
    if (!cursor) {
      return 0;
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(cursor, 'base64url').toString('utf8'),
      ) as CursorPayload;

      return Number.isFinite(parsed.offset) && parsed.offset >= 0
        ? parsed.offset
        : 0;
    } catch {
      return 0;
    }
  }
}
