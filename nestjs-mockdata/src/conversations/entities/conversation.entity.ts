import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('conversations')
@Index(['shopId', 'lastMessageTimestamp'])
export class Conversation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'conversation_id', unique: true })
  conversationId: string;

  @Column({ name: 'shop_id', type: 'bigint' })
  shopId: string;

  @Column({ name: 'to_id' })
  toId: string;

  @Column({ name: 'from_id' })
  fromId: string;

  @Column({ name: 'last_message_id' })
  lastMessageId: string;

  @Column({ name: 'last_message_content', type: 'text' })
  lastMessageContent: string;

  @Column({ name: 'unread_count', type: 'int', default: 0 })
  unreadCount: number;

  @Column({ name: 'last_message_timestamp', type: 'bigint' })
  lastMessageTimestamp: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
