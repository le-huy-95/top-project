import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ShopeeClientService } from '../chat/shopee-client.service';
import { ShopeeCredential } from './entities/shopee-credential.entity';
import { ShopeeAuthController } from './shopee-auth.controller';
import { ShopeeCredentialService } from './shopee-credential.service';

@Module({
  imports: [TypeOrmModule.forFeature([ShopeeCredential]), AuthModule],
  controllers: [ShopeeAuthController],
  providers: [ShopeeCredentialService, ShopeeClientService],
  exports: [ShopeeCredentialService],
})
export class ShopeeAuthModule {}
