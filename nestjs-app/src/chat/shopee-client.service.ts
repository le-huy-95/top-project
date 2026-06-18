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
  last_message_timestamp: number;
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
  ): string {
    const baseString = `${this.partnerId}${path}${timestamp}${this.accessToken}${this.shopId}${JSON.stringify(
      body,
    )}`;
    return crypto
      .createHmac('sha256', this.partnerKey)
      .update(baseString)
      .digest('hex');
  }

  private async call<T>(
    path: string,
    body: Record<string, unknown>,
  ): Promise<T> {
    const timestamp = Math.floor(Date.now() / 1000);
    const sign = this.sign(path, body, timestamp);
    const url = `${this.baseUrl}${path}`;

    const { data } = await axios.post<ShopeeEnvelope<T>>(url, body, {
      params: {
        partner_id: this.partnerId,
        timestamp,
        access_token: this.accessToken,
        shop_id: this.shopId,
        sign,
      },
      headers: { 'Content-Type': 'application/json' },
    });

    if (data.error) {
      throw new Error(`Shopee mock error: ${data.error} ${data.message}`);
    }
    return data.response;
  }

  async getConversationList(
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
    return this.call('/api/v2/sellerchat/get_conversation_list', body);
  }

  async sendMessage(
    conversationId: string,
    messageType: string,
    content: Record<string, unknown>,
  ): Promise<{ message_id: string; to_id: string; timestamp: number }> {
    return this.call('/api/v2/sellerchat/send_message', {
      conversation_id: conversationId,
      message_type: messageType,
      content,
    });
  }

  async simulateIncoming(
    conversationId: string,
    messageType: string,
    content: Record<string, unknown>,
  ): Promise<{ message_id: string; to_id: string; timestamp: number }> {
    return this.call('/api/v2/sellerchat/simulate_incoming', {
      conversation_id: conversationId,
      message_type: messageType,
      content,
    });
  }
}
