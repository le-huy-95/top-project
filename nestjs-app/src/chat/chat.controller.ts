import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser } from '../auth/jwt-payload.interface';
import { ShopeeCredentialService } from '../shopee-auth/shopee-credential.service';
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
    private readonly credentialService: ShopeeCredentialService,
  ) {}

  @Get('conversations')
  async conversations(@Req() req: Request, @Query('shopId') shopId?: string) {
    const user = req.user as AuthUser;
    if (user.accountType !== 'seller') {
      return this.chatService.listConversationsForBuyer(user.externalId);
    }

    // Người bán (partner) chỉ xem hội thoại của shop đang chọn; nếu không
    // truyền shopId thì giữ hành vi cũ (tất cả shop đã đồng bộ).
    const conversations = shopId
      ? await this.chatService.listConversationsForSeller(shopId)
      : await this.chatService.listAllConversations();

    // Tên hiển thị lấy theo tên shop đã ĐẶT lúc kết nối (credential), không
    // dùng tên Shopee mock trả về (vốn sinh theo tên tài khoản đăng nhập).
    const credentials = await this.credentialService.listByUserId(user.id);
    const shopNameById = new Map(credentials.map((c) => [c.shopId, c.shopName]));

    return conversations.map((conv) => ({
      ...conv,
      shopName:
        shopNameById.get(conv.shopId) ||
        conv.shopName ||
        `Shop ${conv.shopId}`,
    }));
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

    // Ký theo đúng shop của hội thoại để gửi/giả lập đúng shop (đa shop).
    const conversation = await this.chatService.getConversation(
      dto.conversationId,
    );
    const shopId =
      conversation?.shopId ?? user.shopId ?? this.shopeeClient.shopId;

    if (user.accountType === 'seller') {
      return this.shopeeClient.sendMessage(
        dto.conversationId,
        messageType,
        dto.content,
        shopId,
      );
    }
    return this.shopeeClient.simulateIncoming(
      dto.conversationId,
      messageType,
      dto.content,
      shopId,
    );
  }

  @Post('sync')
  @HttpCode(200)
  async sync() {
    const total = await this.conversationsSync.syncAll();
    return { synced: total };
  }
}
