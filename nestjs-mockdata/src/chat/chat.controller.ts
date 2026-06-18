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
import { SendMessageDto } from './dto/send-message.dto';

/**
 * API chat dùng JWT cho cả người mua và người bán (tương tự nestjs-app).
 * Mỗi request lấy danh tính từ req.user do JwtAuthGuard gắn vào.
 */
@Controller('chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('conversations')
  conversations(@Req() req: Request) {
    return this.chatService.listConversations(req.user as AuthUser);
  }

  @Get('conversations/:conversationId/messages')
  messages(
    @Req() req: Request,
    @Param('conversationId') conversationId: string,
  ) {
    return this.chatService.listMessages(req.user as AuthUser, conversationId);
  }

  @Post('send')
  @HttpCode(200)
  send(@Req() req: Request, @Body() dto: SendMessageDto) {
    return this.chatService.sendMessage(
      req.user as AuthUser,
      dto.conversationId,
      dto.messageType ?? 'text',
      dto.content,
    );
  }

  @Post('conversations/:conversationId/read')
  @HttpCode(200)
  async read(
    @Req() req: Request,
    @Param('conversationId') conversationId: string,
  ) {
    await this.chatService.markRead(req.user as AuthUser, conversationId);
    return { conversation_id: conversationId, unread_count: 0 };
  }
}
