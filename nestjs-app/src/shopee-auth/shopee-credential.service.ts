import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ShopeeCredential } from './entities/shopee-credential.entity';

export interface UpsertCredentialInput {
  userId: string;
  partnerId: string;
  partnerKey: string;
  shopId: string;
  shopName: string;
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class ShopeeCredentialService {
  constructor(
    @InjectRepository(ShopeeCredential)
    private readonly credentialRepository: Repository<ShopeeCredential>,
  ) {}

  findByUserAndShop(
    userId: string,
    shopId: string,
  ): Promise<ShopeeCredential | null> {
    return this.credentialRepository.findOne({ where: { userId, shopId } });
  }

  /** Liệt kê tất cả shop Shopee mà user đã uỷ quyền (có thể nhiều shop). */
  listByUserId(userId: string): Promise<ShopeeCredential[]> {
    return this.credentialRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Tạo mới hoặc cập nhật credential theo cặp (user, shop). Kết nối shop mới
   * sẽ thêm bản ghi mới; kết nối lại cùng shop sẽ cập nhật token/tên.
   */
  async upsert(input: UpsertCredentialInput): Promise<ShopeeCredential> {
    const existing = await this.findByUserAndShop(input.userId, input.shopId);
    if (existing) {
      existing.partnerId = input.partnerId;
      existing.partnerKey = input.partnerKey;
      existing.shopName = input.shopName;
      existing.accessToken = input.accessToken;
      existing.refreshToken = input.refreshToken;
      return this.credentialRepository.save(existing);
    }

    const credential = this.credentialRepository.create({
      userId: input.userId,
      partnerId: input.partnerId,
      partnerKey: input.partnerKey,
      shopId: input.shopId,
      shopName: input.shopName,
      accessToken: input.accessToken,
      refreshToken: input.refreshToken,
    });
    return this.credentialRepository.save(credential);
  }
}
