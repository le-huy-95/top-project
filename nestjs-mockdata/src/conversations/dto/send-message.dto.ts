import {
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
} from 'class-validator';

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
  conversation_id: string;

  @IsOptional()
  @IsString()
  @IsIn(SUPPORTED_MESSAGE_TYPES)
  message_type?: SupportedMessageType = 'text';

  // Nội dung tin nhắn dạng object, ví dụ:
  //  - text:    { "text": "Xin chào" }
  //  - image:   { "url": "https://..." }
  //  - product: { "item_id": 123456 }
  @IsObject()
  content: Record<string, unknown>;
}
