'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import {
  getConversations,
  getMessages,
  sendMessage,
  syncConversations,
} from '@/api/mock';
import { getToken } from '@/lib/auth';
import { getErrorMessage } from '@/lib/errors';
import { createRealtimeSocket } from '@/lib/socket';
import type {
  Account,
  ChatMessage,
  Conversation,
  ConversationReadEvent,
  NewMessageEvent,
} from '@/lib/types';

interface Params {
  account: Account;
  shopId?: string | null;
  shopName?: string | null;
}

/**
 * Toàn bộ state + logic realtime của phòng chat người bán: tải hội thoại/tin
 * nhắn, kết nối Socket.IO, tự cuộn thông minh, gửi tin và đánh dấu đã đọc.
 */
export function useSellerChat({
  account,
  shopId = null,
  shopName = null,
}: Params) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loadingConvs, setLoadingConvs] = useState(true);
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const router = useRouter();

  // Quay về Dashboard: ưu tiên router.back() để khôi phục trang đã có trong
  // cache của router (tức thì, KHÔNG fetch lại RSC) -> tránh lỗi "Failed to
  // fetch RSC payload" và việc reload toàn trang gây render rất lâu. Nếu không
  // có lịch sử (mở thẳng /chat) thì điều hướng client-side về "/".
  const handleBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/');
    }
  }, [router]);

  const socketRef = useRef<Socket | null>(null);
  const selectedIdRef = useRef<string | null>(null);
  const shopIdRef = useRef<string | null>(null);
  const shopNameRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  // Đánh dấu cần ép cuộn xuống đáy (khi mở/đổi hội thoại). Các cập nhật khác chỉ
  // cuộn khi người dùng đang ở gần đáy.
  const forceScrollRef = useRef(true);
  // ID tin nhắn cuối cùng đã xử lý, để phân biệt "có tin mới" với "reload lại
  // đúng nội dung cũ" (realtime conversation_updated nạp lại liên tục).
  const lastMessageIdRef = useRef<string | null>(null);
  // Map: conversationId -> lastMessageId đã xử lý trong handler conversation_updated.
  // Dùng để CHẶN vòng lặp vô hạn: mỗi lần ta emit read_conversation, server lại
  // phát conversation_updated (cùng lastMessageId, chỉ đổi unread/đã đọc) -> nếu
  // không so sánh thì sẽ reload messages + emit read liên tục gây tràn socket.
  const handledLastMsgRef = useRef<Record<string, string>>({});

  selectedIdRef.current = selectedId;
  shopIdRef.current = shopId;
  shopNameRef.current = shopName;

  const selectedConv = useMemo(
    () => conversations.find((c) => c.conversationId === selectedId) ?? null,
    [conversations, selectedId],
  );

  // Xác định một tin nhắn có phải do người đang đăng nhập gửi hay không.
  // KHÔNG dựa vào `direction` (backend suy ra cứng nhắc theo from_id.startsWith
  // ('buyer') nên sai khi id người mua không bắt đầu bằng "buyer" -> mọi tin dồn
  // về cùng một bên). Thay vào đó so theo định danh người tham gia hội thoại:
  // fromId = phía người bán, toId = phía người mua.
  const isMine = useCallback(
    (m: ChatMessage): boolean => {
      if (!selectedConv) {
        return m.direction === 'out';
      }
      return account.accountType === 'seller'
        ? m.fromId === selectedConv.fromId
        : m.fromId === selectedConv.toId;
    },
    [account.accountType, selectedConv],
  );

  const loadConversations = useCallback(async () => {
    setLoadingConvs(true);
    try {
      // Đồng bộ từ Shopee mock rồi lấy danh sách (bỏ qua lỗi sync).
      await syncConversations();
      // Khi vào từ một shop cụ thể, chỉ lấy hội thoại của shop đó.
      const data = await getConversations(shopId);
      setConversations(data);
    } catch (err) {
      setError(getErrorMessage(err, 'Không tải được danh sách hội thoại'));
    } finally {
      setLoadingConvs(false);
    }
  }, [shopId]);

  const loadMessages = useCallback(async (conversationId: string) => {
    try {
      const data = await getMessages(conversationId);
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

    // Trạng thái "Đã xem": cập nhật mốc đọc của hội thoại tương ứng.
    socket.on('conversation_read', (evt: ConversationReadEvent) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.conversationId === evt.conversation_id
            ? {
                ...c,
                ...(evt.reader === 'buyer'
                  ? { buyerLastReadTimestamp: String(evt.last_read_timestamp) }
                  : {
                      sellerLastReadTimestamp: String(evt.last_read_timestamp),
                    }),
              }
            : c,
        ),
      );
    });

    socket.on('conversation_updated', (conv: Conversation) => {
      // Khi đang xem một shop cụ thể, bỏ qua cập nhật của shop khác để danh
      // sách không lẫn hội thoại của toàn bộ shop.
      if (shopIdRef.current && conv.shopId !== shopIdRef.current) {
        return;
      }
      // Giữ tên shop theo tên đã đặt lúc kết nối (như khi tải lần đầu), tránh
      // bị thay bằng tên Shopee mock trả về trong sự kiện realtime.
      const withName =
        shopNameRef.current && conv.shopId === shopIdRef.current
          ? { ...conv, shopName: shopNameRef.current }
          : conv;
      // Nếu hội thoại đang được mở thì coi như đã đọc -> không hiển thị báo đỏ
      // (chỉ tin của người khác ở hội thoại CHƯA mở mới được báo đỏ).
      const isOpen = conv.conversationId === selectedIdRef.current;
      const normalized = isOpen
        ? { ...withName, unreadCount: 0 }
        : withName;

      setConversations((prev) => {
        const others = prev.filter(
          (c) => c.conversationId !== conv.conversationId,
        );
        return [normalized, ...others];
      });

      // new_message phát theo external_id của participant (seller_shop/buyer_*),
      // có thể không khớp room user:<username> của tài khoản đang đăng nhập.
      // conversation_updated luôn tới được room shop:<shopId>, nên khi hội thoại
      // đang mở được cập nhật ta nạp lại tin nhắn để đảm bảo realtime ổn định.
      //
      // QUAN TRỌNG: chỉ xử lý khi conv MANG THEO tin nhắn MỚI (lastMessageId
      // khác lần xử lý trước). Sự kiện conversation_updated sinh ra từ chính
      // việc đánh dấu đã đọc (read_conversation) sẽ có cùng lastMessageId ->
      // bỏ qua để tránh vòng lặp emit read / gọi API messages liên tục.
      if (isOpen) {
        const handled = handledLastMsgRef.current[conv.conversationId];
        const hasNewMessage =
          Boolean(conv.lastMessageId) && conv.lastMessageId !== handled;
        if (hasNewMessage) {
          handledLastMsgRef.current[conv.conversationId] = conv.lastMessageId;
          // Có tin mới khi đang mở hội thoại -> báo server đã đọc để khỏi báo đỏ.
          socketRef.current?.emit('read_conversation', {
            conversationId: conv.conversationId,
          });
          getMessages(conv.conversationId)
            .then((data) => setMessages(data))
            .catch(() => undefined);
        }
      }
    });

    return () => {
      socket.off('new_message');
      socket.off('conversation_updated');
      socket.off('conversation_read');
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  // Khi đổi hội thoại, đánh dấu cần cuộn xuống đáy cho lần nạp tin nhắn kế tiếp.
  useEffect(() => {
    forceScrollRef.current = true;
    lastMessageIdRef.current = null;
  }, [selectedId]);

  // Tự cuộn xuống đáy một cách "thông minh":
  // - Khi mở/đổi hội thoại: luôn cuộn xuống đáy.
  // - Khi có TIN MỚI thật sự (id tin cuối thay đổi): chỉ cuộn nếu người dùng đang
  //   ở gần đáy.
  // - Khi chỉ là reload lại đúng nội dung cũ (conversation_updated nạp lại liên
  //   tục): KHÔNG cuộn, để người dùng kéo lên đọc tin cũ không bị giật xuống.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const lastId = messages.length
      ? messages[messages.length - 1].messageId
      : null;
    const hasNewMessage = lastId !== lastMessageIdRef.current;

    if (forceScrollRef.current) {
      if (messages.length > 0) {
        bottomRef.current?.scrollIntoView();
        forceScrollRef.current = false;
        lastMessageIdRef.current = lastId;
      }
      return;
    }

    // Reload không có tin mới -> giữ nguyên vị trí cuộn hiện tại.
    if (!hasNewMessage) return;
    lastMessageIdRef.current = lastId;

    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 120) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  function handleSelect(conv: Conversation) {
    setSelectedId(conv.conversationId);
    setMessages([]);
    // Ghi nhận mốc tin nhắn hiện tại để handler conversation_updated không
    // reload lại ngay sau khi ta emit read_conversation (cùng lastMessageId).
    handledLastMsgRef.current[conv.conversationId] = conv.lastMessageId;
    void loadMessages(conv.conversationId);
    // reset unread cục bộ
    setConversations((prev) =>
      prev.map((c) =>
        c.conversationId === conv.conversationId
          ? { ...c, unreadCount: 0 }
          : c,
      ),
    );
    // Báo cho server biết mình đã đọc hội thoại để xoá báo đỏ thật sự
    // (nếu không, conversation_updated sau này sẽ mang lại unreadCount cũ).
    socketRef.current?.emit('read_conversation', {
      conversationId: conv.conversationId,
    });
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || !selectedId) return;

    setSending(true);
    setInput('');
    try {
      const data = await sendMessage({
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

  return {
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
  };
}
