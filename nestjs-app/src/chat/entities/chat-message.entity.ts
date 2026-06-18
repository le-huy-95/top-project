import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type MessageDirection = 'in' | 'out';

/**
 * Tin nhắn chi tiết giữa người bán và người mua.
 * message_id là unique để xử lý idempotent khi nhận webhook push trùng.
 */
@Entity('chat_messages')
@Index(['conversationId', 'timestamp'])
export class ChatMessage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'message_id', unique: true })
  messageId: string;

  @Column({ name: 'conversation_id' })
  conversationId: string;

  @Column({ name: 'shop_id', type: 'bigint' })
  shopId: string;

  @Column({ name: 'from_id' })
  fromId: string;

  @Column({ name: 'to_id' })
  toId: string;

  @Column({ name: 'message_type', default: 'text' })
  messageType: string;

  @Column({ name: 'content', type: 'jsonb', default: {} })
  content: Record<string, unknown>;

  // 'in' = tin đến từ buyer (webhook push), 'out' = tin do seller gửi đi.
  @Column({ name: 'direction', default: 'in' })
  direction: MessageDirection;

  @Column({ name: 'timestamp', type: 'bigint' })
  timestamp: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
