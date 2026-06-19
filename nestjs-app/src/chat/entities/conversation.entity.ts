import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Cache danh sách hội thoại đồng bộ từ Shopee mock (get_conversation_list).
 */
@Entity('conversations')
@Index(['shopId', 'lastMessageTimestamp'])
export class Conversation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'conversation_id', unique: true })
  conversationId: string;

  @Column({ name: 'shop_id', type: 'bigint' })
  shopId: string;

  // Tên shop sở hữu hội thoại (hiển thị làm tiêu đề cuộc trò chuyện).
  @Column({ name: 'shop_name', type: 'varchar', default: '' })
  shopName: string;

  @Column({ name: 'to_id' })
  toId: string;

  @Column({ name: 'from_id' })
  fromId: string;

  @Column({ name: 'last_message_id', default: '' })
  lastMessageId: string;

  @Column({ name: 'last_message_content', type: 'text', default: '' })
  lastMessageContent: string;

  @Column({ name: 'unread_count', type: 'int', default: 0 })
  unreadCount: number;

  // Mốc thời gian (epoch giây) đã đọc của mỗi phía, đồng bộ từ Shopee mock và
  // cập nhật realtime. Dùng để hiển thị trạng thái "Đã xem".
  @Column({ name: 'buyer_last_read_timestamp', type: 'bigint', default: 0 })
  buyerLastReadTimestamp: string;

  @Column({ name: 'seller_last_read_timestamp', type: 'bigint', default: 0 })
  sellerLastReadTimestamp: string;

  @Column({ name: 'last_message_timestamp', type: 'bigint', default: 0 })
  lastMessageTimestamp: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
