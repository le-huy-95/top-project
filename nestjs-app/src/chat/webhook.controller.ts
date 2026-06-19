import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Logger,
  Post,
  UnauthorizedException,
} from '@nestjs/common';
import { ChatService } from './chat.service';
import { PushSignService } from './push-sign.service';

const PUSH_CODE_NEW_MESSAGE = 4;
const PUSH_CODE_CONVERSATION_READ = 5;

interface PushMessageData {
  conversation_id: string;
  message_id: string;
  from_id: string;
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
}

interface PushReadData {
  conversation_id: string;
  reader: 'buyer' | 'seller';
  last_read_timestamp: number;
}

interface PushBody {
  shop_id: number | string;
  code: number;
  timestamp: number;
  data: PushMessageData | PushReadData;
  sign: string;
}

@Controller('webhook/shopee')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(
    private readonly chatService: ChatService,
    private readonly pushSignService: PushSignService,
  ) {}

  @Post('push')
  @HttpCode(200)
  async push(@Body() body: PushBody) {
    if (!body?.data || !body?.sign || body?.shop_id === undefined) {
      throw new BadRequestException('Invalid push payload');
    }

    const shopId = String(body.shop_id);
    const valid = this.pushSignService.verify(
      shopId,
      body.timestamp,
      body.data as unknown as Record<string, unknown>,
      body.sign,
    );
    if (!valid) {
      throw new UnauthorizedException('Invalid push signature');
    }

    // code=5: sự kiện "đã đọc" (recibo de leitura), không phải tin nhắn mới.
    if (body.code === PUSH_CODE_CONVERSATION_READ) {
      const readData = body.data as PushReadData;
      await this.chatService.applyRemoteRead(
        readData.conversation_id,
        readData.reader,
        readData.last_read_timestamp,
      );
      this.logger.log(
        `Push read conv=${readData.conversation_id} reader=${readData.reader}`,
      );
      return { ack: true };
    }

    const messageData = body.data as PushMessageData;
    const result = await this.chatService.ingestPushMessage(
      shopId,
      messageData,
    );
    this.logger.log(
      `Push received conv=${messageData.conversation_id} msg=${messageData.message_id} stored=${result.stored}`,
    );
    return { ack: true, stored: result.stored };
  }
}
