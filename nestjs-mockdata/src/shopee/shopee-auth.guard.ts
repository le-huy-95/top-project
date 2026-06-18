import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { ShopeeSignService } from './shopee-sign.service';

const MAX_TIMESTAMP_DRIFT_SECONDS = 300;

@Injectable()
export class ShopeeAuthGuard implements CanActivate {
  constructor(private readonly shopeeSignService: ShopeeSignService) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const path = request.path;
    const {
      partner_id: partnerId,
      timestamp,
      access_token: accessToken,
      shop_id: shopId,
      sign,
    } = request.query;

    if (
      !partnerId ||
      !timestamp ||
      !accessToken ||
      !shopId ||
      !sign ||
      Array.isArray(partnerId) ||
      Array.isArray(timestamp) ||
      Array.isArray(accessToken) ||
      Array.isArray(shopId) ||
      Array.isArray(sign)
    ) {
      throw new BadRequestException(
        'Missing required query parameters: partner_id, timestamp, access_token, shop_id, sign',
      );
    }

    if (partnerId !== this.shopeeSignService.partnerId) {
      throw new UnauthorizedException('Invalid partner_id');
    }

    const timestampNumber = Number(timestamp);
    if (Number.isNaN(timestampNumber)) {
      throw new BadRequestException('Invalid timestamp');
    }

    const now = Math.floor(Date.now() / 1000);
    if (Math.abs(now - timestampNumber) > MAX_TIMESTAMP_DRIFT_SECONDS) {
      throw new UnauthorizedException(
        'Timestamp expired or invalid (max drift 5 minutes)',
      );
    }

    const body = (request.body ?? {}) as Record<string, unknown>;
    const isValid = this.shopeeSignService.verifySign(
      path,
      body,
      String(accessToken),
      String(shopId),
      timestampNumber,
      String(sign),
    );

    if (!isValid) {
      throw new UnauthorizedException('Invalid signature');
    }

    request.shopeeAuth = {
      accessToken: String(accessToken),
      shopId: String(shopId),
      partnerId: String(partnerId),
      timestamp: timestampNumber,
    };

    return true;
  }
}
