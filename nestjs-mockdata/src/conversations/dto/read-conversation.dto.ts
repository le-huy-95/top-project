import { IsNotEmpty, IsString } from 'class-validator';

export class ReadConversationDto {
  @IsString()
  @IsNotEmpty()
  conversation_id: string;
}
