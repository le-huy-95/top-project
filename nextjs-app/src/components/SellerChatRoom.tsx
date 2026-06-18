'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { api, getErrorMessage } from '@/lib/api';
import { getToken } from '@/lib/auth';
import { createRealtimeSocket } from '@/lib/socket';
import {
  type Account,
  type ChatMessage,
  type Conversation,
  type NewMessageEvent,
  messageText,
} from '@/lib/types';

function formatTime(tsSeconds: string | number): string {
  const n = Number(tsSeconds);
  if (!n) return '';
  const d = new Date(n * 1000);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function buyerLabel(conv: Conversation): string {
  return conv.toId;
}

export default function SellerChatRoom({ account }: { account: Account }) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  selectedIdRef.current = selectedId;

  const selectedConv = useMemo(
    () => conversations.find((c) => c.conversationId === selectedId) ?? null,
    [conversations, selectedId],
  );

  const loadConversations = useCallback(async () => {
    setLoadingConvs(true);
    try {
      // Đồng bộ từ Shopee mock rồi lấy danh sách (bỏ qua lỗi sync).
      await api.post('/chat/sync').catch(() => undefined);
      const { data } = await api.get<Conversation[]>('/chat/conversations');
      setConversations(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Không tải được danh sách hội thoại'));
    } finally {
      setLoadingConvs(false);
    }
  }, []);

  const loadMessages = useCallback(async (conversationId: string) => {
    try {
      const { data } = await api.get<ChatMessage[]>(
        `/chat/conversations/${conversationId}/messages`,
      );
      setMessages(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Không tải được tin nhắn'));
    }
  }, []);

  // Tải danh sách hội thoại lần đầu.
  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  // Kết nối Socket.IO realtime một lần.
  useEffect(() => {
    const token = getToken();
    if (!token) return;

    const socket = createRealtimeSocket(token);
    socketRef.current = socket;

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    socket.on('new_message', (evt: NewMessageEvent) => {
      const incoming: ChatMessage = {
        id: evt.messageId,
        messageId: evt.messageId,
        conversationId: evt.conversationId,
        shopId: evt.shopId,
        fromId: evt.fromId,
        toId: evt.toId,
        messageType: evt.messageType,
        content: evt.content,
        direction: evt.direction,
        timestamp: String(evt.timestamp),
        createdAt: new Date().toISOString(),
      };

      if (evt.conversationId === selectedIdRef.current) {
        setMessages((prev) => {
          if (prev.some((m) => m.messageId === incoming.messageId)) {
            return prev;
          }
          return [...prev, incoming];
        });
      }
    });

    socket.on('conversation_updated', (conv: Conversation) => {
      setConversations((prev) => {
        const others = prev.filter(
          (c) => c.conversationId !== conv.conversationId,
        );
        return [conv, ...others];
      });

      // new_message phát theo external_id của participant (seller_shop/buyer_*),
      // có thể không khớp room user:<username> của tài khoản đang đăng nhập.
      // conversation_updated luôn tới được room shop:<shopId>, nên khi hội thoại
      // đang mở được cập nhật ta nạp lại tin nhắn để đảm bảo realtime ổn định.
      if (conv.conversationId === selectedIdRef.current) {
        api
          .get<ChatMessage[]>(
            `/chat/conversations/${conv.conversationId}/messages`,
          )
          .then(({ data }) => setMessages(data))
          .catch(() => undefined);
      }
    });

    return () => {
      socket.off('new_message');
      socket.off('conversation_updated');
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Cuộn xuống cuối khi có tin mới.
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  function handleSelect(conv: Conversation) {
    setSelectedId(conv.conversationId);
    setMessages([]);
    void loadMessages(conv.conversationId);
    // reset unread cục bộ
    setConversations((prev) =>
      prev.map((c) =>
        c.conversationId === conv.conversationId
          ? { ...c, unreadCount: 0 }
          : c,
      ),
    );
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || !selectedId) return;

    setSending(true);
    setInput('');
    try {
      const { data } = await api.post<{
        message_id: string;
        to_id: string;
        timestamp: number;
      }>('/chat/send', {
        conversationId: selectedId,
        messageType: 'text',
        content: { text },
      });

      // Hiển thị lạc quan; socket new_message sẽ khử trùng theo messageId.
      const optimistic: ChatMessage = {
        id: data.message_id,
        messageId: data.message_id,
        conversationId: selectedId,
        shopId: selectedConv?.shopId ?? account.shopId ?? '',
        fromId: selectedConv?.fromId ?? account.externalId,
        toId: data.to_id,
        messageType: 'text',
        content: { text },
        direction: 'out',
        timestamp: String(data.timestamp),
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) =>
        prev.some((m) => m.messageId === optimistic.messageId)
          ? prev
          : [...prev, optimistic],
      );
    } catch (err) {
      setError(getErrorMessage(err, 'Gửi tin nhắn thất bại'));
      setInput(text);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-1px)] w-full max-w-6xl flex-col px-4 py-4">
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
          >
            ←
          </Link>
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
          {connected ? 'Realtime' : 'Đang kết nối...'}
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
                      {buyerLabel(conv).slice(-2)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-slate-800">
                          {buyerLabel(conv)}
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
                  {buyerLabel(selectedConv).slice(-2)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">
                    {buyerLabel(selectedConv)}
                  </p>
                  <p className="text-xs text-slate-400">
                    Shop {selectedConv.shopId}
                  </p>
                </div>
              </div>

              <div className="thin-scroll flex-1 space-y-3 overflow-y-auto bg-slate-50 px-5 py-4">
                {messages.map((m) => {
                  const mine = m.direction === 'out';
                  return (
                    <div
                      key={m.messageId}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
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
