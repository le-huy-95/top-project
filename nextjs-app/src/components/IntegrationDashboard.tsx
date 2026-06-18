'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import ConnectShopeeModal from '@/components/ConnectShopeeModal';
import { api } from '@/lib/api';
import { clearSession } from '@/lib/auth';
import type { Account, ShopeeCredentialView } from '@/lib/types';

interface Props {
  account: Account;
  initialCredentials: ShopeeCredentialView[];
}

export default function IntegrationDashboard({
  account,
  initialCredentials,
}: Props) {
  const [credentials, setCredentials] =
    useState<ShopeeCredentialView[]>(initialCredentials);
  const [modalOpen, setModalOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const reload = useCallback(async () => {
    try {
      const { data } = await api.get<ShopeeCredentialView[]>(
        '/shopee/credentials',
      );
      setCredentials(data);
    } catch {
      // giữ nguyên danh sách cũ nếu lỗi mạng
    }
  }, []);

  // Đồng bộ lại sau khi mount (phòng khi SSR không có token vì cookie set ở client).
  useEffect(() => {
    if (initialCredentials.length === 0) {
      void reload();
    }
  }, [initialCredentials.length, reload]);

  function handleLogout() {
    clearSession();
    // Hard navigation để xoá hẳn state phía server và đảm bảo về màn đăng nhập.
    window.location.assign('/login');
  }

  const connectedCount = credentials.length;

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8">
      {/* Header */}
      <div className="mb-8 flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="3" width="7" height="7" rx="2" fill="currentColor" />
              <rect x="14" y="3" width="7" height="7" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="3" y="14" width="7" height="7" rx="2" fill="currentColor" opacity="0.7" />
              <rect x="14" y="14" width="7" height="7" rx="2" fill="currentColor" />
            </svg>
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-800">
              Tích hợp nền tảng
            </h1>
            <p className="text-sm text-slate-500">
              Kết nối và quản lý các kênh nhắn tin Shopee của bạn từ một nơi duy
              nhất
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/chat"
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-blue-700"
          >
            Vào trò chuyện
          </Link>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-600">
              {account.displayName.charAt(0).toUpperCase()}
            </div>
            <span className="text-sm font-medium text-slate-700">
              {account.displayName}
            </span>
            <button
              onClick={() => setLogoutOpen(true)}
              title="Đăng xuất"
              className="ml-1 text-slate-400 hover:text-red-500"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Nền tảng đã kết nối"
          value={connectedCount > 0 ? 1 : 0}
          tone="blue"
        />
        <StatCard label="Tổng tài khoản" value={connectedCount} tone="slate" />
        <StatCard label="Đang hoạt động" value={connectedCount} tone="green" />
      </div>

      {/* Shopee integration card */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50">
              <span className="text-xl">🛒</span>
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Shopee</h3>
              <p className="text-xs text-slate-500">
                {connectedCount > 0
                  ? `Đã kết nối ${connectedCount} tài khoản`
                  : 'Chưa kết nối'}
              </p>
            </div>
          </div>

          {connectedCount === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-slate-200 py-8 text-center">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                ⚡
              </div>
              <p className="text-sm font-medium text-slate-600">
                Chưa có tài khoản nào
              </p>
              <p className="text-xs text-slate-400">
                Hãy kết nối tài khoản để bắt đầu
              </p>
            </div>
          ) : (
            <ul className="mb-3 space-y-2">
              {credentials.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-100 text-sm">
                      🏪
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-700">
                        Shop {c.shopId}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Partner {c.partnerId}
                      </p>
                    </div>
                  </div>
                  <span className="flex items-center gap-1 text-xs font-medium text-green-600">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                    Hoạt động
                  </span>
                </li>
              ))}
            </ul>
          )}

          <button
            onClick={() => setModalOpen(true)}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 py-2.5 text-sm font-semibold text-white shadow transition hover:opacity-90"
          >
            <span className="text-base leading-none">+</span>
            {connectedCount > 0 ? 'Thêm kết nối Shopee' : 'Kết nối Shopee'}
          </button>
        </div>

        {/* Placeholder hint cột phải để bố cục giống ảnh */}
        <div className="hidden rounded-2xl border border-dashed border-slate-200 bg-white/50 p-5 lg:flex lg:items-center lg:justify-center">
          <p className="text-center text-sm text-slate-400">
            Chỉ tích hợp Shopee trong phiên bản này.
          </p>
        </div>
        <div className="hidden rounded-2xl border border-dashed border-slate-200 bg-white/50 p-5 lg:flex lg:items-center lg:justify-center">
          <p className="text-center text-sm text-slate-400">
            Nhấn “Thêm kết nối Shopee” để nối nhiều shop.
          </p>
        </div>
      </div>

      <ConnectShopeeModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        account={account}
        onConnected={() => {
          setModalOpen(false);
          void reload();
        }}
      />

      <LogoutConfirmModal
        open={logoutOpen}
        onCancel={() => setLogoutOpen(false)}
        onConfirm={handleLogout}
      />
    </div>
  );
}

function LogoutConfirmModal({
  open,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-500">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-800">
              Đăng xuất
            </h3>
            <p className="text-sm text-slate-500">
              Bạn có chắc chắn muốn đăng xuất khỏi tài khoản này?
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
          >
            Huỷ
          </button>
          <button
            onClick={onConfirm}
            className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-red-600"
          >
            Đăng xuất
          </button>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'blue' | 'slate' | 'green';
}) {
  const toneMap = {
    blue: 'text-blue-600',
    slate: 'text-slate-700',
    green: 'text-green-600',
  } as const;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-2 text-3xl font-bold ${toneMap[tone]}`}>{value}</p>
    </div>
  );
}
