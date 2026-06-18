import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { Participant } from './entities/participant.entity';
import { Shop } from './entities/shop.entity';

interface SeedConversation {
  conversationId: string;
  buyerId: string;
  lastMessageContent: string;
  unreadCount: number;
  ageSeconds: number;
}

@Injectable()
export class ConversationsSeedService implements OnModuleInit {
  private readonly logger = new Logger(ConversationsSeedService.name);

  constructor(
    @InjectRepository(Conversation)
    private readonly conversationRepository: Repository<Conversation>,
    @InjectRepository(Message)
    private readonly messageRepository: Repository<Message>,
    @InjectRepository(Participant)
    private readonly participantRepository: Repository<Participant>,
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Seed dữ liệu mock khi khởi động (idempotent).
    const shopId = this.configService.get<string>('MOCK_SHOP_ID', '12345678');
    await this.seedConversationsAndMessages(shopId);
    await this.seedParticipants(shopId);
    await this.seedShops(shopId);
  }

  private async seedShops(shopId: string): Promise<void> {
    const count = await this.shopRepository.count();
    if (count > 0) {
      this.logger.log(`Shops already seeded (${count} rows)`);
      return;
    }

    const partnerId = this.configService.get<string>(
      'SHOPEE_PARTNER_ID',
      '1000001',
    );

    const shop = this.shopRepository.create({
      shopId,
      shopName: 'Shop Demo Store',
      sellerId: 'seller_shop',
      partnerId,
      region: 'VN',
      status: 'normal',
      description: 'Shop bán hàng demo cho mock API Shopee SellerChat.',
      logoUrl: 'https://cf.shopee.vn/file/sample-shop-logo.jpg',
    });

    await this.shopRepository.save(shop);
    this.logger.log(`Seeded shop ${shopId} (${shop.shopName})`);
  }

  private async seedConversationsAndMessages(shopId: string): Promise<void> {
    const count = await this.conversationRepository.count();
    if (count > 0) {
      this.logger.log(`Conversations already seeded (${count} rows)`);
      return;
    }

    const now = Math.floor(Date.now() / 1000);

    const definitions: SeedConversation[] = [
      { conversationId: 'conv_001', buyerId: 'buyer_1001', lastMessageContent: 'Chào shop, mình muốn đặt sản phẩm này ạ.', unreadCount: 2, ageSeconds: 300 },
      { conversationId: 'conv_002', buyerId: 'buyer_1002', lastMessageContent: 'Shop ơi khi nào có hàng lại vậy?', unreadCount: 1, ageSeconds: 3600 },
    ];

    const conversations: Conversation[] = [];
    const messages: Message[] = [];

    definitions.forEach((def, index) => {
      const messageSeq = String(index + 1).padStart(3, '0');
      const conversationMessages = this.buildMessages(
        def,
        shopId,
        now,
        messageSeq,
      );
      const lastMessage = conversationMessages[conversationMessages.length - 1];

      conversations.push(
        this.conversationRepository.create({
          conversationId: def.conversationId,
          shopId,
          toId: def.buyerId,
          fromId: 'seller_shop',
          lastMessageId: lastMessage.messageId,
          lastMessageContent: def.lastMessageContent,
          unreadCount: def.unreadCount,
          lastMessageTimestamp: lastMessage.timestamp,
        }),
      );

      messages.push(...conversationMessages);
    });

    await this.conversationRepository.save(conversations);
    await this.messageRepository.save(messages);

    this.logger.log(
      `Seeded ${conversations.length} conversations and ${messages.length} messages for shop ${shopId}`,
    );
  }

  private async seedParticipants(shopId: string): Promise<void> {
    const count = await this.participantRepository.count();
    if (count > 0) {
      this.logger.log(`Participants already seeded (${count} rows)`);
      return;
    }

    const buyerNames = [
      'Nguyễn Văn An',
      'Trần Thị Bình',
    ];

    const participants: Participant[] = [];

    // Người bán (seller)
    participants.push(
      this.participantRepository.create({
        participantId: 'seller_shop',
        type: 'seller',
        name: 'Shop Demo Store',
        shopId,
        avatarUrl: 'https://cf.shopee.vn/file/sample-shop-avatar.jpg',
      }),
    );

    // Người mua (buyer) tương ứng buyer_1001 .. buyer_1002
    buyerNames.forEach((name, index) => {
      const num = 1001 + index;
      participants.push(
        this.participantRepository.create({
          participantId: `buyer_${num}`,
          type: 'buyer',
          name,
          shopId: null,
          avatarUrl: `https://cf.shopee.vn/file/sample-buyer-avatar-${num}.jpg`,
        }),
      );
    });

    await this.participantRepository.save(participants);
    this.logger.log(`Seeded ${participants.length} participants (1 seller + ${buyerNames.length} buyers)`);
  }

  private buildMessages(
    def: SeedConversation,
    shopId: string,
    now: number,
    seq: string,
  ): Message[] {
    const base = now - def.ageSeconds;
    const buyer = def.buyerId;
    const seller = 'seller_shop';

    // Một đoạn hội thoại mẫu: buyer hỏi -> seller trả lời -> buyer chốt.
    const drafts: Array<{
      fromId: string;
      toId: string;
      messageType: string;
      content: Record<string, unknown>;
      offset: number;
    }> = [
      {
        fromId: buyer,
        toId: seller,
        messageType: 'text',
        content: { text: 'Shop ơi cho mình hỏi thông tin sản phẩm với ạ.' },
        offset: 0,
      },
      {
        fromId: seller,
        toId: buyer,
        messageType: 'text',
        content: { text: 'Dạ chào bạn, shop có thể hỗ trợ gì cho mình ạ?' },
        offset: 60,
      },
      {
        fromId: buyer,
        toId: seller,
        messageType: 'image',
        content: { url: 'https://cf.shopee.vn/file/sample-product-image.jpg' },
        offset: 120,
      },
      {
        fromId: buyer,
        toId: seller,
        messageType: 'text',
        content: { text: def.lastMessageContent },
        offset: 180,
      },
    ];

    return drafts.map((draft, i) =>
      this.messageRepository.create({
        messageId: `msg_${seq}_${String(i + 1).padStart(2, '0')}`,
        conversationId: def.conversationId,
        shopId,
        fromId: draft.fromId,
        toId: draft.toId,
        messageType: draft.messageType,
        content: draft.content,
        timestamp: String(base + draft.offset),
      }),
    );
  }
}
