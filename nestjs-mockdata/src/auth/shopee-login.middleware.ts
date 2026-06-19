import { Injectable, NestMiddleware } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { Repository } from 'typeorm';
import { AccountsService } from '../accounts/accounts.service';
import { Shop } from '../conversations/entities/shop.entity';

interface ShopeeLoginBody {
  account?: unknown;
  password?: unknown;
}

/**
 * Mã lỗi cụ thể trả về cho từng trường hợp đăng nhập không hợp lệ.
 * Frontend dựa vào mã này để hiển thị thông báo phù hợp.
 */
export const SHOPEE_LOGIN_ERRORS = {
  // Thiếu account hoặc password.
  MISSING_CREDENTIALS: 'error_missing_credentials',
  // Tài khoản không tồn tại -> "Bạn không có tài khoản".
  ACCOUNT_NOT_FOUND: 'error_account_not_found',
  // Sai mật khẩu.
  WRONG_PASSWORD: 'error_wrong_password',
  // Tài khoản hợp lệ nhưng CHƯA tạo shop -> không thể liên kết Shopee.
  SHOP_NOT_FOUND: 'error_shop_not_found',
} as const;

/**
 * Middleware chạy TRƯỚC controller POST /api/v2/auth/login.
 *
 * Trước đây endpoint nhận bất kỳ account/password nào và tự tạo một shop ảo,
 * nên khi người dùng nhập một tài khoản KHÔNG tồn tại thì API vẫn trả về
 * thành công và giao diện kết nối một shop "ma" (không có dữ liệu) -> lỗi.
 *
 * Middleware này chặn sớm các trường hợp không hợp lệ:
 *  - Thiếu account/password.
 *  - Tài khoản không tồn tại trong dữ liệu mock (theo email hoặc external_id).
 *  - Mật khẩu không khớp với tài khoản.
 *  - Tài khoản hợp lệ nhưng CHƯA có shop nào -> phải tạo shop trước khi liên kết.
 *
 * Khi không hợp lệ, trả về body lỗi theo đúng style Shopee mock
 * ({ error, message, ... }) để frontend hiển thị thông báo và KHÔNG lưu shop.
 */
@Injectable()
export class ShopeeLoginValidationMiddleware implements NestMiddleware {
  constructor(
    private readonly accountsService: AccountsService,
    @InjectRepository(Shop)
    private readonly shopRepository: Repository<Shop>,
  ) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    const body = (req.body ?? {}) as ShopeeLoginBody;
    const account = typeof body.account === 'string' ? body.account.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!account || !password) {
      this.reject(
        res,
        SHOPEE_LOGIN_ERRORS.MISSING_CREDENTIALS,
        'Vui lòng nhập tài khoản và mật khẩu Shopee',
      );
      return;
    }

    // Tài khoản phải tồn tại trong mock data (khớp email hoặc external_id).
    const existing =
      (await this.accountsService.findByEmail(account)) ??
      (await this.accountsService.findByExternalId(account));

    if (!existing) {
      this.reject(
        res,
        SHOPEE_LOGIN_ERRORS.ACCOUNT_NOT_FOUND,
        `Bạn không có tài khoản "${account}" trên Shopee. Vui lòng đăng ký trước khi kết nối.`,
      );
      return;
    }

    // Mật khẩu phải khớp với tài khoản đã đăng ký.
    const passwordOk = await bcrypt.compare(password, existing.passwordHash);
    if (!passwordOk) {
      this.reject(
        res,
        SHOPEE_LOGIN_ERRORS.WRONG_PASSWORD,
        'Mật khẩu Shopee không đúng',
      );
      return;
    }

    // Tài khoản phải sở hữu ít nhất một shop trước khi liên kết Shopee.
    // Shop được gắn với tài khoản qua creator_id (có thể là chuỗi đăng nhập,
    // email hoặc external_id của tài khoản).
    const hasShop = await this.accountHasShop(account, existing.email, existing.externalId);
    if (!hasShop) {
      this.reject(
        res,
        SHOPEE_LOGIN_ERRORS.SHOP_NOT_FOUND,
        'Tài khoản chưa có shop. Vui lòng tạo shop trước khi liên kết.',
      );
      return;
    }

    next();
  }

  /**
   * Kiểm tra tài khoản đã có shop hay chưa. Thử khớp creator_id theo nhiều định
   * danh có thể có của tài khoản để tránh bỏ sót do khác cách lưu (chuỗi đăng
   * nhập gốc, email, external_id).
   */
  private async accountHasShop(
    account: string,
    email: string,
    externalId: string,
  ): Promise<boolean> {
    const candidates = Array.from(
      new Set([account, email, externalId].filter((value) => !!value)),
    );
    if (candidates.length === 0) {
      return false;
    }

    const shop = await this.shopRepository.findOne({
      where: candidates.map((creatorId) => ({ creatorId })),
    });
    return !!shop;
  }

  /** Trả lỗi theo đúng cấu trúc response của Shopee mock (HTTP 200 + error). */
  private reject(res: Response, error: string, message: string): void {
    res.status(200).json({
      error,
      message,
      request_id: randomUUID(),
      response: {},
    });
  }
}
