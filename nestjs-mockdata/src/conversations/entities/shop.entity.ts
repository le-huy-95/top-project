import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('shops')
export class Shop {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'shop_id', type: 'bigint', unique: true })
  shopId: string;

  @Column({ name: 'shop_name' })
  shopName: string;

  // ID người bán quản lý shop (trùng participant_id type 'seller').
  @Column({ name: 'seller_id', type: 'varchar', nullable: true })
  sellerId: string | null;

  // ID người mua đã tạo shop này (dùng để lọc "shop của tôi" / "shop khác").
  @Column({ name: 'creator_id', type: 'varchar', nullable: true })
  creatorId: string | null;

  @Column({ name: 'partner_id', type: 'varchar', nullable: true })
  partnerId: string | null;

  @Column({ name: 'region', default: 'VN' })
  region: string;

  // normal | banned | frozen
  @Column({ name: 'status', default: 'normal' })
  status: string;

  @Column({ name: 'description', type: 'text', nullable: true })
  description: string | null;

  @Column({ name: 'logo_url', type: 'text', nullable: true })
  logoUrl: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
