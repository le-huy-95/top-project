import { Module } from '@nestjs/common';
import { ShopeeAuthGuard } from './shopee-auth.guard';
import { ShopeeSignService } from './shopee-sign.service';

@Module({
  providers: [ShopeeSignService, ShopeeAuthGuard],
  exports: [ShopeeSignService, ShopeeAuthGuard],
})
export class ShopeeModule {}
