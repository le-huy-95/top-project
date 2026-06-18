import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { AccountsService } from './accounts.service';

/**
 * Seed tài khoản đăng nhập (idempotent) khi khởi động. external_id được đặt
 * trùng với participant_id / from_id / to_id trong dữ liệu hội thoại seed để
 * tài khoản gắn được với các hội thoại có sẵn.
 *
 * Mật khẩu demo mặc định: 123456 (cho tất cả tài khoản seed).
 */
@Injectable()
export class AccountsSeedService implements OnModuleInit {
  private readonly logger = new Logger(AccountsSeedService.name);

  private static readonly DEFAULT_PASSWORD = '123456';

  constructor(
    private readonly accountsService: AccountsService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const existing = await this.accountsService.count();
    if (existing > 0) {
      this.logger.log(`Accounts already seeded (${existing} rows)`);
      return;
    }

    const shopId = this.configService.get<string>('MOCK_SHOP_ID', '12345678');
    const passwordHash = await bcrypt.hash(
      AccountsSeedService.DEFAULT_PASSWORD,
      10,
    );

    // Người bán (seller) quản lý shop demo.
    await this.accountsService.create({
      username: 'shop',
      passwordHash,
      accountType: 'seller',
      externalId: 'seller_shop',
      displayName: 'Shop Demo Store',
      shopId,
      avatarUrl: 'https://cf.shopee.vn/file/sample-shop-avatar.jpg',
    });

    // Người mua (buyer) tương ứng với hội thoại seed conv_001 / conv_002.
    const buyerNames = ['Nguyễn Văn An', 'Trần Thị Bình'];
    for (let i = 0; i < buyerNames.length; i += 1) {
      const num = 1001 + i;
      await this.accountsService.create({
        username: `buyer_${num}`,
        passwordHash,
        accountType: 'buyer',
        externalId: `buyer_${num}`,
        displayName: buyerNames[i],
        shopId: null,
        avatarUrl: `https://cf.shopee.vn/file/sample-buyer-avatar-${num}.jpg`,
      });
    }

    this.logger.log(
      `Seeded ${1 + buyerNames.length} accounts (1 seller + ${buyerNames.length} buyers), password mặc định "${AccountsSeedService.DEFAULT_PASSWORD}"`,
    );
  }
}
