import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { Not, Repository } from 'typeorm';
import { Conversation } from '../conversations/entities/conversation.entity';
import { Message } from '../conversations/entities/message.entity';
import { Participant } from '../conversations/entities/participant.entity';
import { Shop } from '../conversations/entities/shop.entity';
import { MessagesService } from '../conversations/messages.service';
import { PushService } from '../push/push.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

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
  buyer_last_read_timestamp: number;
  seller_last_read_timestamp: number;
  last_message_timestamp: number;
}

export interface BuyerReadResult {
  conversation_id: string;
  buyer_last_read_timestamp: number;
  status: 'success';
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

export interface BuyerShopItem {
  shop_id: string;
  shop_name: string;
  shop_avatar: string | null;
  description: string | null;
  seller_id: string | null;
  // true nếu shop do chính người mua hiện tại tạo (để ẩn nút nhắn tin).
  is_mine: boolean;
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
    private readonly realtimeGateway: RealtimeGateway,
    private readonly pushService: PushService,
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
        buyer_last_read_timestamp: Number(conv.buyerLastReadTimestamp ?? 0),
        seller_last_read_timestamp: Number(conv.sellerLastReadTimestamp ?? 0),
        last_message_timestamp: Number(conv.lastMessageTimestamp),
      });
    }

    return items;
  }

  /**
   * Người mua đánh dấu đã đọc hội thoại: cập nhật buyer_last_read_timestamp,
   * báo realtime để các phiên của chính người mua đồng bộ, và đẩy push (code=5)
   * sang ISV/nestjs-app để dashboard người bán hiển thị "Đã xem".
   */
  async markRead(
    buyerId: string,
    conversationId: string,
  ): Promise<BuyerReadResult> {
    const conversation = await this.getOwnedConversationOrThrow(
      buyerId,
      conversationId,
    );

    const now = Math.floor(Date.now() / 1000);
    conversation.buyerLastReadTimestamp = String(now);
    await this.conversationRepository.save(conversation);

    this.realtimeGateway.emitConversationRead(
      conversation.toId,
      conversation.fromId,
      conversation.shopId,
      {
        conversation_id: conversationId,
        reader: 'buyer',
        last_read_timestamp: now,
      },
    );

    void this.pushService.pushConversationRead(conversation.shopId, {
      conversation_id: conversationId,
      reader: 'buyer',
      last_read_timestamp: now,
    });

    return {
      conversation_id: conversationId,
      buyer_last_read_timestamp: now,
      status: 'success',
    };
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

  /**
   * Người mua tạo một shop mới (dữ liệu thật, lưu vào bảng shops). Đồng thời
   * tạo participant kiểu 'seller' để có thể bắt đầu hội thoại với shop này.
   */
  async createShop(
    buyerId: string,
    shopName: string,
    description?: string,
    logoUrl?: string,
  ): Promise<BuyerShopItem> {
    const creatorId = buyerId?.trim();
    const name = shopName?.trim();
    if (!creatorId) {
      throw new ForbiddenException('Thiếu buyer_id');
    }
    if (!name) {
      throw new ForbiddenException('Tên shop không được để trống');
    }

    // Mỗi người mua chỉ được tạo duy nhất 1 shop.
    const existingShop = await this.shopRepository.findOne({
      where: { creatorId },
    });
    if (existingShop) {
      throw new ConflictException(
        'Mỗi tài khoản chỉ được tạo 1 shop. Bạn đã có shop rồi.',
      );
    }

    const shopId = await this.generateUniqueShopId();
    const sellerId = `seller_${shopId}`;

    const shop = this.shopRepository.create({
      shopId,
      shopName: name,
      sellerId,
      creatorId,
      partnerId: null,
      region: 'VN',
      status: 'normal',
      description: description?.trim() || null,
      logoUrl: logoUrl?.trim() || null,
    });
    await this.shopRepository.save(shop);

    // Tạo định danh người bán cho shop để phục vụ chat.
    const seller = this.participantRepository.create({
      participantId: sellerId,
      type: 'seller',
      name,
      shopId,
      avatarUrl: logoUrl?.trim() || null,
    });
    await this.participantRepository.save(seller);

    return this.toShopItem(shop, creatorId);
  }

  /**
   * Danh sách TẤT CẢ các shop đang có, kèm cờ is_mine để client biết shop nào
   * do chính người mua hiện tại tạo (ẩn nút nhắn tin với shop của mình).
   */
  async listShops(buyerId: string): Promise<BuyerShopItem[]> {
    const id = buyerId?.trim();
    const shops = await this.shopRepository.find({
      order: { createdAt: 'DESC' },
    });
    return shops.map((shop) => this.toShopItem(shop, id));
  }

  /**
   * Danh sách các shop KHÔNG phải do người mua hiện tại tạo (để nhắn tin).
   */
  async listOtherShops(buyerId: string): Promise<BuyerShopItem[]> {
    const id = buyerId?.trim();
    const where = id ? { creatorId: Not(id) } : {};
    const shops = await this.shopRepository.find({
      where,
      order: { createdAt: 'DESC' },
    });
    return shops.map((shop) => this.toShopItem(shop, id));
  }

  /**
   * Bắt đầu (hoặc lấy lại) hội thoại giữa người mua và một shop. Nếu đã có hội
   * thoại giữa hai bên thì trả về luôn, ngược lại tạo mới.
   */
  async startConversation(
    buyerId: string,
    shopId: string,
  ): Promise<BuyerConversationItem> {
    const id = buyerId?.trim();
    if (!id) {
      throw new ForbiddenException('Thiếu buyer_id');
    }

    const shop = await this.shopRepository.findOne({ where: { shopId } });
    if (!shop) {
      throw new NotFoundException('Không tìm thấy shop');
    }

    // Đảm bảo participant người mua tồn tại để chat nhất quán.
    await this.login(id);

    const sellerId = shop.sellerId ?? `seller_${shopId}`;

    let conversation = await this.conversationRepository.findOne({
      where: { shopId, toId: id },
    });

    if (!conversation) {
      const now = Math.floor(Date.now() / 1000);
      conversation = this.conversationRepository.create({
        conversationId: `conv_${randomUUID().replace(/-/g, '').slice(0, 16)}`,
        shopId,
        toId: id,
        fromId: sellerId,
        lastMessageId: '',
        lastMessageContent: '',
        unreadCount: 0,
        lastMessageTimestamp: String(now),
      });
      conversation = await this.conversationRepository.save(conversation);
    }

    return {
      conversation_id: conversation.conversationId,
      shop_id: conversation.shopId,
      shop_name: shop.shopName,
      shop_avatar: shop.logoUrl,
      seller_id: conversation.fromId,
      buyer_id: conversation.toId,
      last_message_id: conversation.lastMessageId,
      last_message_content: conversation.lastMessageContent,
      unread_count: conversation.unreadCount,
      buyer_last_read_timestamp: Number(
        conversation.buyerLastReadTimestamp ?? 0,
      ),
      seller_last_read_timestamp: Number(
        conversation.sellerLastReadTimestamp ?? 0,
      ),
      last_message_timestamp: Number(conversation.lastMessageTimestamp),
    };
  }

  private toShopItem(shop: Shop, buyerId?: string): BuyerShopItem {
    const id = buyerId?.trim();
    return {
      shop_id: shop.shopId,
      shop_name: shop.shopName,
      shop_avatar: shop.logoUrl,
      description: shop.description,
      seller_id: shop.sellerId,
      is_mine: Boolean(id && shop.creatorId === id),
    };
  }

  private async generateUniqueShopId(): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const candidate = String(
        Math.floor(100000000 + Math.random() * 900000000),
      );
      const exists = await this.shopRepository.findOne({
        where: { shopId: candidate },
      });
      if (!exists) {
        return candidate;
      }
    }
    // Fallback cực hiếm: dùng timestamp đảm bảo duy nhất.
    return String(Date.now());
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
