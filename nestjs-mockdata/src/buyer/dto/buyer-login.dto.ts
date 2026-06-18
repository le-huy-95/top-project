import { IsOptional, IsString } from 'class-validator';

/**
 * Đăng nhập cho người mua (mô phỏng Shopee app phía buyer).
 * Demo nên chấp nhận mọi mật khẩu; buyer_id để chọn danh tính người mua
 * (mặc định buyer_1001 nếu bỏ trống).
 */
export class BuyerLoginDto {
  @IsOptional()
  @IsString()
  buyerId?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  password?: string;
}
