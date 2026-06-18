import { IsIn, IsOptional, IsString, MinLength } from 'class-validator';
import type { AccountType } from '../../accounts/entities/account.entity';

export class RegisterDto {
  @IsString()
  username: string;

  @IsString()
  @MinLength(6)
  password: string;

  @IsString()
  displayName: string;

  // 'seller' hoặc 'buyer'. Mặc định 'buyer' nếu bỏ trống.
  @IsOptional()
  @IsIn(['seller', 'buyer'])
  accountType?: AccountType;

  @IsOptional()
  @IsString()
  externalId?: string;
}
