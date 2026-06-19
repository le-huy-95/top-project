import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import type { Response } from 'express';
import { Repository } from 'typeorm';
import { AccountsService } from '../accounts/accounts.service';
import { Shop } from '../conversations/entities/shop.entity';
import { ShopeeSignService } from '../shopee/shopee-sign.service';
import { SHOPEE_LOGIN_ERRORS } from './shopee-login.middleware';
import { ShopeeLoginDto } from './dto/shopee-login.dto';

const AUTH_PARTNER_PATH = '/api/v2/shop/auth_partner';
const MAX_TIMESTAMP_DRIFT_SECONDS = 300;
const LOGIN_PAGE = '/shopee-login.html';

@Controller()
export class AuthController {
  constructor(
    private readonly signService: ShopeeSignService,
    private readonly configService: ConfigService,
    private readonly accountsService: AccountsService,
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,
  ) {}

  /**
   * Authorization URL (giống Shopee OpenPlatform auth_partner).
   * Xác thực partner_id + sign + timestamp rồi điều hướng (redirect) sang
   * trang đăng nhập mock. Các tham số redirect/state được giữ nguyên để
   * trang login biết quay về đâu và lưu cho user nào.
   */
  @Get(AUTH_PARTNER_PATH)
  authPartner(
    @Query('partner_id') partnerId: string,
    @Query('timestamp') timestamp: string,
    @Query('sign') sign: string,
    @Query('redirect') redirect: string,
    @Query('state') state: string,
    @Res() res: Response,
  ) {
    if (!partnerId || !timestamp || !sign) {
      throw new BadRequestException(
        'Missing required query parameters: partner_id, timestamp, sign',
      );
    }

    if (partnerId !== this.signService.partnerId) {
      throw new UnauthorizedException('Invalid partner_id');
    }

    const timestampNumber = Number(timestamp);
    if (Number.isNaN(timestampNumber)) {
      throw new BadRequestException('Invalid timestamp');
    }

    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestampNumber) > MAX_TIMESTAMP_DRIFT_SECONDS) {
      throw new UnauthorizedException('Timestamp expired (max drift 5 minutes)');
    }

    const expected = this.signService.generatePublicSign(
      AUTH_PARTNER_PATH,
      timestampNumber,
    );
    if (sign !== expected) {
      throw new UnauthorizedException('Invalid signature');
    }

    const params = new URLSearchParams({ partner_id: partnerId });
    if (redirect) {
      params.set('redirect', redirect);
    }
    if (state) {
      params.set('state', state);
    }

    return res.redirect(`${LOGIN_PAGE}?${params.toString()}`);
  }

  /**
   * Đăng nhập mock cho trang Authorization. Nhận account/password bất kỳ
   * (demo) và trả về shop_id + access_token + refresh_token theo style Shopee.
   */
  @Post('api/v2/auth/login')
  @HttpCode(200)
  async login(@Body() dto: ShopeeLoginDto) {
    if (dto.partner_id && dto.partner_id !== this.signService.partnerId) {
      return {
        error: 'error_partner',
        message: 'partner_id không hợp lệ',
        request_id: randomUUID(),
        response: {},
      };
    }

    const accessToken = this.configService.get<string>(
      'MOCK_ACCESS_TOKEN',
      'mock_access_token_abc123',
    );
    // refresh_token mô phỏng, sinh mới mỗi lần đăng nhập.
    const refreshToken = `mock_refresh_${randomUUID().replace(/-/g, '')}`;

    const account = (dto.account ?? '').trim();

    // Tài khoản phải sở hữu shop từ trước mới được liên kết. KHÔNG tự tạo shop
    // ảo nữa (trước đây việc tự tạo khiến tài khoản chưa có shop vẫn liên kết
    // được). Nếu không tìm thấy shop thì trả lỗi đồng bộ với middleware.
    const shop = await this.findShopForAccount(account);
    if (!shop) {
      return {
        error: SHOPEE_LOGIN_ERRORS.SHOP_NOT_FOUND,
        message: 'Tài khoản chưa có shop. Vui lòng tạo shop trước khi liên kết.',
        request_id: randomUUID(),
        response: {},
      };
    }

    return {
      error: '',
      message: '',
      request_id: randomUUID(),
      response: {
        shop_id: shop.shopId,
        shop_name: shop.shopName,
        access_token: accessToken,
        refresh_token: refreshToken,
        expire_in: 14400,
        partner_id: this.signService.partnerId,
      },
    };
  }

  /**
   * Tìm shop thật mà tài khoản này sở hữu. Thử khớp creator_id theo nhiều định
   * danh có thể có của tài khoản (chuỗi đăng nhập gốc, email, external_id) để
   * nhất quán với ShopeeLoginValidationMiddleware. KHÔNG tạo shop mới.
   */
  private async findShopForAccount(account: string): Promise<Shop | null> {
    if (!account) {
      return null;
    }

    const existingAccount =
      (await this.accountsService.findByEmail(account)) ??
      (await this.accountsService.findByExternalId(account));

    const candidates = Array.from(
      new Set(
        [
          account,
          existingAccount?.email,
          existingAccount?.externalId,
        ].filter((value): value is string => !!value),
      ),
    );
    if (candidates.length === 0) {
      return null;
    }

    return this.shopRepository.findOne({
      where: candidates.map((creatorId) => ({ creatorId })),
    });
  }
}
