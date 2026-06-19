'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getBuyer } from '@/lib/session';

/** Điều hướng về /chat nếu đã đăng nhập, ngược lại về /login. */
export function useHomeRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace(getBuyer() ? '/chat' : '/login');
  }, [router]);
}
