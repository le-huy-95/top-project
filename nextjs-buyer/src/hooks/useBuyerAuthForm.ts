'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ensureBuyerParticipant,
  loginBuyer,
  registerBuyer,
} from '@/api/mock';
import { getErrorMessage } from '@/lib/errors';
import { getBuyer, saveBuyer } from '@/lib/session';

export type AuthMode = 'login' | 'register';

/**
 * State + logic cho form đăng nhập/đăng ký người mua. Component chỉ render UI.
 */
export function useBuyerAuthForm() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>('login');

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (getBuyer()) {
      router.replace('/chat');
    }
  }, [router]);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setInfo(null);
    setPassword('');
    setConfirmPassword('');
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const emailValue = email.trim();
    if (!emailValue) {
      setError('Vui lòng nhập email');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }

    setLoading(true);
    try {
      const profile = await loginBuyer(emailValue, password);
      // Đồng bộ participant để tên hiển thị khớp với dữ liệu hội thoại.
      await ensureBuyerParticipant(profile.buyer_id, profile.name);
      saveBuyer(profile);
      router.replace('/chat');
    } catch (err) {
      setError(getErrorMessage(err, 'Đăng nhập thất bại'));
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const emailValue = email.trim();
    const displayName = name.trim();
    if (!emailValue) {
      setError('Vui lòng nhập email');
      return;
    }
    if (!displayName) {
      setError('Vui lòng nhập tên hiển thị');
      return;
    }
    if (password.length < 6) {
      setError('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }
    if (password !== confirmPassword) {
      setError('Mật khẩu nhập lại không khớp');
      return;
    }

    setLoading(true);
    try {
      // Đăng ký trả về luôn phiên đã đăng nhập (access_token), đăng nhập thẳng.
      const profile = await registerBuyer(emailValue, displayName, password);
      await ensureBuyerParticipant(profile.buyer_id, profile.name);
      saveBuyer(profile);
      router.replace('/chat');
    } catch (err) {
      setError(getErrorMessage(err, 'Tạo tài khoản thất bại'));
    } finally {
      setLoading(false);
    }
  }

  return {
    mode,
    switchMode,
    email,
    setEmail,
    name,
    setName,
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    loading,
    error,
    info,
    handleLogin,
    handleRegister,
  };
}
