import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * Lưu bộ thông số dùng để gọi sang Shopee mock (nestjs-mockdata).
 * Mỗi user đang đăng nhập (account.id) gắn với một bộ credential sau khi
 * hoàn tất luồng uỷ quyền (Authorization URL -> login -> lưu token).
 */
@Entity('shopee_credentials')
@Index(['userId'], { unique: true })
export class ShopeeCredential {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // ID của user (account) đang đăng nhập bên nestjs-app.
  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({ name: 'partner_id' })
  partnerId: string;

  @Column({ name: 'partner_key' })
  partnerKey: string;

  @Column({ name: 'shop_id', type: 'bigint' })
  shopId: string;

  @Column({ name: 'access_token', type: 'text' })
  accessToken: string;

  @Column({ name: 'refresh_token', type: 'text' })
  refreshToken: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
