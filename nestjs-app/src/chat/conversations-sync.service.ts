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
    const shops = await this.resolveShops();
    let total = 0;

    for (const shop of shops) {
      let cursor: string | undefined;
      do {
        const page = await this.shopeeClient.getConversationList(
          shop.shopId,
          50,
          cursor,
        );
        for (const item of page.conversation_list) {
          await this.chatService.upsertConversationFromShopee(
            shop.shopId,
            item,
            shop.shopName,
          );
          total += 1;
        }
        cursor = page.is_more ? page.next_cursor : undefined;
      } while (cursor);
    }

    this.logger.log(
      `Đồng bộ ${total} conversation từ ${shops.length} shop (Shopee mock)`,
    );
    return total;
  }

  /**
   * Lấy danh sách shop cần đồng bộ. Ưu tiên hỏi Shopee mock tất cả shop của
   * partner; nếu lỗi thì rơi về shop mặc định trong cấu hình.
   */
  private async resolveShops(): Promise<
    { shopId: string; shopName?: string }[]
  > {
    try {
      const shops = await this.shopeeClient.getShopList();
      const mapped = shops
        .filter((s) => Boolean(s.shop_id))
        .map((s) => ({ shopId: String(s.shop_id), shopName: s.shop_name }));
      if (mapped.length > 0) {
        return mapped;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Không lấy được danh sách shop, dùng shop mặc định: ${message}`,
      );
    }
    return [{ shopId: this.shopeeClient.shopId }];
  }
}
