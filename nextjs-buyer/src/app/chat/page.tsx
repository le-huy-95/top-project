'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import {
  fetchConversations,
  fetchMessages,
  getErrorMessage,
  sendBuyerMessage,
} from '@/lib/api';
import { clearBuyer, getBuyer } from '@/lib/session';
import { createBuyerSocket } from '@/lib/socket';
import {
  type BuyerConversation,
  type BuyerMessage,
  type BuyerProfile,
  type RealtimeMessage,
  messageText,
} from '@/lib/types';

function formatTime(ts: number): string {
  if (!ts) return '';
  return new Date(ts * 1000).toLocaleTimeString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function BuyerChatPage() {
  const router = useRouter();
  const [buyer, setBuyer] = useState<BuyerProfile | null>(null);
  const [conversations, setConversations] = useState<BuyerConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<BuyerMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  selectedIdRef.current = selectedId;

  // Lấy phiên người mua.
  useEffect(() => {
    const b = getBuyer();
    if (!b) {
      router.replace('/login');
      return;
    }
    setBuyer(b);
  }, [router]);

  const loadMessages = useCallback(
    async (buyerId: string, conversationId: string) => {
      try {
        const list = await fetchMessages(buyerId, conversationId);
        setMessages(list);
      } catch (err) {
        setError(getErrorMessage(err, 'Không tải được tin nhắn'));
      }
    },
    [],
  );

  // Tải danh sách hội thoại + auto chọn cái đầu.
  useEffect(() => {
    if (!buyer) return;
    let active = true;
    (async () => {
      try {
        const list = await fetchConversations(buyer.buyer_id);
        if (!active) return;
        setConversations(list);
        if (list.length > 0) {
          setSelectedId(list[0].conversation_id);
          void loadMessages(buyer.buyer_id, list[0].conversation_id);
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Không tải được hội thoại'));
      }
    })();
    return () => {
      active = false;
    };
  }, [buyer, loadMessages]);

  // Socket realtime.
  useEffect(() => {
    if (!buyer) return;
    const socket = createBuyerSocket(buyer.buyer_id);
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('new_message', (evt: RealtimeMessage) => {
      const incoming: BuyerMessage = {
        message_id: evt.message_id,
        conversation_id: evt.conversation_id,
        from_id: evt.from_id,
        to_id: evt.to_id,
        message_type: evt.message_type,
        content: evt.content,
        timestamp: evt.timestamp,
        direction: evt.from_id === buyer.buyer_id ? 'out' : 'in',
      };

      if (evt.conversation_id === selectedIdRef.current) {
        setMessages((prev) =>
          prev.some((m) => m.message_id === incoming.message_id)
            ? prev
            : [...prev, incoming],
        );
      }

      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === evt.conversation_id
            ? {
                ...c,
                last_message_id: evt.message_id,
                last_message_content: messageText(
                  evt.message_type,
                  evt.content,
                ),
                last_message_timestamp: evt.timestamp,
              }
            : c,
        ),
      );
    });

    return () => {
      socket.off('new_message');
      socket.disconnect();
      socketRef.current = null;
    };
  }, [buyer]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSelect(conv: BuyerConversation) {
    if (!buyer) return;
    setSelectedId(conv.conversation_id);
    setMessages([]);
    void loadMessages(buyer.buyer_id, conv.conversation_id);
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || !selectedId || !buyer) return;
    setSending(true);
    setInput('');
    try {
      const msg = await sendBuyerMessage(buyer.buyer_id, selectedId, text);
      setMessages((prev) =>
        prev.some((m) => m.message_id === msg.message_id)
          ? prev
          : [...prev, msg],
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Gửi tin nhắn thất bại'));
      setInput(text);
    } finally {
      setSending(false);
    }
  }

  function handleLogout() {
    clearBuyer();
    router.replace('/login');
  }

  const selectedConv = conversations.find(
    (c) => c.conversation_id === selectedId,
  );

  if (!buyer) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
        Đang tải...
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-screen w-full max-w-5xl flex-col">
      {/* Header Shopee */}
      <header className="flex items-center justify-between bg-[#ee4d2d] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <span className="text-xl">🛍️</span>
          <div>
            <p className="text-sm font-bold leading-tight">Shopee Chat</p>
            <p className="text-[11px] opacity-90">
              {buyer.name} · {buyer.buyer_id}
            </p>
          </div>
        </div>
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
            {connected ? 'Realtime' : 'Kết nối...'}
          </span>
          <button
            onClick={handleLogout}
            className="rounded-md bg-white/15 px-3 py-1 text-xs font-medium hover:bg-white/25"
          >
            Đăng xuất
          </button>
        </div>
      </header>

      {error && (
        <p className="bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>
      )}

      <div className="flex min-h-0 flex-1 bg-white">
        {/* Danh sách shop/hội thoại */}
        <aside className="thin-scroll w-64 shrink-0 overflow-y-auto border-r border-slate-100">
          {conversations.length === 0 ? (
            <p className="p-4 text-sm text-slate-400">Chưa có cuộc trò chuyện.</p>
          ) : (
            <ul>
              {conversations.map((conv) => (
                <li key={conv.conversation_id}>
                  <button
                    onClick={() => handleSelect(conv)}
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

              <div className="thin-scroll flex-1 space-y-3 overflow-y-auto bg-[#f5f5f5] px-5 py-4">
                {messages.map((m) => {
                  const mine = m.direction === 'out';
                  return (
                    <div
                      key={m.message_id}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[70%] rounded-2xl px-4 py-2 text-sm shadow-sm ${
                          mine
                            ? 'rounded-br-sm bg-[#ee4d2d] text-white'
                            : 'rounded-bl-sm bg-white text-slate-800'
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
    </div>
  );
}
