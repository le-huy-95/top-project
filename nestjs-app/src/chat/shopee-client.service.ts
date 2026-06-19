import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import * as crypto from 'crypto';

export interface ShopeeConversationItem {
  conversation_id: string;
  to_id: string;
  from_id: string;
  last_message_id: string;
  last_message_content: string;
  unread_count: number;
  buyer_last_read_timestamp?: number;
  seller_last_read_timestamp?: number;
  last_message_timestamp: number;
}

export interface ShopeeShopItem {
  shop_id: string;
  shop_name: string;
  region: string;
  status: string;
}

interface ShopeeEnvelope<T> {
  error: string;
  message: string;
  request_id: string;
  response: T;
}

/**
 * Client gọi sang Shopee mock (nestjs-mockdata) theo chuẩn V2 sign.
 * baseString = partner_id + path + timestamp + access_token + shop_id + JSON.stringify(body)
 */
@Injectable()
export class ShopeeClientService {
  private readonly logger = new Logger(ShopeeClientService.name);

  constructor(private readonly configService: ConfigService) {}

  private get baseUrl(): string {
    return this.configService.get<string>(
      'SHOPEE_BASE_URL',
      'http://localhost:3002',
    );
  }

  private get partnerId(): string {
    return this.configService.get<string>('SHOPEE_PARTNER_ID', '1000001');
  }

  private get partnerKey(): string {
    return this.configService.get<string>(
      'SHOPEE_PARTNER_KEY',
      'test_partner_key_for_mock_api',
    );
  }

  private get accessToken(): string {
    return this.configService.get<string>(
      'SHOPEE_ACCESS_TOKEN',
      'mock_access_token_abc123',
    );
  }

  get shopId(): string {
    return this.configService.get<string>('SHOPEE_SHOP_ID', '12345678');
  }

  private sign(
    path: string,
    body: Record<string, unknown>,
    timestamp: number,
    shopId: string,
  ): string {
    const baseString = `${this.partnerId}${path}${timestamp}${this.accessToken}${shopId}${JSON.stringify(
      body,
    )}`;
    return crypto
      .createHmac('sha256', this.partnerKey)
      .update(baseString)
      .digest('hex');
  }

  /** Ký public (partner_id + path + timestamp) cho API cấp partner. */
  private publicSign(path: string, timestamp: number): string {
    const baseString = `${this.partnerId}${path}${timestamp}`;
    return crypto
      .createHmac('sha256', this.partnerKey)
      .update(baseString)
      .digest('hex');
  }

  private async call<T>(
    path: string,
    body: Record<string, unknown>,
    shopId: string = this.shopId,
  ): Promise<T> {
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = this.sign(path, body, timestamp, shopId);
    const url = `${this.baseUrl}${path}`;

    const { data } = await axios.post<ShopeeEnvelope<T>>(url, body, {
      params: {
        partner_id: this.partnerId,
        timestamp,
        access_token: this.accessToken,
        shop_id: shopId,
        sign,
      },
      headers: { 'Content-Type': 'application/json' },
    });

    if (data.error) {
      throw new Error(`Shopee mock error: ${data.error} ${data.message}`);
    }
    return data.response;
  }

  /** Lấy danh sách tất cả shop mà partner được phép truy cập. */
  async getShopList(): Promise<ShopeeShopItem[]> {
    const path = '/api/v2/sellerchat/get_shop_list';
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = this.publicSign(path, timestamp);

    const { data } = await axios.get<ShopeeEnvelope<{
      shop_list: ShopeeShopItem[];
    }>>(`${this.baseUrl}${path}`, {
      params: { partner_id: this.partnerId, timestamp, sign },
    });

    if (data.error) {
      throw new Error(`Shopee mock error: ${data.error} ${data.message}`);
    }
    return data.response?.shop_list ?? [];
  }

  async getConversationList(
    shopId: string = this.shopId,
    pageSize = 50,
    cursor?: string,
  ): Promise<{
    conversation_list: ShopeeConversationItem[];
    next_cursor: string;
    is_more: boolean;
  }> {
    const body: Record<string, unknown> = { page_size: pageSize };
    if (cursor) {
      body.cursor = cursor;
    }
    return this.call(
      '/api/v2/sellerchat/get_conversation_list',
      body,
      shopId,
    );
  }

  async sendMessage(
    conversationId: string,
    messageType: string,
    content: Record<string, unknown>,
    shopId: string = this.shopId,
  ): Promise<{ message_id: string; to_id: string; timestamp: number }> {
    return this.call(
      '/api/v2/sellerchat/send_message',
      {
        conversation_id: conversationId,
        message_type: messageType,
        content,
      },
      shopId,
    );
  }

  async simulateIncoming(
    conversationId: string,
    messageType: string,
    content: Record<string, unknown>,
    shopId: string = this.shopId,
  ): Promise<{ message_id: string; to_id: string; timestamp: number }> {
    return this.call(
      '/api/v2/sellerchat/simulate_incoming',
      {
        conversation_id: conversationId,
        message_type: messageType,
        content,
      },
      shopId,
    );
  }

  /**
   * Báo cho Shopee mock rằng người bán đã đọc hội thoại. Mock sẽ cập nhật
   * seller_last_read_timestamp và phát realtime "Đã xem" xuống người mua.
   */
  async markConversationRead(
    conversationId: string,
    shopId: string = this.shopId,
  ): Promise<{ conversation_id: string; unread_count: number }> {
    return this.call(
      '/api/v2/sellerchat/read_conversation',
      { conversation_id: conversationId },
      shopId,
    );
  }
}
