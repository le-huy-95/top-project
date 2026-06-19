'use client';

import { useHomeRedirect } from '@/hooks/useHomeRedirect';

/** Màn chờ điều hướng ở trang gốc. */
export default function HomeRedirect() {
  useHomeRedirect();

  return (
    <div className="flex min-h-screen items-center justify-center text-sm text-slate-400">
      Đang chuyển hướng...
    </div>
  );
}
