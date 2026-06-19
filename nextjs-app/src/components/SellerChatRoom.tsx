'use client';

import { useSellerChat } from '@/hooks/useSellerChat';
import { buyerLabel, formatTime, shopLabel } from '@/lib/format';
import { type Account, messageText } from '@/lib/types';

export default function SellerChatRoom({
  account,
  shopId = null,
  shopName = null,
}: {
  account: Account;
  shopId?: string | null;
  shopName?: string | null;
}) {
  const {
    conversations,
    selectedId,
    selectedConv,
    messages,
    input,
    setInput,
    loadingConvs,
    sending,
    connected,
    error,
    isMine,
    bottomRef,
    scrollRef,
    handleBack,
    handleSelect,
    handleSend,
  } = useSellerChat({ account, shopId, shopName });

  return (
    <div className="mx-auto flex h-[calc(100vh-1px)] w-full max-w-6xl flex-col px-4 py-4">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleBack}
            aria-label="Quay lại"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
          >
            ←
          </button>
          <div>
            <h1 className="text-lg font-bold text-slate-800">Trò chuyện Shopee</h1>
            <p className="text-xs text-slate-500">
              Người bán · {account.displayName}
            </p>
          </div>
        </div>
        <span
          className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            connected
              ? 'bg-green-50 text-green-600'
              : 'bg-slate-100 text-slate-400'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              connected ? 'bg-green-500' : 'bg-slate-300'
            }`}
          />
          {connected ? '' : 'Đang kết nối...'}
        </span>
      </div>

      {error && (
        <p className="mb-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Danh sách hội thoại */}
        <aside className="thin-scroll w-72 shrink-0 overflow-y-auto border-r border-slate-100">
          <div className="border-b border-slate-100 px-4 py-3 text-sm font-semibold text-slate-700">
            Hội thoại ({conversations.length})
          </div>
          {loadingConvs ? (
            <p className="p-4 text-sm text-slate-400">Đang tải...</p>
          ) : conversations.length === 0 ? (
            <p className="p-4 text-sm text-slate-400">Chưa có hội thoại nào.</p>
          ) : (
            <ul>
              {conversations.map((conv) => (
                <li key={conv.conversationId}>
                  <button
                    onClick={() => handleSelect(conv)}
                    className={`flex w-full items-start gap-3 border-b border-slate-50 px-4 py-3 text-left transition hover:bg-slate-50 ${
                      selectedId === conv.conversationId ? 'bg-blue-50' : ''
                    }`}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-semibold text-orange-600">
                      {shopLabel(conv).slice(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-slate-800">
                          {shopLabel(conv)}
                        </p>
                        <span className="shrink-0 text-[11px] text-slate-400">
                          {formatTime(conv.lastMessageTimestamp)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-xs text-slate-500">
                          {conv.lastMessageContent || 'Chưa có tin nhắn'}
                        </p>
                        {conv.unreadCount > 0 && (
                          <span className="shrink-0 rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {conv.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Khung tin nhắn */}
        <section className="flex min-w-0 flex-1 flex-col">
          {!selectedConv ? (
            <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
              Chọn một hội thoại để bắt đầu trò chuyện
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-100 text-sm font-semibold text-orange-600">
                  {shopLabel(selectedConv).slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {shopLabel(selectedConv)}
                  </p>
                  <p className="text-xs text-slate-400">
                    Người mua: {buyerLabel(selectedConv)}
                  </p>
                </div>
              </div>

              <div
                ref={scrollRef}
                className="thin-scroll flex-1 space-y-3 overflow-y-auto bg-slate-50 px-5 py-4"
              >
                {messages.map((m) => {
                  const mine = isMine(m);
                  // Nhãn trạng thái theo từng tin nhắn:
                  // - Tin do mình gửi -> "Đã gửi".
                  // - Tin của người khác -> "Đã nhận".
                  return (
                    <div
                      key={m.messageId}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                          mine
                            ? 'rounded-br-sm bg-blue-600 text-white'
                            : 'rounded-bl-sm bg-white text-slate-800'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {messageText(m.messageType, m.content)}
                        </p>
                        <p
                          className={`mt-1 text-right text-[10px] ${
                            mine ? 'text-blue-100' : 'text-slate-400'
                          }`}
                        >
                          {formatTime(m.timestamp)}
                        </p>
                      </div>
                      {mine ? (
                        <span className="mt-0.5 pr-1 text-[10px] text-slate-400">
                          ✓ Đã gửi
                        </span>
                      ) : (
                        <span className="mt-0.5 pl-1 text-[10px] text-slate-400">
                          ✓ Đã nhận
                        </span>
                      )}
                    </div>
                  );
                })}
                <div ref={bottomRef} />
              </div>

              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-slate-100 px-4 py-3"
              >
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Nhập tin nhắn cho người mua..."
                  className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
                >
                  Gửi
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
