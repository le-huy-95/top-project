import {
  Body,
  Controller,
  HttpCode,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'crypto';
import { ShopeeAuthGuard } from '../shopee/shopee-auth.guard';
import { GetConversationListDto } from './dto/get-conversation-list.dto';
import { GetMessageDto } from './dto/get-message.dto';
import { ReadConversationDto } from './dto/read-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { ConversationsService } from './conversations.service';
import { MessagesService } from './messages.service';

@Controller('api/v2/sellerchat')
export class ConversationsController {
  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly messagesService: MessagesService,
  ) {}

  @Post('get_conversation_list')
  @HttpCode(200)
  @UseGuards(ShopeeAuthGuard)
  async getConversationList(
    @Query('shop_id') shopId: string,
    @Body() body: GetConversationListDto,
    @Req() request: Request,
  ) {
    const auth = request.shopeeAuth;
    const effectiveShopId = auth?.shopId ?? shopId;
    const pageSize = body.page_size ?? 10;

    const response = await this.conversationsService.getConversationList(
      effectiveShopId,
      pageSize,
      body.cursor,
    );

    return {
      error: '',
      message: '',
      warning: '',
      request_id: randomUUID(),
      response,
    };
  }

  @Post('get_message')
  @HttpCode(200)
  @UseGuards(ShopeeAuthGuard)
  async getMessage(
    @Query('shop_id') shopId: string,
    @Body() body: GetMessageDto,
    @Req() request: Request,
  ) {
    const auth = request.shopeeAuth;
    const effectiveShopId = auth?.shopId ?? shopId;
    const pageSize = body.page_size ?? 20;

    const response = await this.messagesService.getMessage(
      effectiveShopId,
      body.conversation_id,
      pageSize,
      body.cursor,
    );

    return {
      error: '',
      message: '',
      warning: '',
      request_id: randomUUID(),
      response,
    };
  }

  @Post('send_message')
  @HttpCode(200)
  @UseGuards(ShopeeAuthGuard)
  async sendMessage(
    @Query('shop_id') shopId: string,
    @Body() body: SendMessageDto,
    @Req() request: Request,
  ) {
    const auth = request.shopeeAuth;
    const effectiveShopId = auth?.shopId ?? shopId;
    const messageType = body.message_type ?? 'text';

    const response = await this.messagesService.sendMessage(
      effectiveShopId,
      body.conversation_id,
      messageType,
      body.content,
    );

    return {
      error: '',
      message: '',
      warning: '',
      request_id: randomUUID(),
      response,
    };
  }

  @Post('simulate_incoming')
  @HttpCode(200)
  @UseGuards(ShopeeAuthGuard)
  async simulateIncoming(
    @Query('shop_id') shopId: string,
    @Body() body: SendMessageDto,
    @Req() request: Request,
  ) {
    const auth = request.shopeeAuth;
    const effectiveShopId = auth?.shopId ?? shopId;
    const messageType = body.message_type ?? 'text';

    const response = await this.messagesService.simulateIncomingMessage(
      effectiveShopId,
      body.conversation_id,
      messageType,
      body.content,
    );

    return {
      error: '',
      message: '',
      warning: '',
      request_id: randomUUID(),
      response,
    };
  }

  @Post('read_conversation')
  @HttpCode(200)
  @UseGuards(ShopeeAuthGuard)
  async readConversation(
    @Query('shop_id') shopId: string,
    @Body() body: ReadConversationDto,
    @Req() request: Request,
  ) {
    const auth = request.shopeeAuth;
    const effectiveShopId = auth?.shopId ?? shopId;

    const response = await this.conversationsService.markConversationRead(
      effectiveShopId,
      body.conversation_id,
    );

    return {
      error: '',
      message: '',
      warning: '',
      request_id: randomUUID(),
      response,
    };
  }
}
