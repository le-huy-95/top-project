import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Conversation } from '../conversations/entities/conversation.entity';
import { Message } from '../conversations/entities/message.entity';
import { Shop } from '../conversations/entities/shop.entity';
import { MessagesService } from '../conversations/messages.service';
import { AuthUser } from '../auth/jwt-payload.interface';

export interface ChatConversationItem {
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

export interface ChatMessageItem {
  message_id: string;
  conversation_id: string;
  from_id: string;
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
  // direction theo góc nhìn của user đang đăng nhập.
  direction: 'in' | 'out';
}

/**
 * Tầng chat dùng chung cho cả người mua và người bán (đã đăng nhập bằng JWT).
 * Phân quyền theo accountType: seller thao tác theo shop_id, buyer theo
 * external_id (chỉ thấy hội thoại mà mình là người tham gia).
 */
@Injectable()
export class ChatService {
  private readonly defaultShopId: string;

  constructor(
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,
    private readonly messagesService: MessagesService,
    private readonly configService: ConfigService,
  ) {
    this.defaultShopId = this.configService.get<string>(
      'MOCK_SHOP_ID',
      '12345678',
    );
  }

  private sellerShopId(user: AuthUser): string {
    return user.shopId ?? this.defaultShopId;
  }

  async listConversations(user: AuthUser): Promise<ChatConversationItem[]> {
    const conversations =
      user.accountType === 'seller'
        ? await this.conversationRepository.find({
            where: { shopId: this.sellerShopId(user) },
            order: { lastMessageTimestamp: 'DESC' },
          })
        : await this.conversationRepository.find({
            where: { toId: user.externalId },
            order: { lastMessageTimestamp: 'DESC' },
          });

    const shopCache = new Map<string, Shop | null>();
    const items: ChatConversationItem[] = [];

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

  async listMessages(
    user: AuthUser,
    conversationId: string,
  ): Promise<ChatMessageItem[]> {
    await this.getAccessibleConversationOrThrow(user, conversationId);

    const rows = await this.messageRepository.find({
      where: { conversationId },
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
      direction: row.fromId === user.externalId ? 'out' : 'in',
    }));
  }

  async sendMessage(
    user: AuthUser,
    conversationId: string,
    messageType: string,
    content: Record<string, unknown>,
  ): Promise<ChatMessageItem> {
    const conversation = await this.getAccessibleConversationOrThrow(
      user,
      conversationId,
    );

    // Seller gửi đi (sendMessage), buyer gửi vào (simulateIncomingMessage).
    const response =
      user.accountType === 'seller'
        ? await this.messagesService.sendMessage(
            conversation.shopId,
            conversationId,
            messageType,
            content,
          )
        : await this.messagesService.simulateIncomingMessage(
            conversation.shopId,
            conversationId,
            messageType,
            content,
          );

    const fromId =
      user.accountType === 'seller' ? conversation.fromId : conversation.toId;
    const toId =
      user.accountType === 'seller' ? conversation.toId : conversation.fromId;

    return {
      message_id: response.message_id,
      conversation_id: conversationId,
      from_id: fromId,
      to_id: toId,
      message_type: response.message_type,
      content: response.content,
      timestamp: response.timestamp,
      direction: 'out',
    };
  }

  async markRead(user: AuthUser, conversationId: string): Promise<void> {
    const conversation = await this.getAccessibleConversationOrThrow(
      user,
      conversationId,
    );

    if (conversation.unreadCount !== 0) {
      conversation.unreadCount = 0;
      await this.conversationRepository.save(conversation);
    }
  }

  private async getAccessibleConversationOrThrow(
    user: AuthUser,
    conversationId: string,
  ): Promise<Conversation> {
    const conversation = await this.conversationRepository.findOne({
      where: { conversationId },
    });

    if (!conversation) {
      throw new NotFoundException('Không tìm thấy hội thoại');
    }

    const allowed =
      user.accountType === 'seller'
        ? conversation.shopId === this.sellerShopId(user)
        : conversation.toId === user.externalId ||
          conversation.fromId === user.externalId;

    if (!allowed) {
      throw new ForbiddenException('Bạn không có quyền truy cập hội thoại này');
    }

    return conversation;
  }
}
