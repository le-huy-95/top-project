import { Module } from '@nestjs/common';
import { ConversationsModule } from '../conversations/conversations.module';
import { BuyerController } from './buyer.controller';
import { BuyerService } from './buyer.service';

@Module({
  imports: [ConversationsModule],
  controllers: [BuyerController],
  providers: [BuyerService],
})
export class BuyerModule {}
