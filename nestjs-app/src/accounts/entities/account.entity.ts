import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type AccountType = 'seller' | 'buyer';

/**
 * Bảng lưu thông tin đăng nhập của shop (seller) hoặc người mua (buyer).
 * external_id trùng với from_id/to_id bên nestjs-mockdata
 * (ví dụ: 'seller_shop', 'buyer_1001') để map hội thoại & tin nhắn.
 */
@Entity('accounts')
@Index(['accountType'])
export class Account {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'username', unique: true })
  username: string;

  @Column({ name: 'password_hash' })
  passwordHash: string;

  @Column({ name: 'account_type', default: 'buyer' })
  accountType: AccountType;

  // Định danh dùng trong hệ thống chat (seller_shop / buyer_1001...).
  @Column({ name: 'external_id', unique: true })
  externalId: string;

  @Column({ name: 'display_name' })
  displayName: string;

  // Với seller: shop_id của shop. Với buyer: null.
  @Column({ name: 'shop_id', type: 'bigint', nullable: true })
  shopId: string | null;

  @Column({ name: 'avatar_url', type: 'text', nullable: true })
  avatarUrl: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
