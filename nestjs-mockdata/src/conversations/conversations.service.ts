import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Conversation } from './entities/conversation.entity';

export interface ConversationItem {
  conversation_id: string;
  to_id: string;
  from_id: string;
  last_message_id: string;
  last_message_content: string;
  unread_count: number;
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
  ) {}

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

    if (conversation.unreadCount !== 0) {
      conversation.unreadCount = 0;
      await this.conversationRepository.save(conversation);
    }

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
