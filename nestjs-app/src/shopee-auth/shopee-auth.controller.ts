import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser } from '../auth/jwt-payload.interface';
import { ShopeeClientService } from '../chat/shopee-client.service';
import { SaveCredentialDto } from './dto/save-credential.dto';
import { ShopeeCredentialService } from './shopee-credential.service';

const AUTH_PARTNER_PATH = '/api/v2/shop/auth_partner';

@Controller('shopee')
export class ShopeeAuthController {
  constructor(
    private readonly credentialService: ShopeeCredentialService,
    private readonly configService: ConfigService,
    private readonly shopeeClient: ShopeeClientService,
  ) {}

  private get partnerId(): string {
    return this.configService.get<string>('SHOPEE_PARTNER_ID', '1000001');
  }

  private get partnerKey(): string {
    return this.configService.get<string>(
      'SHOPEE_PARTNER_KEY',
      'test_partner_key_for_mock_api',
    );
  }

  private get shopeeBaseUrl(): string {
    return this.configService.get<string>(
      'SHOPEE_BASE_URL',
      'http://localhost:3002',
    );
  }

  private get appBaseUrl(): string {
    return this.configService.get<string>(
      'APP_BASE_URL',
      'http://localhost:3000',
    );
  }

  /**
   * Tạo Authorization URL trỏ tới Shopee mock (auth_partner).
   * Khi user bấm vào link này sẽ được điều hướng sang trang login mock.
   * state = id user đang đăng nhập để sau khi login mock biết lưu cho ai.
   */
  @Get('authorize')
  @UseGuards(JwtAuthGuard)
  authorize(@Req() req: Request) {
    const user = req.user as AuthUser;
    const timestamp = Math.floor(Date.now() / 1000);
    const baseString = `${this.partnerId}${AUTH_PARTNER_PATH}${timestamp}`;
    const sign = crypto
      .createHmac('sha256', this.partnerKey)
      .update(baseString)
      .digest('hex');

    const redirect = `${this.appBaseUrl}/shopee/callback`;
    const params = new URLSearchParams({
      partner_id: this.partnerId,
      timestamp: String(timestamp),
      sign,
      redirect,
      state: user.id,
    });

    const authorizationUrl = `${this.shopeeBaseUrl}${AUTH_PARTNER_PATH}?${params.toString()}`;
    return { authorization_url: authorizationUrl };
  }

  /**
   * Trang login mock gọi về sau khi đăng nhập thành công để lưu credential.
   * partner_key luôn lấy từ config phía server (không nhận từ trình duyệt).
   */
  @Post('credentials')
  @HttpCode(200)
  async saveCredentials(@Body() dto: SaveCredentialDto) {
    if (dto.partnerId && dto.partnerId !== this.partnerId) {
      throw new BadRequestException('partner_id không khớp cấu hình server');
    }

    // CHỈ cho phép liên kết khi tài khoản thực sự có shop. Trước đây endpoint
    // tin tưởng hoàn toàn shop_id do client gửi nên tài khoản chưa có shop
    // (shop_id rỗng/"undefined" hoặc không tồn tại) vẫn được import vào hệ
    // thống. Ở đây ta kiểm tra shop_id phải hợp lệ và phải tồn tại thật trên
    // Shopee (mock) trước khi lưu credential.
    const shopId = String(dto.shopId ?? '').trim();
    if (!shopId || !/^[0-9]+$/.test(shopId)) {
      throw new BadRequestException(
        'Tài khoản chưa có shop. Vui lòng tạo shop trước khi liên kết.',
      );
    }

    const shopExists = await this.shopExistsOnShopee(shopId);
    if (!shopExists) {
      throw new BadRequestException(
        'Tài khoản chưa có shop. Vui lòng tạo shop trước khi liên kết.',
      );
    }

    const credential = await this.credentialService.upsert({
      userId: dto.userId,
      partnerId: this.partnerId,
      partnerKey: this.partnerKey,
      shopId,
      shopName: dto.shopName?.trim() || `Shop ${shopId}`,
      accessToken: dto.accessToken,
      refreshToken: dto.refreshToken,
    });

    return {
      success: true,
      credential: {
        id: credential.id,
        userId: credential.userId,
        partnerId: credential.partnerId,
        shopId: credential.shopId,
        shopName: credential.shopName,
      },
    };
  }

  /**
   * Kiểm tra shop_id có thật sự tồn tại trên Shopee (mock) hay không bằng cách
   * đối chiếu với danh sách shop mà partner được phép truy cập. Nếu không gọi
   * được Shopee thì coi như không xác thực được shop -> trả false để chặn import
   * (an toàn hơn là cho qua một shop không kiểm chứng).
   */
  private async shopExistsOnShopee(shopId: string): Promise<boolean> {
    try {
      const shops = await this.shopeeClient.getShopList();
      return shops.some((shop) => String(shop.shop_id) === shopId);
    } catch {
      return false;
    }
  }

  /**
   * Liệt kê các shop Shopee đã kết nối của user đang đăng nhập.
   * Không trả về token/partner_key để tránh lộ bí mật ra client.
   */
  @Get('credentials')
  @UseGuards(JwtAuthGuard)
  async listCredentials(@Req() req: Request) {
    const user = req.user as AuthUser;
    const credentials = await this.credentialService.listByUserId(user.id);
    return credentials.map((c) => ({
      id: c.id,
      shopId: c.shopId,
      shopName: c.shopName || `Shop ${c.shopId}`,
      partnerId: c.partnerId,
      connectedAt: c.createdAt,
      updatedAt: c.updatedAt,
    }));
  }

  /** Trang đích sau khi uỷ quyền xong (được Shopee mock redirect về). */
  @Get('callback')
  callback(
    @Query('shop_id') shopId: string,
    @Query('code') code: string,
    @Res() res: Response,
  ) {
    const html = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Uỷ quyền Shopee thành công</title>
    <style>
      body { font-family: system-ui, Segoe UI, Roboto, sans-serif; background: #f5f5f5; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }
      .card { background: #fff; padding: 40px; border-radius: 12px; box-shadow: 0 2px 20px rgba(0,0,0,.08); text-align: center; max-width: 420px; }
      .ok { color: #16a34a; font-size: 48px; }
      h1 { font-size: 20px; margin: 12px 0; }
      code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; }
      p { color: #475569; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="ok">&#10003;</div>
      <h1>Uỷ quyền Shopee thành công</h1>
      <p>Thông tin đăng nhập đã được lưu vào database.</p>
      <p>shop_id: <code>${shopId ?? '-'}</code></p>
      ${code ? `<p>code: <code>${code}</code></p>` : ''}
    </div>
  </body>
</html>`;
    res.type('html').send(html);
  }
}
