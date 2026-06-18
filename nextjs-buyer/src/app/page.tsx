'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { getBuyer } from '@/lib/session';

export default function RootPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace(getBuyer() ? '/chat' : '/login');
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
      Đang chuyển hướng...
    </div>
  );
}
