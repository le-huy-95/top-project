import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';

/**
 * Đăng ký tài khoản thường: chỉ cần email, password, displayName.
 * Không còn chia seller/buyer — mọi tài khoản đều như nhau và được kết nối
 * sẵn tới shop demo để có thể test luồng chat ngay sau khi đăng ký.
 */
export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  displayName: string;

  // Tuỳ chọn: định danh chat. Mặc định lấy theo email nếu bỏ trống.
  @IsOptional()
  @IsString()
  externalId?: string;
}
