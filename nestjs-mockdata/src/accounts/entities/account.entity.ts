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
 * Bảng tài khoản đăng nhập (người mua & người bán) của mock server.
 *
 * Đây là nơi lưu thông tin của user đang đăng nhập. external_id trùng với
 * from_id / to_id trong conversations & messages (ví dụ 'seller_shop',
 * 'buyer_1001') để liên kết tài khoản với hội thoại.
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

  // 'seller' = người bán, 'buyer' = người mua.
  @Column({ name: 'account_type', default: 'buyer' })
  accountType: AccountType;

  // ID định danh trong hệ thống chat (trùng participant_id).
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
