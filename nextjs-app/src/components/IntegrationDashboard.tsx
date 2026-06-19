'use client';

import Link from 'next/link';
import ConnectShopeeModal from '@/components/ConnectShopeeModal';
import { useIntegrationDashboard } from '@/hooks/useIntegrationDashboard';
import type { Account, ShopeeCredentialView } from '@/lib/types';

interface Props {
  account: Account;
  initialCredentials: ShopeeCredentialView[];
}

export default function IntegrationDashboard({
  account,
  initialCredentials,
}: Props) {
  const {
    credentials,
    connectedCount,
    modalOpen,
    setModalOpen,
    logoutOpen,
    setLogoutOpen,
    reload,
    handleLogout,
  } = useIntegrationDashboard(initialCredentials);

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

      {/* Section title */}
      <div className="mb-4 flex items-center gap-2">
        <span className="text-xl">🛒</span>
        <h2 className="text-lg font-semibold text-slate-800">Shopee</h2>
        <span className="rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium text-orange-600">
          {connectedCount > 0
            ? `${connectedCount} shop đã kết nối`
            : 'Chưa kết nối'}
        </span>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="ml-auto flex items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-500 px-4 py-2 text-sm font-semibold text-white shadow transition hover:from-orange-600 hover:to-red-600"
        >
          <span className="text-base font-bold leading-none">+</span>
          {connectedCount > 0 ? 'Thêm kết nối Shopee' : 'Kết nối Shopee'}
        </button>
      </div>

      {/* Mỗi shop là một ô riêng */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {connectedCount === 0 && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-white/50 p-5 text-center transition hover:border-orange-300 hover:bg-orange-50/50 sm:col-span-2 lg:col-span-3"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-gradient-to-r from-orange-500 to-red-500 text-xl font-bold text-white shadow">
              +
            </span>
            <p className="text-sm font-semibold text-slate-700">
              Kết nối Shopee
            </p>
            <p className="text-xs text-slate-400">
              Hãy kết nối shop để bắt đầu
            </p>
          </button>
        )}
        {credentials.map((c) => (
          <div
            key={c.id}
            className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-100 text-xl">
                  🏪
                </span>
                <div>
                  <h3 className="font-semibold text-slate-800">
                    {c.shopName || `Shop ${c.shopId}`}
                  </h3>
                  <p className="text-xs text-slate-400">ID {c.shopId}</p>
                </div>
              </div>
              <span className="flex items-center gap-1 whitespace-nowrap text-xs font-medium text-green-600">
                <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                Hoạt động
              </span>
            </div>

            <dl className="mb-4 space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-400">Shop ID</dt>
                <dd className="font-medium text-slate-600">{c.shopId}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Partner ID</dt>
                <dd className="font-medium text-slate-600">{c.partnerId}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Kết nối</dt>
                <dd className="font-medium text-slate-600">
                  {new Date(c.connectedAt).toLocaleDateString('vi-VN')}
                </dd>
              </div>
            </dl>

            <Link
              href={`/chat?shopId=${encodeURIComponent(c.shopId)}`}
              prefetch={false}
              className="mt-auto flex items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 py-2 text-sm font-semibold text-blue-600 transition hover:bg-blue-100"
            >
              Vào trò chuyện
            </Link>
          </div>
        ))}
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
