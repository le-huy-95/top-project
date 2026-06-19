'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { SHOPEE_REGIONS, useConnectShopee } from '@/hooks/useConnectShopee';
import type { Account } from '@/lib/types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account: Account;
  onConnected: () => void;
}

/**
 * Modal "Login to Authorize Shopee Openplatform APP" - dựng lại UI Shopee ngay
 * trong app người bán. State + logic kết nối nằm trong hook useConnectShopee.
 */
export default function ConnectShopeeModal({
  open,
  onOpenChange,
  account,
  onConnected,
}: Props) {
  const {
    region,
    setRegion,
    accountInput,
    setAccountInput,
    password,
    setPassword,
    loading,
    error,
    handleLogin,
  } = useConnectShopee(account, onConnected);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-8 shadow-2xl">
          <div className="mb-6 text-center">
            <div className="mb-3 flex items-center justify-center gap-2">
              <span className="text-2xl">🛍️</span>
              <span className="text-xl font-bold text-[#ee4d2d]">Shopee</span>
            </div>
            <Dialog.Title className="text-xl font-semibold text-slate-800">
              Login to Authorize Shopee Openplatform APP
            </Dialog.Title>
            <Dialog.Description className="sr-only">
              Đăng nhập tài khoản Shopee để uỷ quyền cho ứng dụng.
            </Dialog.Description>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div className="flex gap-2">
              <select
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-20 rounded-md border border-slate-300 px-2 py-2.5 text-sm text-slate-700 outline-none focus:border-[#ee4d2d]"
              >
                {SHOPEE_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <input
                value={accountInput}
                onChange={(e) => setAccountInput(e.target.value)}
                placeholder="Email / Phone / Username"
                required
                className="flex-1 rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>

            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
              className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
            />

            <div className="text-left">
              <span className="cursor-pointer text-sm text-[#0055aa]">
                Forgot Password ?
              </span>
            </div>

            {error && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[#ee4d2d] py-2.5 text-sm font-semibold text-white transition hover:bg-[#d73211] disabled:opacity-60"
            >
              {loading ? 'Đang đăng nhập...' : 'Log In'}
            </button>

            <div className="flex items-center gap-3 py-1">
              <span className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-400">OR</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              className="w-full rounded-md border border-[#ee4d2d] py-2.5 text-sm font-semibold text-[#ee4d2d] transition hover:bg-orange-50"
            >
              Switch to Sub Account
            </button>
          </form>

          <p className="mt-4 text-center text-[11px] text-slate-400">
            Nhập đúng tài khoản (email) và mật khẩu Shopee đã đăng ký để uỷ quyền shop.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
