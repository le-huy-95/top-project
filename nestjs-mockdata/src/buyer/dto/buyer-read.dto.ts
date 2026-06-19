import { IsNotEmpty, IsString } from 'class-validator';

export class BuyerReadDto {
  @IsString()
  @IsNotEmpty()
  buyerId: string;

  @IsString()
  @IsNotEmpty()
  conversationId: string;
}
