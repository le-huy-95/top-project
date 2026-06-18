import { IsOptional, IsString, MinLength } from 'class-validator';

/**
 * Đăng ký tài khoản thường: chỉ cần username, password, displayName.
 * Không còn chia seller/buyer — mọi tài khoản đều như nhau và được kết nối
 * sẵn tới shop demo để có thể test luồng chat ngay sau khi đăng ký.
 */
export class RegisterDto {
  @IsString()
  username: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  displayName: string;

  // Tuỳ chọn: định danh chat. Mặc định lấy theo username nếu bỏ trống.
  @IsOptional()
  @IsString()
  externalId?: string;
}
