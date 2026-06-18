import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ShopeeCredential } from './entities/shopee-credential.entity';

export interface UpsertCredentialInput {
  userId: string;
  partnerId: string;
  partnerKey: string;
  shopId: string;
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class ShopeeCredentialService {
  constructor(
    @InjectRepository(ShopeeCredential)
    private readonly credentialRepository: Repository<ShopeeCredential>,
  ) {}

  findByUserId(userId: string): Promise<ShopeeCredential | null> {
    return this.credentialRepository.findOne({ where: { userId } });
  }

  /** Liệt kê các shop Shopee mà user đã uỷ quyền (hiện mỗi user 1 bản ghi). */
  listByUserId(userId: string): Promise<ShopeeCredential[]> {
    return this.credentialRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  /** Tạo mới hoặc cập nhật bộ credential gắn với user đang đăng nhập. */
  async upsert(input: UpsertCredentialInput): Promise<ShopeeCredential> {
    const existing = await this.findByUserId(input.userId);
    if (existing) {
      existing.partnerId = input.partnerId;
      existing.partnerKey = input.partnerKey;
      existing.shopId = input.shopId;
      existing.accessToken = input.accessToken;
      existing.refreshToken = input.refreshToken;
      return this.credentialRepository.save(existing);
    }

    const credential = this.credentialRepository.create({
      userId: input.userId,
      partnerId: input.partnerId,
      partnerKey: input.partnerKey,
      shopId: input.shopId,
      accessToken: input.accessToken,
      refreshToken: input.refreshToken,
    });
    return this.credentialRepository.save(credential);
  }
}
