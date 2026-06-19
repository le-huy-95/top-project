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
// Mỗi user có thể kết nối nhiều shop; chỉ chặn trùng cùng một shop của user.
@Index(['userId', 'shopId'], { unique: true })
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

  // Tên shop hiển thị (lấy từ luồng login Shopee). Có thể trống với dữ liệu cũ.
  @Column({ name: 'shop_name', type: 'varchar', default: '' })
  shopName: string;

  @Column({ name: 'access_token', type: 'text' })
  accessToken: string;

  @Column({ name: 'refresh_token', type: 'text' })
  refreshToken: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
