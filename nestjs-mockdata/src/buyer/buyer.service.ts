import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Conversation } from '../conversations/entities/conversation.entity';
import { Message } from '../conversations/entities/message.entity';
import { Participant } from '../conversations/entities/participant.entity';
import { Shop } from '../conversations/entities/shop.entity';
import { MessagesService } from '../conversations/messages.service';

export interface BuyerProfile {
  buyer_id: string;
  name: string;
  avatar_url: string | null;
  token: string;
}

export interface BuyerConversationItem {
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

export interface BuyerMessageItem {
  message_id: string;
  conversation_id: string;
  from_id: string;
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
  // direction từ góc nhìn người mua: 'out' = buyer gửi, 'in' = seller gửi.
  direction: 'in' | 'out';
}

/**
 * Tầng dịch vụ cho người mua. Không dùng HMAC (đó là cơ chế của ISV/seller),
 * mà xác thực đơn giản theo buyer_id để demo. Mỗi buyer chỉ thấy các hội thoại
 * mà mình là người nhận (conversation.toId === buyerId).
 */
@Injectable()
export class BuyerService {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,
    private readonly messagesService: MessagesService,
  ) {}

  async login(
    buyerId?: string,
    name?: string,
  ): Promise<BuyerProfile> {
    const id = buyerId?.trim() || 'buyer_1001';

    let participant = await this.participantRepository.findOne({
      where: { participantId: id },
    });

    if (!participant) {
      participant = this.participantRepository.create({
        participantId: id,
        type: 'buyer',
        name: name?.trim() || id,
        shopId: null,
        avatarUrl: null,
      });
      participant = await this.participantRepository.save(participant);
    } else if (name?.trim() && participant.name !== name.trim()) {
      participant.name = name.trim();
      participant = await this.participantRepository.save(participant);
    }

    return {
      buyer_id: participant.participantId,
      name: participant.name,
      avatar_url: participant.avatarUrl,
      token: participant.participantId,
    };
  }

  async listConversations(buyerId: string): Promise<BuyerConversationItem[]> {
    const conversations = await this.conversationRepository.find({
      where: { toId: buyerId },
      order: { lastMessageTimestamp: 'DESC' },
    });

    const shopCache = new Map<string, Shop | null>();

    const items: BuyerConversationItem[] = [];
    for (const conv of conversations) {
      let shop = shopCache.get(conv.shopId);
      if (shop === undefined) {
        shop = await this.shopRepository.findOne({
          where: { shopId: conv.shopId },
        });
        shopCache.set(conv.shopId, shop);
      }

      items.push({
        conversation_id: conv.conversationId,
        shop_id: conv.shopId,
        shop_name: shop?.shopName ?? `Shop ${conv.shopId}`,
        shop_avatar: shop?.logoUrl ?? null,
        seller_id: conv.fromId,
        buyer_id: conv.toId,
        last_message_id: conv.lastMessageId,
        last_message_content: conv.lastMessageContent,
        unread_count: conv.unreadCount,
        last_message_timestamp: Number(conv.lastMessageTimestamp),
      });
    }

    return items;
  }

  async getMessages(
    buyerId: string,
    conversationId: string,
  ): Promise<BuyerMessageItem[]> {
    const conversation = await this.getOwnedConversationOrThrow(
      buyerId,
      conversationId,
    );

    const rows = await this.messageRepository.find({
      where: { conversationId: conversation.conversationId },
      order: { timestamp: 'ASC' },
    });

    return rows.map((row) => ({
      message_id: row.messageId,
      conversation_id: row.conversationId,
      from_id: row.fromId,
      to_id: row.toId,
      message_type: row.messageType,
      content: row.content ?? {},
      timestamp: Number(row.timestamp),
      direction: row.fromId === buyerId ? 'out' : 'in',
    }));
  }

  /**
   * Người mua gửi tin nhắn cho người bán. Tái sử dụng simulateIncomingMessage
   * để: (1) lưu DB, (2) đẩy webhook push sang ISV/nestjs-app (seller realtime),
   * (3) emit realtime xuống chính buyer (echo) qua RealtimeGateway.
   */
  async send(
    buyerId: string,
    conversationId: string,
    messageType: string,
    content: Record<string, unknown>,
  ): Promise<BuyerMessageItem> {
    const conversation = await this.getOwnedConversationOrThrow(
      buyerId,
      conversationId,
    );

    const response = await this.messagesService.simulateIncomingMessage(
      conversation.shopId,
      conversationId,
      messageType,
      content,
    );

    return {
      message_id: response.message_id,
      conversation_id: conversationId,
      from_id: buyerId,
      to_id: conversation.fromId,
      message_type: response.message_type,
      content: response.content,
      timestamp: response.timestamp,
      direction: 'out',
    };
  }

  private async getOwnedConversationOrThrow(
    buyerId: string,
    conversationId: string,
  ): Promise<Conversation> {
    const conversation = await this.conversationRepository.findOne({
      where: { conversationId },
    });

    if (!conversation) {
      throw new NotFoundException('Không tìm thấy hội thoại');
    }

    if (conversation.toId !== buyerId) {
      throw new ForbiddenException('Hội thoại không thuộc về người mua này');
    }

    return conversation;
  }
}
