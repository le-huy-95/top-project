import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

/**
 * Xác thực chữ ký của Webchat Push gửi từ Shopee mock (nestjs-mockdata).
 * Công thức phải khớp với ShopeeSignService.generatePushSign bên mock:
 *   baseString = partner_id + shop_id + timestamp + JSON.stringify(data)
 */
@Injectable()
export class PushSignService {
  constructor(private readonly configService: ConfigService) {}

  private get partnerId(): string {
    return this.configService.get<string>('SHOPEE_PARTNER_ID', '1000001');
  }

  private get partnerKey(): string {
    return this.configService.get<string>(
      'SHOPEE_PARTNER_KEY',
      'test_partner_key_for_mock_api',
    );
  }

  verify(
    shopId: string,
    timestamp: number,
    data: Record<string, unknown>,
    sign: string,
  ): boolean {
    const dataString = JSON.stringify(data);
    const baseString = `${this.partnerId}${shopId}${timestamp}${dataString}`;
    const expected = crypto
      .createHmac('sha256', this.partnerKey)
      .update(baseString)
      .digest('hex');

    const expectedBuffer = Buffer.from(expected, 'hex');
    const signBuffer = Buffer.from(sign, 'hex');
    if (expectedBuffer.length !== signBuffer.length) {
      return false;
    }
    return crypto.timingSafeEqual(expectedBuffer, signBuffer);
  }
}
