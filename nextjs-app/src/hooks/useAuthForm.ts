'use client';

import { useState } from 'react';
import { authenticate, type AuthMode } from '@/api/mock';
import { saveSession } from '@/lib/auth';
import { getErrorMessage } from '@/lib/errors';

/**
 * Quản lý toàn bộ state + logic của form đăng nhập/đăng ký người bán.
 * Component chỉ việc render dựa trên các giá trị/handler trả về.
 */
export function useAuthForm() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload =
        mode === 'login'
          ? { email, password }
          : { email, password, displayName };
      const data = await authenticate(mode, payload);
      saveSession(data);
      // Hard navigation để Server Component ở '/' đọc được cookie vừa set ở client
      // (soft navigation + router.refresh không đảm bảo server thấy cookie -> bị đẩy lại /login).
      window.location.assign('/');
    } catch (err) {
      setError(getErrorMessage(err, 'Đăng nhập thất bại'));
      setLoading(false);
    }
  }

  return {
    mode,
    setMode,
    email,
    setEmail,
    password,
    setPassword,
    displayName,
    setDisplayName,
    loading,
    error,
    handleSubmit,
  };
}
