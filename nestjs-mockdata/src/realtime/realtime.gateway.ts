import { Logger } from '@nestjs/common';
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

export interface RealtimeMessagePayload {
  conversation_id: string;
  message_id: string;
  from_id: string;
  to_id: string;
  message_type: string;
  content: Record<string, unknown>;
  timestamp: number;
}

/** Payload báo "đã đọc" của một phía trong hội thoại (recibo de leitura). */
export interface RealtimeReadPayload {
  conversation_id: string;
  reader: 'buyer' | 'seller';
  last_read_timestamp: number;
}

/**
 * Gateway realtime cho cả NGƯỜI MUA và NGƯỜI BÁN (mô phỏng Shopee app).
 *
 * Hai cách định danh khi kết nối Socket.IO tới namespace /realtime:
 *  1) JWT (khuyến nghị): handshake.auth.token = access_token. Server giải mã
 *     để biết external_id + accountType, join room user:<external_id> (và
 *     shop:<shop_id> nếu là seller).
 *  2) buyer_id (tương thích ngược cho app người mua cũ): handshake.auth.buyer_id.
 *     Join cả buyer:<id> (legacy) lẫn user:<id> để dùng chung cơ chế emit.
 *
 * Quy ước room:
 *  - user:<external_id> -> mọi tin nhắn mà user là người gửi hoặc nhận.
 *  - buyer:<buyer_id>   -> (legacy) tương thích client buyer cũ.
 *  - shop:<shop_id>     -> cho client phía shop (seller dashboard).
 */
@WebSocketGateway({
  namespace: '/realtime',
  cors: { origin: '*' },
})
export class RealtimeGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  private readonly logger = new Logger(RealtimeGateway.name);

  @WebSocketServer()
  server: Server;

  constructor(private readonly authService: AuthService) {}

  static userRoom(externalId: string): string {
    return `user:${externalId}`;
  }

  static buyerRoom(buyerId: string): string {
    return `buyer:${buyerId}`;
  }

  static shopRoom(shopId: string): string {
    return `shop:${shopId}`;
  }

  handleConnection(client: Socket): void {
    const token =
      (client.handshake.auth?.token as string | undefined) ??
      (client.handshake.query?.token as string | undefined);

    // 1) Ưu tiên xác thực bằng JWT (buyer hoặc seller).
    if (token) {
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
      void client.join(RealtimeGateway.userRoom(user.externalId));
      if (user.accountType === 'seller' && user.shopId) {
        void client.join(RealtimeGateway.shopRoom(user.shopId));
      }
      this.logger.log(
        `Socket ${client.id} connected as ${user.externalId} (${user.accountType})`,
      );
      client.emit('connected', {
        externalId: user.externalId,
        accountType: user.accountType,
      });
      return;
    }

    // 2) Tương thích ngược: định danh bằng buyer_id.
    const buyerId =
      (client.handshake.auth?.buyer_id as string | undefined) ??
      (client.handshake.query?.buyer_id as string | undefined);

    if (buyerId) {
      void client.join(RealtimeGateway.buyerRoom(buyerId));
      void client.join(RealtimeGateway.userRoom(buyerId));
      client.data.buyerId = buyerId;
      this.logger.log(`Buyer socket ${client.id} joined buyer:${buyerId}`);
    }

    client.emit('connected', { buyerId: buyerId ?? null });
  }

  handleDisconnect(client: Socket): void {
    const user = client.data.user as AuthUser | undefined;
    const buyerId = (client.data.buyerId as string | undefined) ?? null;
    const label = user ? user.externalId : buyerId;
    this.logger.log(
      `Socket ${client.id} disconnected${label ? ` (${label})` : ''}`,
    );
  }

  /** Cho phép client chủ động join thêm room buyer sau khi đã kết nối. */
  @SubscribeMessage('join_buyer')
  joinBuyer(
    @ConnectedSocket() client: Socket,
    @MessageBody() body: { buyerId?: string },
  ): { ok: boolean } {
    if (body?.buyerId) {
      void client.join(RealtimeGateway.buyerRoom(body.buyerId));
      void client.join(RealtimeGateway.userRoom(body.buyerId));
      client.data.buyerId = body.buyerId;
      return { ok: true };
    }
    return { ok: false };
  }

  /**
   * Phát một tin nhắn mới tới cả hai phía của hội thoại (buyer & seller) cùng
   * room shop. Dùng from_id / to_id trong payload nên đúng cho mọi chiều và
   * mọi vai trò, đồng thời giữ buyer:<id> để tương thích client cũ.
   *
   * @param buyerId phía người mua của hội thoại (giữ cho tương thích ngược).
   */
  emitNewMessage(
    buyerId: string,
    shopId: string,
    payload: RealtimeMessagePayload,
  ): void {
    if (!this.server) {
      return;
    }
    this.server
      .to(RealtimeGateway.userRoom(payload.from_id))
      .to(RealtimeGateway.userRoom(payload.to_id))
      .to(RealtimeGateway.buyerRoom(buyerId))
      .to(RealtimeGateway.shopRoom(shopId))
      .emit('new_message', payload);
  }

  /**
   * Phát sự kiện "đã đọc" tới cả hai phía của hội thoại để client cập nhật
   * trạng thái "Đã xem" realtime.
   *
   * @param buyerId  người mua của hội thoại (giữ tương thích room buyer cũ).
   * @param sellerId người bán của hội thoại.
   */
  emitConversationRead(
    buyerId: string,
    sellerId: string,
    shopId: string,
    payload: RealtimeReadPayload,
  ): void {
    if (!this.server) {
      return;
    }
    this.server
      .to(RealtimeGateway.userRoom(buyerId))
      .to(RealtimeGateway.userRoom(sellerId))
      .to(RealtimeGateway.buyerRoom(buyerId))
      .to(RealtimeGateway.shopRoom(shopId))
      .emit('conversation_read', payload);
  }
}
