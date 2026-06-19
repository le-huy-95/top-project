'use client';

import { useCallback, useEffect, useState } from 'react';
import { getCredentials } from '@/api/mock';
import { clearSession } from '@/lib/auth';
import type { ShopeeCredentialView } from '@/lib/types';

/**
 * State + logic cho Dashboard tích hợp: danh sách shop đã kết nối, mở/đóng
 * modal, đăng xuất và đồng bộ lại danh sách.
 */
export function useIntegrationDashboard(
  initialCredentials: ShopeeCredentialView[],
) {
  const [credentials, setCredentials] =
    useState<ShopeeCredentialView[]>(initialCredentials);
  const [modalOpen, setModalOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const reload = useCallback(async () => {
    try {
      const data = await getCredentials();
      setCredentials(data);
    } catch {
      // giữ nguyên danh sách cũ nếu lỗi mạng
    }
  }, []);

  // Đồng bộ lại sau khi mount (phòng khi SSR không có token vì cookie set ở client).
  useEffect(() => {
    if (initialCredentials.length === 0) {
      void reload();
    }
  }, [initialCredentials.length, reload]);

  function handleLogout() {
    clearSession();
    // Hard navigation để xoá hẳn state phía server và đảm bảo về màn đăng nhập.
    window.location.assign('/login');
  }

  return {
    credentials,
    connectedCount: credentials.length,
    modalOpen,
    setModalOpen,
    logoutOpen,
    setLogoutOpen,
    reload,
    handleLogout,
  };
}
