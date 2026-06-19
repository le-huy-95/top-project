import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { randomUUID } from 'crypto';
import { ShopeeAuthGuard } from '../shopee/shopee-auth.guard';
import { ShopeeSignService } from '../shopee/shopee-sign.service';
import { GetConversationListDto } from './dto/get-conversation-list.dto';
import { GetMessageDto } from './dto/get-message.dto';
import { ReadConversationDto } from './dto/read-conversation.dto';
import { SendMessageDto } from './dto/send-message.dto';
import { ConversationsService } from './conversations.service';
import { MessagesService } from './messages.service';

const SHOP_LIST_PATH = '/api/v2/sellerchat/get_shop_list';
const MAX_TIMESTAMP_DRIFT_SECONDS = 300;

@Controller('api/v2/sellerchat')
export class ConversationsController {
  constructor(
    private readonly conversationsService: ConversationsService,
    private readonly messagesService: MessagesService,
    private readonly signService: ShopeeSignService,
  ) {}

  /**
   * Liệt kê các shop mà partner (ISV) được phép truy cập. Ký theo public sign
   * (partner_id + path + timestamp) vì đây là API cấp partner, không gắn shop_id.
   */
  @Get('get_shop_list')
  async getShopList(
    @Query('partner_id') partnerId: string,
    @Query('timestamp') timestamp: string,
    @Query('sign') sign: string,
  ) {
    if (!partnerId || !timestamp || !sign) {
      throw new BadRequestException(
        'Missing required query parameters: partner_id, timestamp, sign',
      );
    }
    if (partnerId !== this.signService.partnerId) {
      throw new UnauthorizedException('Invalid partner_id');
    }

    const timestampNumber = Number(timestamp);
    if (Number.isNaN(timestampNumber)) {
      throw new BadRequestException('Invalid timestamp');
    }
    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestampNumber) > MAX_TIMESTAMP_DRIFT_SECONDS) {
      throw new UnauthorizedException('Timestamp expired or invalid');
    }
    if (!this.signService.verifyPublicSign(SHOP_LIST_PATH, timestampNumber, sign)) {
      throw new UnauthorizedException('Invalid signature');
    }

    const shopList = await this.conversationsService.listShops();
    return {
      error: '',
      message: '',
      warning: '',
      request_id: randomUUID(),
      response: { shop_list: shopList },
    };
  }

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
