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
import { BuyerSendDto } from './dto/buyer-send.dto';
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
}
