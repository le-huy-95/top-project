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
import { randomUUID } from 'crypto';
import type { Response } from 'express';
import { ShopeeSignService } from '../shopee/shopee-sign.service';
import { ShopeeLoginDto } from './dto/shopee-login.dto';

const AUTH_PARTNER_PATH = '/api/v2/shop/auth_partner';
const MAX_TIMESTAMP_DRIFT_SECONDS = 300;
const LOGIN_PAGE = '/shopee-login.html';

@Controller()
export class AuthController {
  constructor(
    private readonly signService: ShopeeSignService,
    private readonly configService: ConfigService,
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
  login(@Body() dto: ShopeeLoginDto) {
    if (dto.partner_id && dto.partner_id !== this.signService.partnerId) {
      return {
        error: 'error_partner',
        message: 'partner_id không hợp lệ',
        request_id: randomUUID(),
        response: {},
      };
    }

    const shopId = this.configService.get<string>('MOCK_SHOP_ID', '12345678');
    const accessToken = this.configService.get<string>(
      'MOCK_ACCESS_TOKEN',
      'mock_access_token_abc123',
    );
    // refresh_token mô phỏng, sinh mới mỗi lần đăng nhập.
    const refreshToken = `mock_refresh_${randomUUID().replace(/-/g, '')}`;

    return {
      error: '',
      message: '',
      request_id: randomUUID(),
      response: {
        shop_id: shopId,
        access_token: accessToken,
        refresh_token: refreshToken,
        expire_in: 14400,
        partner_id: this.signService.partnerId,
      },
    };
  }
}
