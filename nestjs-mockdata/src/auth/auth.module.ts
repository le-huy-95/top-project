import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountsModule } from '../accounts/accounts.module';
import { Participant } from '../conversations/entities/participant.entity';
import { Shop } from '../conversations/entities/shop.entity';
import { ShopeeModule } from '../shopee/shopee.module';
import { AccountAuthController } from './account-auth.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { ShopeeLoginValidationMiddleware } from './shopee-login.middleware';

@Module({
  imports: [
    TypeOrmModule.forFeature([Shop, Participant]),
    ShopeeModule,
    AccountsModule,
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>(
          'JWT_SECRET',
          'super_secret_jwt_key_for_mock_demo',
        ),
        signOptions: {
          expiresIn: configService.get<string>(
            'JWT_EXPIRES_IN',
            '1d',
          ) as unknown as number,
        },
      }),
    }),
  ],
  controllers: [AuthController, AccountAuthController],
  providers: [AuthService, JwtStrategy, ShopeeLoginValidationMiddleware],
  exports: [AuthService],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Validate trước khi vào controller đăng nhập Shopee mock.
    consumer
      .apply(ShopeeLoginValidationMiddleware)
      .forRoutes({ path: 'api/v2/auth/login', method: RequestMethod.POST });
  }
}
