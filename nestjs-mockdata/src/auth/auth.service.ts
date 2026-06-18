import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AccountsService } from '../accounts/accounts.service';
import { Account } from '../accounts/entities/account.entity';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthUser, JwtPayload } from './jwt-payload.interface';

export interface AuthResult {
  access_token: string;
  refresh_token: string;
  account: {
    id: string;
    username: string;
    externalId: string;
    accountType: Account['accountType'];
    shopId: string | null;
    displayName: string;
    avatarUrl: string | null;
  };
}

@Injectable()
export class AuthService {
  private readonly defaultShopId: string;
  private readonly refreshSecret: string;
  private readonly refreshExpiresIn: string;

  constructor(
    private readonly accountsService: AccountsService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {
    this.defaultShopId = this.configService.get<string>(
      'MOCK_SHOP_ID',
      '12345678',
    );
    this.refreshSecret = this.configService.get<string>(
      'JWT_REFRESH_SECRET',
      'super_secret_refresh_jwt_key_for_mock_demo',
    );
    this.refreshExpiresIn = this.configService.get<string>(
      'JWT_REFRESH_EXPIRES_IN',
      '7d',
    );
  }

  async register(dto: RegisterDto): Promise<AuthResult> {
    const existing = await this.accountsService.findByUsername(dto.username);
    if (existing) {
      throw new ConflictException('Username đã tồn tại');
    }

    const externalId = dto.externalId ?? dto.username;
    const existingExternal =
      await this.accountsService.findByExternalId(externalId);
    if (existingExternal) {
      throw new ConflictException('externalId đã tồn tại');
    }

    const accountType = dto.accountType ?? 'buyer';
    const passwordHash = await bcrypt.hash(dto.password, 10);

    const account = await this.accountsService.create({
      username: dto.username,
      passwordHash,
      accountType,
      externalId,
      displayName: dto.displayName,
      // Seller gắn với shop demo; buyer không có shop.
      shopId: accountType === 'seller' ? this.defaultShopId : null,
    });

    return this.buildAuthResult(account);
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const account = await this.accountsService.findByUsername(dto.username);
    if (!account) {
      throw new UnauthorizedException('Sai username hoặc mật khẩu');
    }

    const ok = await bcrypt.compare(dto.password, account.passwordHash);
    if (!ok) {
      throw new UnauthorizedException('Sai username hoặc mật khẩu');
    }

    return this.buildAuthResult(account);
  }

  async refresh(refreshToken: string): Promise<AuthResult> {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.refreshSecret,
      });
    } catch {
      throw new UnauthorizedException(
        'Refresh token không hợp lệ hoặc đã hết hạn',
      );
    }

    const account = await this.accountsService.findById(payload.sub);
    if (!account) {
      throw new UnauthorizedException('Tài khoản không tồn tại');
    }

    return this.buildAuthResult(account);
  }

  /** Dùng cho RealtimeGateway xác thực JWT trong handshake socket. */
  verifyToken(token: string): AuthUser {
    const payload = this.jwtService.verify<JwtPayload>(token);
    return {
      id: payload.sub,
      externalId: payload.externalId,
      accountType: payload.accountType,
      shopId: payload.shopId,
      displayName: payload.displayName,
    };
  }

  private buildAuthResult(account: Account): AuthResult {
    const payload: JwtPayload = {
      sub: account.id,
      externalId: account.externalId,
      accountType: account.accountType,
      shopId: account.shopId,
      displayName: account.displayName,
    };

    return {
      access_token: this.jwtService.sign(payload),
      refresh_token: this.jwtService.sign(payload, {
        secret: this.refreshSecret,
        expiresIn: this.refreshExpiresIn as unknown as number,
      }),
      account: {
        id: account.id,
        username: account.username,
        externalId: account.externalId,
        accountType: account.accountType,
        shopId: account.shopId,
        displayName: account.displayName,
        avatarUrl: account.avatarUrl,
      },
    };
  }
}
