import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';

@Injectable()
export class ShopeeSignService {
  constructor(private readonly configService: ConfigService) {}

  get partnerId(): string {
    return this.configService.get<string>('SHOPEE_PARTNER_ID', '1000001');
  }

  get partnerKey(): string {
    return this.configService.get<string>(
      'SHOPEE_PARTNER_KEY',
      'test_partner_key_for_mock_api',
    );
  }

  generateSign(
    path: string,
    body: Record<string, unknown>,
    accessToken: string,
    shopId: string,
    timestamp: number,
  ): string {
    const bodyString = JSON.stringify(body);
    const baseString = `${this.partnerId}${path}${timestamp}${accessToken}${shopId}${bodyString}`;
    return crypto
      .createHmac('sha256', this.partnerKey)
      .update(baseString)
      .digest('hex');
  }

  /**
   * Ký cho public API (Authorization URL / auth_partner).
   * baseString = partner_id + path + timestamp
   */
  generatePublicSign(path: string, timestamp: number): string {
    const baseString = `${this.partnerId}${path}${timestamp}`;
    return crypto
      .createHmac('sha256', this.partnerKey)
      .update(baseString)
      .digest('hex');
  }

  /** Xác minh chữ ký public (partner_id + path + timestamp). */
  verifyPublicSign(path: string, timestamp: number, sign: string): boolean {
    const expected = this.generatePublicSign(path, timestamp);
    const expectedBuffer = Buffer.from(expected, 'hex');
    const signBuffer = Buffer.from(sign, 'hex');

    if (expectedBuffer.length !== signBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, signBuffer);
  }

  /**
   * Ký cho cơ chế Webchat Push (HTTP POST callback tới ISV).
   * baseString = partner_id + shop_id + timestamp + JSON.stringify(data)
   */
  generatePushSign(
    shopId: string,
    timestamp: number,
    data: Record<string, unknown>,
  ): string {
    const dataString = JSON.stringify(data);
    const baseString = `${this.partnerId}${shopId}${timestamp}${dataString}`;
    return crypto
      .createHmac('sha256', this.partnerKey)
      .update(baseString)
      .digest('hex');
  }

  verifySign(
    path: string,
    body: Record<string, unknown>,
    accessToken: string,
    shopId: string,
    timestamp: number,
    sign: string,
  ): boolean {
    const expected = this.generateSign(
      path,
      body,
      accessToken,
      shopId,
      timestamp,
    );
    const expectedBuffer = Buffer.from(expected, 'hex');
    const signBuffer = Buffer.from(sign, 'hex');

    if (expectedBuffer.length !== signBuffer.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuffer, signBuffer);
  }
}
