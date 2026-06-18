import { IsIn, IsObject, IsOptional, IsString } from 'class-validator';

export class SendMessageDto {
  @IsString()
  conversationId: string;

  @IsOptional()
  @IsIn(['text', 'image', 'product', 'order', 'sticker'])
  messageType?: string;

  @IsObject()
  content: Record<string, unknown>;
}
