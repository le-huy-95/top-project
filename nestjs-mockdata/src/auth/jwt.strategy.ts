import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser, JwtPayload } from './jwt-payload.interface';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.get<string>(
        'JWT_SECRET',
        'super_secret_jwt_key_for_mock_demo',
      ),
    });
  }

  validate(payload: JwtPayload): AuthUser {
    return {
      id: payload.sub,
      externalId: payload.externalId,
      accountType: payload.accountType,
      shopId: payload.shopId,
      displayName: payload.displayName,
    };
  }
}
