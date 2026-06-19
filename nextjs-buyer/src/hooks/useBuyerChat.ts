'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import {
  createShop,
  fetchAllShops,
  fetchConversations,
  fetchMessages,
  markConversationRead,
  sendBuyerMessage,
  startConversation,
} from '@/api/mock';
import { getErrorMessage } from '@/lib/errors';
import { clearBuyer, getBuyer } from '@/lib/session';
import { createBuyerSocket } from '@/lib/socket';
import {
  type BuyerConversation,
  type BuyerMessage,
  type BuyerProfile,
  type BuyerShop,
  type RealtimeMessage,
  type RealtimeRead,
  messageText,
} from '@/lib/types';

export type View = 'chat' | 'manage';

/**
 * Toàn bộ state + logic của trang chat người mua: phiên đăng nhập, hội thoại,
 * tin nhắn realtime (Socket.IO), quản lý shop và toast thông báo.
 */
export function useBuyerChat() {
  const router = useRouter();
  const [buyer, setBuyer] = useState<BuyerProfile | null>(null);

  // Điều hướng giữa 2 trang chi tiết: "Nhắn tin với shop" (chat) và
  // "Thêm shop mới" (manage).
  const [view, setView] = useState<View>('chat');

  const [conversations, setConversations] = useState<BuyerConversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<BuyerMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Toast thông báo (vd: tạo shop thành công).
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Trang "Thêm shop mới": form tạo shop + danh sách tất cả shop.
  const [shopName, setShopName] = useState('');
  const [shopDescription, setShopDescription] = useState('');
  const [shopLogoUrl, setShopLogoUrl] = useState('');
  const [creatingShop, setCreatingShop] = useState(false);
  // Modal tạo shop: chỉ mở khi người dùng bấm nút "Tạo shop mới".
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [shops, setShops] = useState<BuyerShop[]>([]);
  const [loadingShops, setLoadingShops] = useState(false);
  const [startingShopId, setStartingShopId] = useState<string | null>(null);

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

  // Hiện toast và tự ẩn sau 3 giây.
  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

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

  // Đánh dấu đã đọc hội thoại (để người bán thấy "Đã xem"). Cập nhật mốc đọc
  // cục bộ ngay để giao diện phản hồi tức thì.
  const markRead = useCallback(
    async (buyerId: string, conversationId: string) => {
      try {
        const res = await markConversationRead(buyerId, conversationId);
        setConversations((prev) =>
          prev.map((c) =>
            c.conversation_id === conversationId
              ? { ...c, buyer_last_read_timestamp: res.buyer_last_read_timestamp }
              : c,
          ),
        );
      } catch {
        // Bỏ qua lỗi đánh dấu đã đọc (không ảnh hưởng luồng chat chính).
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
          void markRead(buyer.buyer_id, list[0].conversation_id);
        }
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Không tải được hội thoại'));
      }
    })();
    return () => {
      active = false;
    };
  }, [buyer, loadMessages, markRead]);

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
        // Đang mở hội thoại + có tin của người bán -> tự đánh dấu đã đọc.
        if (incoming.direction === 'in') {
          void markRead(buyer.buyer_id, evt.conversation_id);
        }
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

    // Trạng thái "Đã xem": cập nhật mốc đọc của phía tương ứng.
    socket.on('conversation_read', (evt: RealtimeRead) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.conversation_id === evt.conversation_id
            ? {
                ...c,
                ...(evt.reader === 'seller'
                  ? { seller_last_read_timestamp: evt.last_read_timestamp }
                  : { buyer_last_read_timestamp: evt.last_read_timestamp }),
              }
            : c,
        ),
      );
    });

    return () => {
      socket.off('new_message');
      socket.off('conversation_read');
      socket.disconnect();
      socketRef.current = null;
    };
  }, [buyer, markRead]);

  useEffect(() => {
    if (view === 'chat') {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, view]);

  function handleSelect(conv: BuyerConversation) {
    if (!buyer) return;
    setSelectedId(conv.conversation_id);
    setMessages([]);
    void loadMessages(buyer.buyer_id, conv.conversation_id);
    void markRead(buyer.buyer_id, conv.conversation_id);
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

  const loadShops = useCallback(async (buyerId: string) => {
    setLoadingShops(true);
    try {
      const list = await fetchAllShops(buyerId);
      setShops(list);
    } catch (err) {
      setError(getErrorMessage(err, 'Không tải được danh sách shop'));
    } finally {
      setLoadingShops(false);
    }
  }, []);

  // Khi mở trang quản lý shop thì tải danh sách tất cả shop.
  useEffect(() => {
    if (view === 'manage' && buyer) {
      void loadShops(buyer.buyer_id);
    }
  }, [view, buyer, loadShops]);

  function goChat() {
    setError(null);
    setView('chat');
  }

  function goManage() {
    setError(null);
    setView('manage');
  }

  // Người mua đã sở hữu shop nào chưa (mỗi tài khoản chỉ được tạo 1 shop).
  const hasMyShop = shops.some((shop) => shop.is_mine);

  function openCreateModal() {
    if (hasMyShop) {
      setError('Mỗi tài khoản chỉ được tạo 1 shop. Bạn đã có shop rồi.');
      return;
    }
    setError(null);
    setShowCreateModal(true);
  }

  function closeCreateModal() {
    if (creatingShop) return;
    setShowCreateModal(false);
  }

  async function handleCreateShop(e: React.FormEvent) {
    e.preventDefault();
    if (!buyer) return;
    // Chặn ngay tại client nếu người mua đã có shop.
    if (hasMyShop) {
      setError('Mỗi tài khoản chỉ được tạo 1 shop. Bạn đã có shop rồi.');
      setShowCreateModal(false);
      return;
    }
    const name = shopName.trim();
    if (!name) {
      setError('Vui lòng nhập tên shop');
      return;
    }
    setCreatingShop(true);
    setError(null);
    try {
      const shop = await createShop(
        buyer.buyer_id,
        name,
        shopDescription.trim() || undefined,
        shopLogoUrl.trim() || undefined,
      );
      setShopName('');
      setShopDescription('');
      setShopLogoUrl('');
      setShowCreateModal(false);
      showToast(`🎉 Đã tạo shop "${shop.shop_name}" thành công!`);
      // Tải lại danh sách để shop mới xuất hiện ngay.
      await loadShops(buyer.buyer_id);
    } catch (err) {
      setError(getErrorMessage(err, 'Tạo shop thất bại'));
    } finally {
      setCreatingShop(false);
    }
  }

  async function handleStartConversation(shop: BuyerShop) {
    if (!buyer) return;
    setStartingShopId(shop.shop_id);
    setError(null);
    try {
      const conv = await startConversation(buyer.buyer_id, shop.shop_id);
      setConversations((prev) =>
        prev.some((c) => c.conversation_id === conv.conversation_id)
          ? prev
          : [conv, ...prev],
      );
      setSelectedId(conv.conversation_id);
      setMessages([]);
      void loadMessages(buyer.buyer_id, conv.conversation_id);
      void markRead(buyer.buyer_id, conv.conversation_id);
      setView('chat');
    } catch (err) {
      setError(getErrorMessage(err, 'Không bắt đầu được hội thoại'));
    } finally {
      setStartingShopId(null);
    }
  }

  const selectedConv = conversations.find(
    (c) => c.conversation_id === selectedId,
  );

  return {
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
    // shop management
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
    // handlers
    goChat,
    goManage,
    handleSelect,
    handleSend,
    handleLogout,
    openCreateModal,
    closeCreateModal,
    handleCreateShop,
    handleStartConversation,
  };
}
