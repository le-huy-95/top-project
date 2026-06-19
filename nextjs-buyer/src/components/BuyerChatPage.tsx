'use client';

import ChatView from '@/components/chat/ChatView';
import ManageView from '@/components/chat/ManageView';
import { useBuyerChat } from '@/hooks/useBuyerChat';

/**
 * Nội dung trang chat người mua. State + logic nằm trong useBuyerChat; phần hiển
 * thị chia thành ChatView ("Nhắn tin với shop") và ManageView ("Thêm shop mới").
 */
export default function BuyerChatPage() {
  const {
    buyer,
    view,
    conversations,
    selectedId,
    selectedConv,
    messages,
    input,
    setInput,
    sending,
    connected,
    error,
    toast,
    bottomRef,
    shopName,
    setShopName,
    shopDescription,
    setShopDescription,
    shopLogoUrl,
    setShopLogoUrl,
    creatingShop,
    showCreateModal,
    shops,
    loadingShops,
    startingShopId,
    hasMyShop,
    goChat,
    goManage,
    handleSelect,
    handleSend,
    handleLogout,
    openCreateModal,
    closeCreateModal,
    handleCreateShop,
    handleStartConversation,
  } = useBuyerChat();

  if (!buyer) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        Đang tải...
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full flex-col">
      {/* Header Shopee: nền cam chiếm toàn bộ chiều ngang trang, nội dung canh giữa */}
      <header className="w-full bg-[#ee4d2d] text-white">
        <div className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="text-xl">🛍️</span>
          <div>
            <p className="text-sm font-bold leading-tight">Shopee Chat</p>
            <p className="text-[11px] opacity-90">
              {buyer.name} · {buyer.buyer_id}
            </p>
          </div>
        </div>

        {/* 2 nút trên cùng 1 dòng: Thêm shop mới + Nhắn tin với shop */}
        <nav className="flex items-center gap-2">
          <button
            onClick={goManage}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              view === 'manage'
                ? 'bg-white text-[#ee4d2d]'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <span className="text-sm">＋</span> Thêm shop mới
          </button>
          <button
            onClick={goChat}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              view === 'chat'
                ? 'bg-white text-[#ee4d2d]'
                : 'bg-white/15 text-white hover:bg-white/25'
            }`}
          >
            <span className="text-sm">💬</span> Nhắn tin với shop
          </button>
        </nav>

        <div className="flex items-center gap-3">
          <span
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${
              connected ? 'bg-white/20' : 'bg-black/20'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connected ? 'bg-green-300' : 'bg-slate-300'
              }`}
            />
            {connected ? '' : 'Kết nối...'}
          </span>
          <button
            onClick={handleLogout}
            className="rounded-md bg-white/15 px-3 py-1 text-xs font-medium hover:bg-white/25"
          >
            Đăng xuất
          </button>
        </div>
        </div>
      </header>

      {/* Phần thân canh giữa, giới hạn bề ngang để dễ đọc */}
      <div className="mx-auto flex w-full min-h-0 max-w-5xl flex-1 flex-col">
      {error && (
        <p className="bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>
      )}

      {view === 'chat' ? (
        <ChatView
          conversations={conversations}
          selectedId={selectedId}
          selectedConv={selectedConv}
          messages={messages}
          input={input}
          sending={sending}
          bottomRef={bottomRef}
          onSelect={handleSelect}
          onInputChange={setInput}
          onSend={handleSend}
        />
      ) : (
        <ManageView
          shopName={shopName}
          shopDescription={shopDescription}
          shopLogoUrl={shopLogoUrl}
          creatingShop={creatingShop}
          shops={shops}
          loadingShops={loadingShops}
          startingShopId={startingShopId}
          hasMyShop={hasMyShop}
          showCreateModal={showCreateModal}
          onShopNameChange={setShopName}
          onShopDescriptionChange={setShopDescription}
          onShopLogoUrlChange={setShopLogoUrl}
          onOpenCreateModal={openCreateModal}
          onCloseCreateModal={closeCreateModal}
          onCreateShop={handleCreateShop}
          onStartConversation={handleStartConversation}
        />
      )}
      </div>

      {/* Toast thông báo */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex justify-center px-4">
          <div className="pointer-events-auto flex items-center gap-2 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
            {toast}
          </div>
        </div>
      )}
    </div>
  );
}
