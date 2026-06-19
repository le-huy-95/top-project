import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Tạo shop mới do người mua khởi tạo. shopName bắt buộc; mô tả và logo tùy chọn.
 */
export class CreateShopDto {
  @IsString()
  @IsNotEmpty()
  buyerId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  shopName: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  logoUrl?: string;
}
