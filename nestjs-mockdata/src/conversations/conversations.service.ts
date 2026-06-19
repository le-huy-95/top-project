import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { Conversation } from './entities/conversation.entity';
import { Shop } from './entities/shop.entity';

export interface ShopListItem {
  shop_id: string;
  shop_name: string;
  region: string;
  status: string;
}

export interface ConversationItem {
  conversation_id: string;
  to_id: string;
  from_id: string;
  last_message_id: string;
  last_message_content: string;
  unread_count: number;
  buyer_last_read_timestamp: number;
  seller_last_read_timestamp: number;
  last_message_timestamp: number;
}

export interface ConversationListResponse {
  conversation_list: ConversationItem[];
  next_cursor: string;
  is_more: boolean;
}

export interface ReadConversationResponse {
  conversation_id: string;
  unread_count: number;
  status: 'success';
}

interface CursorPayload {
  offset: number;
}

@Injectable()
export class ConversationsService {
  constructor(
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,
    private readonly realtimeGateway: RealtimeGateway,
  ) {}

  /**
   * Liệt kê tất cả shop đang tồn tại để ISV (nestjs-app) biết cần đồng bộ
   * hội thoại cho những shop nào. Trong demo chỉ có một partner nên trả về tất cả.
   */
  async listShops(): Promise<ShopListItem[]> {
    const shops = await this.shopRepository.find({
      order: { createdAt: 'DESC' },
    });
    return shops.map((shop) => ({
      shop_id: shop.shopId,
      shop_name: shop.shopName,
      region: shop.region,
      status: shop.status,
    }));
  }

  async getConversationList(
    shopId: string,
    pageSize = 10,
    cursor?: string,
  ): Promise<ConversationListResponse> {
    const offset = this.decodeCursor(cursor);
    const limit = pageSize + 1;

    const rows = await this.conversationRepository
      .createQueryBuilder('c')
      .where('c.shop_id = :shopId', { shopId })
      .orderBy('c.last_message_timestamp', 'DESC')
      .addOrderBy('c.conversation_id', 'DESC')
      .skip(offset)
      .take(limit)
      .getMany();

    const hasMore = rows.length > pageSize;
    const pageRows = hasMore ? rows.slice(0, pageSize) : rows;

    return {
      conversation_list: pageRows.map((row) => this.toConversationItem(row)),
      next_cursor: hasMore
        ? this.encodeCursor({ offset: offset + pageSize })
        : '',
      is_more: hasMore,
    };
  }

  /**
   * Người bán (qua ISV/nestjs-app) đánh dấu đã đọc hội thoại: reset badge chưa
   * đọc và cập nhật mốc seller_last_read_timestamp, rồi báo realtime cho người
   * mua để hiển thị "Đã xem" trên các tin người mua đã gửi.
   */
  async markConversationRead(
    shopId: string,
    conversationId: string,
  ): Promise<ReadConversationResponse> {
    const conversation = await this.conversationRepository.findOne({
      where: { conversationId, shopId },
    });

    if (!conversation) {
      throw new NotFoundException(
        'Conversation not found or does not belong to this shop',
      );
    }

    const now = Math.floor(Date.now() / 1000);
    conversation.unreadCount = 0;
    conversation.sellerLastReadTimestamp = String(now);
    await this.conversationRepository.save(conversation);

    this.realtimeGateway.emitConversationRead(
      conversation.toId,
      conversation.fromId,
      conversation.shopId,
      {
        conversation_id: conversationId,
        reader: 'seller',
        last_read_timestamp: now,
      },
    );

    return {
      conversation_id: conversationId,
      unread_count: 0,
      status: 'success',
    };
  }

  private toConversationItem(row: Conversation): ConversationItem {
    return {
      conversation_id: row.conversationId,
      to_id: row.toId,
      from_id: row.fromId,
      last_message_id: row.lastMessageId,
      last_message_content: row.lastMessageContent,
      unread_count: row.unreadCount,
      buyer_last_read_timestamp: Number(row.buyerLastReadTimestamp ?? 0),
      seller_last_read_timestamp: Number(row.sellerLastReadTimestamp ?? 0),
      last_message_timestamp: Number(row.lastMessageTimestamp),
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
