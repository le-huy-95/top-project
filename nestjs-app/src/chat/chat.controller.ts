import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser } from '../auth/jwt-payload.interface';
import { ChatService } from './chat.service';
import { ConversationsSyncService } from './conversations-sync.service';
import { SendMessageDto } from './dto/send-message.dto';
import { ShopeeClientService } from './shopee-client.service';

@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly shopeeClient: ShopeeClientService,
    private readonly conversationsSync: ConversationsSyncService,
  ) {}

  @Get('conversations')
  conversations(@Req() req: Request) {
    const user = req.user as AuthUser;
    if (user.accountType === 'seller') {
      return this.chatService.listConversationsForSeller(
        user.shopId ?? this.shopeeClient.shopId,
      );
    }
    return this.chatService.listConversationsForBuyer(user.externalId);
  }

  @Get('conversations/:conversationId/messages')
  messages(@Param('conversationId') conversationId: string) {
    return this.chatService.listMessages(conversationId);
  }

  /**
   * Gửi tin nhắn. Seller -> buyer (send_message), buyer -> seller (simulate_incoming).
   * Tin sẽ được Shopee mock push ngược lại qua webhook để lưu + realtime.
   */
  @Post('send')
  @HttpCode(200)
  async send(@Req() req: Request, @Body() dto: SendMessageDto) {
    const user = req.user as AuthUser;
    const messageType = dto.messageType ?? 'text';

    if (user.accountType === 'seller') {
      return this.shopeeClient.sendMessage(
        dto.conversationId,
        messageType,
        dto.content,
      );
    }
    return this.shopeeClient.simulateIncoming(
      dto.conversationId,
      messageType,
      dto.content,
    );
  }

  @Post('sync')
  @HttpCode(200)
  async sync() {
    const total = await this.conversationsSync.syncAll();
    return { synced: total };
  }
}
