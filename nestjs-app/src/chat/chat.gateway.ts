import { Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { AuthService } from '../auth/auth.service';
import { AuthUser } from '../auth/jwt-payload.interface';
import {
  CHAT_CONVERSATION_UPDATED_EVENT,
  CHAT_NEW_MESSAGE_EVENT,
  type ChatConversationUpdatedPayload,
  type ChatNewMessagePayload,
} from './chat.events';
import { ChatService } from './chat.service';
import { Conversation } from './entities/conversation.entity';
import { ShopeeClientService } from './shopee-client.service';

interface AckOk<T> {
  ok: true;
  data: T;
}

interface AckError {
  ok: false;
  error: string;
}

type Ack<T> = AckOk<T> | AckError;

/**
 * Push Gateway tầng client: giữ kết nối Socket.IO, xác thực bằng JWT,
 * cho phép client lấy danh sách hội thoại / tin nhắn ngay qua socket,
 * và đẩy realtime new_message + conversation_updated theo room (external_id).
 */
@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: '*' },
})
export class ChatGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(ChatGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(
    private readonly authService: AuthService,
    private readonly chatService: ChatService,
    private readonly shopeeClient: ShopeeClientService,
  ) {}

  private static room(externalId: string): string {
    return `user:${externalId}`;
  }

  handleConnection(client: Socket): void {
    const token =
      (client.handshake.auth?.token as string | undefined) ??
      (client.handshake.query?.token as string | undefined);

    if (!token) {
      this.logger.warn(`Reject socket ${client.id}: thiếu token`);
      client.emit('unauthorized', { message: 'Thiếu JWT token' });
      client.disconnect(true);
      return;
    }

    let user: AuthUser;
    try {
      user = this.authService.verifyToken(token);
    } catch {
      this.logger.warn(`Reject socket ${client.id}: token không hợp lệ`);
      client.emit('unauthorized', { message: 'Token không hợp lệ' });
      client.disconnect(true);
      return;
    }

    client.data.user = user;
    void client.join(ChatGateway.room(user.externalId));
    if (user.accountType === 'seller' && user.shopId) {
      void client.join(`shop:${user.shopId}`);
    }

    this.logger.log(
      `Socket ${client.id} connected as ${user.externalId} (${user.accountType})`,
    );
    client.emit('connected', {
      externalId: user.externalId,
      accountType: user.accountType,
    });
  }

  handleDisconnect(client: Socket): void {
    const user = client.data.user as AuthUser | undefined;
    this.logger.log(
      `Socket ${client.id} disconnected${user ? ` (${user.externalId})` : ''}`,
    );
  }

  /** Client chủ động yêu cầu danh sách hội thoại qua socket. */
  @SubscribeMessage('get_conversations')
  async getConversations(
    @ConnectedSocket() client: Socket,
  ): Promise<Ack<Conversation[]>> {
    const user = client.data.user as AuthUser | undefined;
    if (!user) {
      return { ok: false, error: 'Chưa xác thực' };
    }

    const conversations =
      user.accountType === 'seller'
        ? await this.chatService.listConversationsForSeller(
            user.shopId ?? this.shopeeClient.shopId,
          )
        : await this.chatService.listConversationsForBuyer(user.externalId);

    return { ok: true, data: conversations };
  }

  /** Client lấy lịch sử tin nhắn của một hội thoại qua socket. */
  @SubscribeMessage('get_messages')
  async getMessages(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId?: string },
  ): Promise<Ack<unknown[]>> {
    const user = client.data.user as AuthUser | undefined;
    if (!user) {
      return { ok: false, error: 'Chưa xác thực' };
    }

    const conversationId = body?.conversationId;
    if (!conversationId) {
      return { ok: false, error: 'Thiếu conversationId' };
    }

    const conversation = await this.chatService.getConversation(conversationId);
    if (!conversation || !this.canAccess(user, conversation)) {
      return { ok: false, error: 'Không có quyền truy cập hội thoại' };
    }

    const messages = await this.chatService.listMessages(conversationId);
    return { ok: true, data: messages };
  }

  /** Đánh dấu hội thoại đã đọc (reset unread) và phát realtime cập nhật. */
  @SubscribeMessage('read_conversation')
  async readConversation(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { conversationId?: string },
  ): Promise<Ack<Conversation>> {
    const user = client.data.user as AuthUser | undefined;
    if (!user) {
      return { ok: false, error: 'Chưa xác thực' };
    }

    const conversationId = body?.conversationId;
    if (!conversationId) {
      return { ok: false, error: 'Thiếu conversationId' };
    }

    const conversation = await this.chatService.getConversation(conversationId);
    if (!conversation || !this.canAccess(user, conversation)) {
      return { ok: false, error: 'Không có quyền truy cập hội thoại' };
    }

    const updated = await this.chatService.markConversationRead(conversationId);
    return { ok: true, data: updated ?? conversation };
  }

  private canAccess(user: AuthUser, conversation: Conversation): boolean {
    if (user.accountType === 'seller') {
      return (
        conversation.shopId === (user.shopId ?? this.shopeeClient.shopId)
      );
    }
    return (
      conversation.toId === user.externalId ||
      conversation.fromId === user.externalId
    );
  }

  @OnEvent(CHAT_NEW_MESSAGE_EVENT)
  handleNewMessage(payload: ChatNewMessagePayload): void {
    if (!this.server) {
      return;
    }
    this.server
      .to(ChatGateway.room(payload.toId))
      .to(ChatGateway.room(payload.fromId))
      .emit('new_message', payload);
  }

  @OnEvent(CHAT_CONVERSATION_UPDATED_EVENT)
  handleConversationUpdated(payload: ChatConversationUpdatedPayload): void {
    if (!this.server) {
      return;
    }
    const { conversation } = payload;
    this.server
      .to(ChatGateway.room(conversation.toId))
      .to(ChatGateway.room(conversation.fromId))
      .to(`shop:${conversation.shopId}`)
      .emit('conversation_updated', conversation);
  }
}
