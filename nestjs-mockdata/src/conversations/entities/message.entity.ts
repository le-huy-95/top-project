import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity('messages')
@Index(['conversationId', 'timestamp'])
export class Message {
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

  // Lưu nội dung dưới dạng object để hỗ trợ mọi loại tin nhắn
  // (text/image/product/order...). Ví dụ text: { "text": "..." }
  @Column({ name: 'content', type: 'jsonb', default: {} })
  content: Record<string, unknown>;

  @Column({ name: 'timestamp', type: 'bigint' })
  timestamp: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
