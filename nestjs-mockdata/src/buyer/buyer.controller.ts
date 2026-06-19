import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Query,
} from '@nestjs/common';
import { BuyerLoginDto } from './dto/buyer-login.dto';
import { BuyerReadDto } from './dto/buyer-read.dto';
import { BuyerSendDto } from './dto/buyer-send.dto';
import { CreateShopDto } from './dto/create-shop.dto';
import { StartConversationDto } from './dto/start-conversation.dto';
import { BuyerService } from './buyer.service';

/**
 * API dành cho app NGƯỜI MUA (mô phỏng Shopee). Không yêu cầu HMAC sign như
 * các API sellerchat; chỉ định danh theo buyer_id để demo realtime chat.
 */
@Controller('api/v2/buyer')
export class BuyerController {
  constructor(private readonly buyerService: BuyerService) {}

  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: BuyerLoginDto) {
    const profile = await this.buyerService.login(dto.buyerId, dto.name);
    return { error: '', message: '', response: profile };
  }

  @Get('conversations')
  async conversations(@Query('buyer_id') buyerId: string) {
    if (!buyerId) {
      throw new BadRequestException('Thiếu buyer_id');
    }
    const list = await this.buyerService.listConversations(buyerId);
    return { error: '', message: '', response: { conversation_list: list } };
  }

  @Get('messages')
  async messages(
    @Query('buyer_id') buyerId: string,
    @Query('conversation_id') conversationId: string,
  ) {
    if (!buyerId || !conversationId) {
      throw new BadRequestException('Thiếu buyer_id hoặc conversation_id');
    }
    const list = await this.buyerService.getMessages(buyerId, conversationId);
    return { error: '', message: '', response: { message_list: list } };
  }

  @Post('send')
  @HttpCode(200)
  async send(@Body() dto: BuyerSendDto) {
    const message = await this.buyerService.send(
      dto.buyerId,
      dto.conversationId,
      dto.messageType ?? 'text',
      dto.content,
    );
    return { error: '', message: '', response: message };
  }

  /** Người mua đánh dấu đã đọc hội thoại (recibo de leitura "Đã xem"). */
  @Post('conversations/read')
  @HttpCode(200)
  async read(@Body() dto: BuyerReadDto) {
    const result = await this.buyerService.markRead(
      dto.buyerId,
      dto.conversationId,
    );
    return { error: '', message: '', response: result };
  }

  /**
   * Danh sách shop. Mặc định trả về các shop KHÔNG phải của người mua hiện tại
   * (để nhắn tin). Truyền scope=all để lấy TẤT CẢ shop kèm cờ is_mine.
   */
  @Get('shops')
  async shops(
    @Query('buyer_id') buyerId: string,
    @Query('scope') scope?: string,
  ) {
    if (!buyerId) {
      throw new BadRequestException('Thiếu buyer_id');
    }
    const list =
      scope === 'all'
        ? await this.buyerService.listShops(buyerId)
        : await this.buyerService.listOtherShops(buyerId);
    return { error: '', message: '', response: { shop_list: list } };
  }

  /** Tạo shop mới do người mua khởi tạo. */
  @Post('shops')
  @HttpCode(201)
  async createShop(@Body() dto: CreateShopDto) {
    const shop = await this.buyerService.createShop(
      dto.buyerId,
      dto.shopName,
      dto.description,
      dto.logoUrl,
    );
    return { error: '', message: '', response: shop };
  }

  /** Bắt đầu (hoặc lấy lại) hội thoại với một shop. */
  @Post('conversations')
  @HttpCode(200)
  async startConversation(@Body() dto: StartConversationDto) {
    const conversation = await this.buyerService.startConversation(
      dto.buyerId,
      dto.shopId,
    );
    return { error: '', message: '', response: conversation };
  }
}
