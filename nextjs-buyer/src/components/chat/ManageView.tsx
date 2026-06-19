'use client';

import { useState } from 'react';
import type { BuyerShop } from '@/lib/types';

interface ManageViewProps {
  shopName: string;
  shopDescription: string;
  shopLogoUrl: string;
  creatingShop: boolean;
  shops: BuyerShop[];
  loadingShops: boolean;
  startingShopId: string | null;
  hasMyShop: boolean;
  showCreateModal: boolean;
  onShopNameChange: (value: string) => void;
  onShopDescriptionChange: (value: string) => void;
  onShopLogoUrlChange: (value: string) => void;
  onOpenCreateModal: () => void;
  onCloseCreateModal: () => void;
  onCreateShop: (e: React.FormEvent) => void;
  onStartConversation: (shop: BuyerShop) => void;
}

/** Trang "Thêm shop mới": tạo shop + danh sách shop để bắt đầu trò chuyện. */
export default function ManageView({
  shopName,
  shopDescription,
  shopLogoUrl,
  creatingShop,
  shops,
  loadingShops,
  startingShopId,
  hasMyShop,
  showCreateModal,
  onShopNameChange,
  onShopDescriptionChange,
  onShopLogoUrlChange,
  onOpenCreateModal,
  onCloseCreateModal,
  onCreateShop,
  onStartConversation,
}: ManageViewProps) {
  // Tab phụ trong trang quản lý: tất cả shop / chỉ shop của bạn.
  const [shopTab, setShopTab] = useState<'all' | 'mine'>('all');
  const myShops = shops.filter((shop) => shop.is_mine);
  const visibleShops = shopTab === 'mine' ? myShops : shops;

  return (
    <div className="thin-scroll min-h-0 flex-1 overflow-y-auto bg-[#f5f5f5] px-4 py-6">
      <div className="mx-auto max-w-4xl space-y-4">
        {/* Thanh hành động: nút mở modal tạo shop */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm">
          <div>
            <h2 className="text-base font-semibold text-slate-800">
              Quản lý shop
            </h2>
            <p className="text-xs text-slate-500">
              {hasMyShop
                ? 'Mỗi tài khoản chỉ được tạo 1 shop — bạn đã có shop của mình.'
                : 'Mỗi tài khoản chỉ được tạo duy nhất 1 shop.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenCreateModal}
            disabled={hasMyShop}
            title={
              hasMyShop ? 'Bạn đã tạo shop rồi, không thể tạo thêm.' : undefined
            }
            className="flex items-center gap-1.5 rounded-md bg-[#ee4d2d] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#d73211] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span className="text-base leading-none">＋</span> Tạo shop mới
          </button>
        </div>

        {/* Danh sách shop: 2 tab Tất cả shop / Shop của bạn */}
        <div className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              onClick={() => setShopTab('all')}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
                shopTab === 'all'
                  ? 'bg-white text-[#ee4d2d] shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Tất cả shop ({shops.length})
            </button>
            <button
              onClick={() => setShopTab('mine')}
              className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
                shopTab === 'mine'
                  ? 'bg-white text-[#ee4d2d] shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Shop của bạn ({myShops.length})
            </button>
          </div>

          {loadingShops ? (
            <p className="py-8 text-center text-sm text-slate-400">
              Đang tải danh sách shop...
            </p>
          ) : visibleShops.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              {shopTab === 'mine'
                ? 'Bạn chưa tạo shop nào. Hãy bấm "Tạo shop mới".'
                : 'Chưa có shop nào. Hãy bấm "Tạo shop mới".'}
            </p>
          ) : (
            <ul className="space-y-2">
              {visibleShops.map((shop) => (
                <li
                  key={shop.shop_id}
                  className="flex items-center gap-3 rounded-lg border border-slate-100 p-3"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#ee4d2d]/10 text-base">
                    {shop.shop_avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={shop.shop_avatar}
                        alt={shop.shop_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      '🏪'
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-sm font-medium text-slate-800">
                      {shop.shop_name}
                      {shop.is_mine && (
                        <span className="shrink-0 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-[#ee4d2d]">
                          Shop của bạn
                        </span>
                      )}
                    </p>
                    {shop.description && (
                      <p className="truncate text-xs text-slate-500">
                        {shop.description}
                      </p>
                    )}
                  </div>
                  {/* Ẩn nút nhắn tin với shop của chính mình. */}
                  {!shop.is_mine && (
                    <button
                      onClick={() => onStartConversation(shop)}
                      disabled={startingShopId === shop.shop_id}
                      className="shrink-0 rounded-full bg-[#ee4d2d] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-[#d73211] disabled:opacity-60"
                    >
                      {startingShopId === shop.shop_id
                        ? 'Đang mở...'
                        : 'Nhắn tin'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Modal tạo shop mới */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4"
          onClick={onCloseCreateModal}
        >
          <form
            onSubmit={onCreateShop}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-800">
                Tạo shop mới
              </h2>
              <button
                type="button"
                onClick={onCloseCreateModal}
                disabled={creatingShop}
                className="flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
                aria-label="Đóng"
              >
                ✕
              </button>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Tên shop *
              </label>
              <input
                value={shopName}
                onChange={(e) => onShopNameChange(e.target.value)}
                placeholder="VD: Cửa hàng thời trang ABC"
                autoFocus
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Mô tả
              </label>
              <textarea
                value={shopDescription}
                onChange={(e) => onShopDescriptionChange(e.target.value)}
                placeholder="Mô tả ngắn về shop"
                rows={3}
                className="w-full resize-none rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Logo URL
              </label>
              <input
                value={shopLogoUrl}
                onChange={(e) => onShopLogoUrlChange(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onCloseCreateModal}
                disabled={creatingShop}
                className="rounded-md px-4 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={creatingShop || !shopName.trim()}
                className="rounded-md bg-[#ee4d2d] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#d73211] disabled:opacity-60"
              >
                {creatingShop ? 'Đang tạo...' : 'Tạo shop'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
