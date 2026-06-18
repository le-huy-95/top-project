import { IsIn, IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';

export const SUPPORTED_MESSAGE_TYPES = [
  'text',
  'image',
  'product',
  'order',
  'sticker',
] as const;

export type SupportedMessageType = (typeof SUPPORTED_MESSAGE_TYPES)[number];

export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  conversationId: string;

  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_MESSAGE_TYPES)
  messageType?: SupportedMessageType = 'text';

  @IsObject()
  content: Record<string, unknown>;
}
