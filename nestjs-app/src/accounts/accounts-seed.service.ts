import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { AccountsService } from './accounts.service';

/**
 * Seed tài khoản đăng nhập tương ứng các participant bên nestjs-mockdata:
 * 1 seller (seller_shop) + 12 buyer (buyer_1001..buyer_1012).
 * Mật khẩu mặc định: password123
 */
@Injectable()
export class AccountsSeedService implements OnModuleInit {
  private readonly logger = new Logger(AccountsSeedService.name);
  private static readonly DEFAULT_PASSWORD = 'password123';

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

    const shopId = this.configService.get<string>(
      'SHOPEE_SHOP_ID',
      '12345678',
    );
    const passwordHash = await bcrypt.hash(
      AccountsSeedService.DEFAULT_PASSWORD,
      10,
    );

    await this.accountsService.create({
      username: 'shop',
      passwordHash,
      accountType: 'seller',
      externalId: 'seller_shop',
      displayName: 'Shop Demo Store',
      shopId,
      avatarUrl: 'https://cf.shopee.vn/file/sample-shop-avatar.jpg',
    });

    const buyerNames = [
      'Nguyễn Văn An',
      'Trần Thị Bình',
      'Lê Hoàng Cường',
      'Phạm Thị Dung',
      'Hoàng Văn Em',
      'Vũ Thị Giang',
      'Đặng Văn Hải',
      'Bùi Thị Hoa',
      'Ngô Văn Khang',
      'Dương Thị Lan',
      'Đỗ Văn Minh',
      'Hồ Thị Nga',
    ];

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
      `Seeded 1 seller + ${buyerNames.length} buyers (default password: ${AccountsSeedService.DEFAULT_PASSWORD})`,
    );
  }
}
