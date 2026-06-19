'use client';

import { formatTime } from '@/lib/format';
import {
  type BuyerConversation,
  type BuyerMessage,
  messageText,
} from '@/lib/types';

interface ChatViewProps {
  conversations: BuyerConversation[];
  selectedId: string | null;
  selectedConv: BuyerConversation | undefined;
  messages: BuyerMessage[];
  input: string;
  sending: boolean;
  bottomRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (conv: BuyerConversation) => void;
  onInputChange: (value: string) => void;
  onSend: (e: React.FormEvent) => void;
}

/** Trang "Nhắn tin với shop": danh sách hội thoại + khung chat. */
export default function ChatView({
  conversations,
  selectedId,
  selectedConv,
  messages,
  input,
  sending,
  bottomRef,
  onSelect,
  onInputChange,
  onSend,
}: ChatViewProps) {
  return (
    <div className="flex min-h-0 flex-1 bg-white">
      {/* Danh sách hội thoại */}
      <aside className="thin-scroll w-64 shrink-0 overflow-y-auto border-r border-slate-100">
        {conversations.length === 0 ? (
          <div className="flex h-full items-center justify-center p-4 text-center text-sm text-slate-400">
            <p>Chưa có cuộc trò chuyện.</p>
          </div>
        ) : (
          <ul>
            {conversations.map((conv) => (
              <li key={conv.conversation_id}>
                <button
                  onClick={() => onSelect(conv)}
                  className={`flex w-full items-start gap-3 border-b border-slate-50 px-4 py-3 text-left transition hover:bg-orange-50 ${
                    selectedId === conv.conversation_id ? 'bg-orange-50' : ''
                  }`}
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ee4d2d]/10 text-base">
                    🏪
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {conv.shop_name}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {conv.last_message_content || 'Bắt đầu trò chuyện'}
                    </p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      {/* Khung chat */}
      <section className="flex min-w-0 flex-1 flex-col">
        {!selectedConv ? (
          <div className="flex flex-1 items-center justify-center text-sm text-slate-400">
            Chọn một shop để trò chuyện
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ee4d2d]/10 text-base">
                🏪
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  {selectedConv.shop_name}
                </p>
                <p className="text-xs text-slate-400">Người bán</p>
              </div>
            </div>

            <div className="thin-scroll flex-1 space-y-3 overflow-y-auto bg-white px-5 py-4">
              {messages.map((m) => {
                const mine = m.direction === 'out';
                return (
                  <div
                    key={m.message_id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                        mine
                          ? 'rounded-br-sm bg-[#ee4d2d] text-white'
                          : 'rounded-bl-sm bg-slate-100 text-slate-800'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">
                        {messageText(m.message_type, m.content)}
                      </p>
                      <p
                        className={`mt-1 text-right text-[10px] ${
                          mine ? 'text-orange-100' : 'text-slate-400'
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
              onSubmit={onSend}
              className="flex items-center gap-2 border-t border-slate-100 px-4 py-3"
            >
              <input
                value={input}
                onChange={(e) => onInputChange(e.target.value)}
                placeholder="Nhập tin nhắn gửi người bán..."
                className="flex-1 rounded-full border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-[#ee4d2d]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="rounded-full bg-[#ee4d2d] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#d73211] disabled:opacity-50"
              >
                Gửi
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}
