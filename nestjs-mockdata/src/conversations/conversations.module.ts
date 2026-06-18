import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PushModule } from '../push/push.module';
import { RealtimeModule } from '../realtime/realtime.module';
import { ShopeeModule } from '../shopee/shopee.module';
import { ConversationsController } from './conversations.controller';
import { ConversationsSeedService } from './conversations-seed.service';
import { ConversationsService } from './conversations.service';
import { MessagesService } from './messages.service';
import { Conversation } from './entities/conversation.entity';
import { Message } from './entities/message.entity';
import { Participant } from './entities/participant.entity';
import { Shop } from './entities/shop.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Conversation, Message, Participant, Shop]),
    ShopeeModule,
    PushModule,
    RealtimeModule,
  ],
  controllers: [ConversationsController],
  providers: [ConversationsService, MessagesService, ConversationsSeedService],
  exports: [ConversationsService, MessagesService, TypeOrmModule],
})
export class ConversationsModule {}
