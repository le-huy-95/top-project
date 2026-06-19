import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ShopeeSignService } from '../shopee/shopee-sign.service';

export interface NewMessageEventData {
  conversation_id: string;
  message_id: string;
  from_id: string;
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
}

export interface ReadEventData {
  conversation_id: string;
  reader: 'buyer' | 'seller';
  last_read_timestamp: number;
}

/**
 * Mã sự kiện push (mô phỏng "Push Mechanism" của Shopee Open Platform).
 * 4 = tin nhắn chat mới.
 * 5 = hội thoại được đánh dấu đã đọc (recibo de leitura).
 */
export const PUSH_CODE_NEW_MESSAGE = 4;
export const PUSH_CODE_CONVERSATION_READ = 5;

/**
 * Webchat Push: khi có tin nhắn mới, ký HMAC và POST callback tới ISV
 * (nestjs-app). Đây là lớp decoupled giữa "hành động chat" và "thông báo".
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly shopeeSignService: ShopeeSignService,
  ) {}

  private get callbackUrl(): string {
    return this.configService.get<string>(
      'PUSH_CALLBACK_URL',
      'http://localhost:3000/webhook/shopee/push',
    );
  }

  private get enabled(): boolean {
    return (
      this.configService.get<string>('PUSH_ENABLED', 'true').toLowerCase() ===
      'true'
    );
  }

  async pushNewMessage(
    shopId: string,
    data: NewMessageEventData,
  ): Promise<void> {
    if (!this.enabled) {
      return;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const sign = this.shopeeSignService.generatePushSign(
      shopId,
      timestamp,
      data as unknown as Record<string, unknown>,
    );

    const payload = {
      shop_id: Number(shopId),
      code: PUSH_CODE_NEW_MESSAGE,
      timestamp,
      data,
      sign,
    };

    await this.deliver(payload);
  }

  /**
   * Webchat Push (code=5): báo cho ISV (nestjs-app) rằng một phía đã đọc hội
   * thoại, để phía người bán cập nhật trạng thái "Đã xem" realtime.
   */
  async pushConversationRead(
    shopId: string,
    data: ReadEventData,
  ): Promise<void> {
    if (!this.enabled) {
      return;
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const sign = this.shopeeSignService.generatePushSign(
      shopId,
      timestamp,
      data as unknown as Record<string, unknown>,
    );

    const payload = {
      shop_id: Number(shopId),
      code: PUSH_CODE_CONVERSATION_READ,
      timestamp,
      data,
      sign,
    };

    await this.deliver(payload);
  }

  private async deliver(payload: unknown, attempt = 1): Promise<void> {
    const maxAttempts = 3;
    try {
      const response = await fetch(this.callbackUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Callback responded ${response.status}`);
      }

      this.logger.log(`Pushed event to ${this.callbackUrl}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (attempt < maxAttempts) {
        const delayMs = 500 * attempt;
        this.logger.warn(
          `Push failed (attempt ${attempt}/${maxAttempts}): ${message}. Retrying in ${delayMs}ms`,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        return this.deliver(payload, attempt + 1);
      }
      this.logger.error(
        `Push failed permanently after ${maxAttempts} attempts: ${message}`,
      );
    }
  }
}
