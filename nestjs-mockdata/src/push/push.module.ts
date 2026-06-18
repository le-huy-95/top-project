import { Module } from '@nestjs/common';
import { ShopeeModule } from '../shopee/shopee.module';
import { PushService } from './push.service';

@Module({
  imports: [ShopeeModule],
  providers: [PushService],
  exports: [PushService],
})
export class PushModule {}
