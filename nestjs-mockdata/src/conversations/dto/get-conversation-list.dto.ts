import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class GetConversationListDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  page_size?: number = 10;

  @IsOptional()
  @IsString()
  cursor?: string;
}

export class ShopeeCommonQueryDto {
  @IsString()
  partner_id: string;

  @IsString()
  timestamp: string;

  @IsString()
  access_token: string;

  @IsString()
  shop_id: string;

  @IsString()
  sign: string;
}
