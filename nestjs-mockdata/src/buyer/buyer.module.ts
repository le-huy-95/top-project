import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module';
import { PushModule } from '../push/push.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { BuyerController } from './buyer.controller';
import { BuyerService } from './buyer.service';

@Module({
  imports: [ConversationsModule, PushModule, RealtimeModule],
  controllers: [BuyerController],
  providers: [BuyerService],
})
export class BuyerModule {}
