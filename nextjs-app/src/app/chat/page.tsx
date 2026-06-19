import { redirect } from 'next/navigation';
import SellerChatRoom from '@/components/SellerChatRoom';
import { getServerAccount, getServerToken, serverGet } from '@/lib/server-api';
import type { ShopeeCredentialView } from '@/lib/types';

/**
 * Trang Chat người bán - SERVER COMPONENT (chỉ làm nhiệm vụ guard phiên).
 * Toàn bộ phần realtime/tương tác nằm trong Client Component SellerChatRoom.
 */
export default async function ChatPage({
  searchParams,
}: {
  searchParams: Promise<{ shopId?: string }>;
}) {
  const token = await getServerToken();
  const account = await getServerAccount();

  if (!token || !account) {
    redirect('/login');
  }

  // Chỉ cho vào trang chat khi đã liên kết Shopee. Nếu chưa, quay về dashboard
  // để không gọi API lấy hội thoại và không hiển thị nội dung tin nhắn.
  const credentials =
    (await serverGet<ShopeeCredentialView[]>('/shopee/credentials')) ?? [];

  if (credentials.length === 0) {
    redirect('/');
  }

  // Shop đang chọn từ dashboard. Chỉ chấp nhận shop thuộc về tài khoản này;
  // nếu shopId không hợp lệ thì coi như xem tất cả shop đã kết nối.
  const { shopId } = await searchParams;
  const selectedShop = credentials.find((c) => c.shopId === shopId) ?? null;

  return (
    <SellerChatRoom
      account={account}
      shopId={selectedShop?.shopId ?? null}
      shopName={selectedShop?.shopName ?? null}
    />
  );
}
