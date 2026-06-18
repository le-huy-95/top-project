import { redirect } from 'next/navigation';
import IntegrationDashboard from '@/components/IntegrationDashboard';
import { getServerAccount, getServerToken, serverGet } from '@/lib/server-api';
import type { ShopeeCredentialView } from '@/lib/types';

/**
 * Trang Dashboard "Tích hợp nền tảng" - SERVER COMPONENT.
 * - Đọc phiên đăng nhập từ cookie (SSR), chưa đăng nhập -> chuyển /login.
 * - Lấy sẵn danh sách shop Shopee đã kết nối để render ngay (tránh nháy UI).
 * - Phần tương tác (modal kết nối, nút bấm) giao cho Client Component.
 */
export default async function HomePage() {
  const token = await getServerToken();
  const account = await getServerAccount();

  if (!token || !account) {
    redirect('/login');
  }

  const credentials =
    (await serverGet<ShopeeCredentialView[]>('/shopee/credentials')) ?? [];

  return (
    <IntegrationDashboard
      account={account}
      initialCredentials={credentials}
    />
  );
}
