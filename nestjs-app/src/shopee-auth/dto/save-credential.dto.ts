import { IsOptional, IsString, MinLength } from 'class-validator';

/**
 * Payload mà trang login (bên nestjs-mockdata) gửi về sau khi đăng nhập
 * thành công để nestjs-app lưu thông tin uỷ quyền vào database.
 */
export class SaveCredentialDto {
  // state = id của user đang đăng nhập, được truyền qua Authorization URL.
  @IsString()
  @MinLength(1)
  userId: string;

  @IsString()
  @MinLength(1)
  shopId: string;

  // Tên shop hiển thị; tuỳ chọn để tương thích payload cũ.
  @IsOptional()
  @IsString()
  shopName?: string;

  @IsString()
  @MinLength(1)
  accessToken: string;

  @IsString()
  @MinLength(1)
  refreshToken: string;

  // partner_id do trang login trả về; nếu thiếu sẽ lấy theo config server.
  @IsOptional()
  @IsString()
  partnerId?: string;
}
