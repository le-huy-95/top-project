import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AccountsModule } from './accounts/accounts.module';
import { AuthModule } from './auth/auth.module';
import { ChatModule } from './chat/chat.module';
import { ShopeeAuthModule } from './shopee-auth/shopee-auth.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        host: configService.get<string>('DB_HOST', 'localhost'),
        port: configService.get<number>('DB_PORT', 5434),
        username: configService.get<string>('DB_USERNAME', 'appuser'),
        password: configService.get<string>('DB_PASSWORD', 'apppass'),
        database: configService.get<string>('DB_DATABASE', 'appdata'),
        autoLoadEntities: true,
        synchronize: true,
      }),
    }),
    AccountsModule,
    AuthModule,
    ChatModule,
    ShopeeAuthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
