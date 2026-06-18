import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ChatService } from './chat.service';
import { ShopeeClientService } from './shopee-client.service';

@Injectable()
export class ConversationsSyncService implements OnModuleInit {
  private readonly logger = new Logger(ConversationsSyncService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly shopeeClient: ShopeeClientService,
    private readonly chatService: ChatService,
  ) {}

  async onModuleInit(): Promise<void> {
    // Đồng bộ conversation từ Shopee mock khi khởi động.
    const enabled =
      this.configService
        .get<string>('SYNC_CONVERSATIONS_ON_BOOT', 'true')
        .toLowerCase() === 'true';
    if (!enabled) {
      return;
    }
    await this.syncAll().catch((error) => {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Bỏ qua đồng bộ conversation lúc khởi động (mockdata chưa sẵn sàng?): ${message}`,
      );
    });
  }

  async syncAll(): Promise<number> {
    const shopId = this.shopeeClient.shopId;
    let cursor: string | undefined;
    let total = 0;

    do {
      const page = await this.shopeeClient.getConversationList(50, cursor);
      for (const item of page.conversation_list) {
        await this.chatService.upsertConversationFromShopee(shopId, item);
        total += 1;
      }
      cursor = page.is_more ? page.next_cursor : undefined;
    } while (cursor);

    this.logger.log(`Đồng bộ ${total} conversation từ Shopee mock`);
    return total;
  }
}
