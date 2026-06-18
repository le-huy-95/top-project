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

interface PushBody {
  shop_id: number | string;
  code: number;
  timestamp: number;
  data: {
    conversation_id: string;
    message_id: string;
    from_id: string;
    to_id: string;
    message_type: string;
    content: Record<string, unknown>;
    timestamp: number;
  };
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

    const result = await this.chatService.ingestPushMessage(shopId, body.data);
    this.logger.log(
      `Push received conv=${body.data.conversation_id} msg=${body.data.message_id} stored=${result.stored}`,
    );
    return { ack: true, stored: result.stored };
  }
}
