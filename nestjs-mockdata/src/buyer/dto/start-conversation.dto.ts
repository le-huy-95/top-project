import { IsNotEmpty, IsString } from 'class-validator';

/**
 * Bắt đầu (hoặc lấy lại) một hội thoại giữa người mua và một shop.
 */
export class StartConversationDto {
  @IsString()
  @IsNotEmpty()
  buyerId: string;

  @IsString()
  @IsNotEmpty()
  shopId: string;
}
