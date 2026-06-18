import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type ParticipantType = 'buyer' | 'seller';

@Entity('participants')
@Index(['type'])
export class Participant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // Trùng với from_id / to_id trong conversations & messages
  // (ví dụ: 'seller_shop', 'buyer_1001').
  @Column({ name: 'participant_id', unique: true })
  participantId: string;

  @Column({ name: 'type', default: 'buyer' })
  type: ParticipantType;

  @Column({ name: 'name' })
  name: string;

  // Với seller: shop_id của shop. Với buyer: có thể để trống.
  @Column({ name: 'shop_id', type: 'bigint', nullable: true })
  shopId: string | null;

  @Column({ name: 'avatar_url', type: 'text', nullable: true })
  avatarUrl: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
