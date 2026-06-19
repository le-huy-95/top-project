import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ShopeeAuthModule } from '../shopee-auth/shopee-auth.module';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';
import { ConversationsSyncService } from './conversations-sync.service';
import { ChatMessage } from './entities/chat-message.entity';
import { Conversation } from './entities/conversation.entity';
import { PushSignService } from './push-sign.service';
import { ShopeeClientService } from './shopee-client.service';
import { WebhookController } from './webhook.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Conversation, ChatMessage]),
    AuthModule,
    ShopeeAuthModule,
  ],
  controllers: [ChatController, WebhookController],
  providers: [
    ChatService,
    ShopeeClientService,
    ConversationsSyncService,
    PushSignService,
    ChatGateway,
  ],
})
export class ChatModule {}
