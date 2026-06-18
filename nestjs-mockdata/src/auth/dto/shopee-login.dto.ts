import { IsOptional, IsString, MinLength } from 'class-validator';

export class ShopeeLoginDto {
  // Email / Phone / Username trên form đăng nhập Shopee.
  @IsString()
  @MinLength(1)
  account: string;

  @IsString()
  @MinLength(1)
  password: string;

  @IsOptional()
  @IsString()
  partner_id?: string;

  // Region chọn ở dropdown (SG, VN, ...). Chỉ để mô phỏng, không bắt buộc.
  @IsOptional()
  @IsString()
  region?: string;
}
