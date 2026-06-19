'use client';

import { useState } from 'react';
import { loginShopeeMock, saveCredential } from '@/api/mock';
import { getErrorMessage, isConnectionError } from '@/lib/errors';
import type { Account } from '@/lib/types';

export const SHOPEE_REGIONS = ['SG', 'VN', 'TH', 'MY', 'ID', 'PH', 'TW'];

/**
 * State + logic cho modal kết nối Shopee.
 * Luồng khi bấm Log In:
 *  1) Đăng nhập Shopee (mock) -> nhận shop_id + access_token.
 *  2) Lưu uỷ quyền vào nestjs-app.
 *  3) Báo cho dashboard reload danh sách shop đã kết nối.
 */
export function useConnectShopee(account: Account, onConnected: () => void) {
  const [region, setRegion] = useState('SG');
  const [accountInput, setAccountInput] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedAccount = accountInput.trim();
    if (!trimmedAccount || !password) {
      setError('Vui lòng nhập tài khoản và mật khẩu Shopee');
      return;
    }

    setLoading(true);
    try {
      // 1) Đăng nhập Shopee (mock).
      const data = await loginShopeeMock({
        account: trimmedAccount,
        password,
        region,
      });

      // 2) Lưu uỷ quyền vào nestjs-app. Tách riêng lỗi kết nối tới máy chủ này.
      const r = data.response;
      try {
        await saveCredential({
          userId: account.id,
          shopId: r.shop_id,
          shopName: r.shop_name,
          accessToken: r.access_token,
          refreshToken: r.refresh_token,
          partnerId: r.partner_id,
        });
      } catch (err) {
        if (isConnectionError(err)) {
          throw new Error(
            'Không thể kết nối tới máy chủ ứng dụng để lưu kết nối. Vui lòng kiểm tra máy chủ và thử lại.',
          );
        }
        throw new Error(getErrorMessage(err, 'Lưu kết nối Shopee thất bại'));
      }

      setAccountInput('');
      setPassword('');
      onConnected();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kết nối Shopee');
    } finally {
      setLoading(false);
    }
  }

  return {
    region,
    setRegion,
    accountInput,
    setAccountInput,
    password,
    setPassword,
    loading,
    error,
    handleLogin,
  };
}
