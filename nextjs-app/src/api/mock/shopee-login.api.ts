'use client';

import axios from 'axios';
import { MOCK_BASE_URL, SHOPEE_PARTNER_ID } from '@/lib/config';
import { getErrorMessage, isConnectionError } from '@/lib/errors';

export interface MockLoginResponse {
  error: string;
  message: string;
  response: {
    shop_id: string;
    shop_name?: string;
    access_token: string;
    refresh_token: string;
    expire_in: number;
    partner_id: string;
  };
}

/** Mã lỗi cụ thể đồng bộ với middleware bên nestjs-mockdata. */
export const LOGIN_ERROR_CODES = {
  MISSING_CREDENTIALS: 'error_missing_credentials',
  ACCOUNT_NOT_FOUND: 'error_account_not_found',
  WRONG_PASSWORD: 'error_wrong_password',
  SHOP_NOT_FOUND: 'error_shop_not_found',
} as const;

/** Chuyển mã lỗi đăng nhập thành thông báo rõ ràng cho người dùng. */
export function mapLoginError(data: MockLoginResponse): string {
  switch (data.error) {
    case LOGIN_ERROR_CODES.ACCOUNT_NOT_FOUND:
      return data.message || 'Bạn không có tài khoản này trên Shopee.';
    case LOGIN_ERROR_CODES.WRONG_PASSWORD:
      return data.message || 'Mật khẩu Shopee không đúng.';
    case LOGIN_ERROR_CODES.MISSING_CREDENTIALS:
      return data.message || 'Vui lòng nhập tài khoản và mật khẩu Shopee.';
    case LOGIN_ERROR_CODES.SHOP_NOT_FOUND:
      return (
        data.message ||
        'Tài khoản chưa có shop. Vui lòng tạo shop trước khi liên kết.'
      );
    default:
      return data.message || 'Đăng nhập Shopee thất bại.';
  }
}

export interface ShopeeMockLoginInput {
  account: string;
  password: string;
  region: string;
}

/**
 * Đăng nhập Shopee (mock) qua nestjs-mockdata. Tách riêng lỗi kết nối máy chủ
 * và lỗi xác thực để hook hiển thị thông báo phù hợp.
 */
export async function loginShopeeMock(
  input: ShopeeMockLoginInput,
): Promise<MockLoginResponse> {
  let data: MockLoginResponse;
  try {
    const res = await axios.post<MockLoginResponse>(
      `${MOCK_BASE_URL}/api/v2/auth/login`,
      {
        account: input.account,
        password: input.password,
        partner_id: SHOPEE_PARTNER_ID,
        region: input.region,
      },
      { headers: { 'Content-Type': 'application/json' } },
    );
    data = res.data;
  } catch (err) {
    if (isConnectionError(err)) {
      throw new Error(
        `Không thể kết nối tới máy chủ Shopee (${MOCK_BASE_URL}). Vui lòng kiểm tra máy chủ và thử lại.`,
      );
    }
    throw new Error(getErrorMessage(err, 'Đăng nhập Shopee thất bại'));
  }

  if (data.error) {
    throw new Error(mapLoginError(data));
  }
  return data;
}
