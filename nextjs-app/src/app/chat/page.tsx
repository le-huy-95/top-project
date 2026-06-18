import { redirect } from 'next/navigation';
import SellerChatRoom from '@/components/SellerChatRoom';
import { getServerAccount, getServerToken } from '@/lib/server-api';

/**
 * Trang Chat người bán - SERVER COMPONENT (chỉ làm nhiệm vụ guard phiên).
 * Toàn bộ phần realtime/tương tác nằm trong Client Component SellerChatRoom.
 */
export default async function ChatPage() {
  const token = await getServerToken();
  const account = await getServerAccount();

  if (!token || !account) {
    redirect('/login');
  }

  return <SellerChatRoom account={account} />;
}
