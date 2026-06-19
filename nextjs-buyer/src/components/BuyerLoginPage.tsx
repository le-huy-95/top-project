'use client';

import { useBuyerAuthForm } from '@/hooks/useBuyerAuthForm';

/**
 * Nội dung trang đăng nhập/đăng ký người mua. State + logic nằm trong
 * useBuyerAuthForm, component này chỉ render giao diện.
 */
export default function BuyerLoginPage() {
  const {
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
  } = useBuyerAuthForm();

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#ee4d2d] to-[#ff7337] px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mb-2 flex items-center justify-center gap-2">
            <span className="text-3xl">🛍️</span>
            <span className="text-2xl font-bold text-[#ee4d2d]">Shopee</span>
          </div>
          <h1 className="text-lg font-semibold text-slate-800">
            {mode === 'login' ? 'Đăng nhập người mua' : 'Tạo tài khoản người mua'}
          </h1>
          <p className="text-xs text-slate-500">
            Trò chuyện với người bán theo thời gian thực
          </p>
        </div>

        <div className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`rounded-md py-2 text-sm font-medium transition ${
              mode === 'login'
                ? 'bg-white text-[#ee4d2d] shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`rounded-md py-2 text-sm font-medium transition ${
              mode === 'register'
                ? 'bg-white text-[#ee4d2d] shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            Tạo tài khoản
          </button>
        </div>

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="VD: ban@email.com"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Mật khẩu
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>

            {info && (
              <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-600">
                {info}
              </p>
            )}
            {error && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[#ee4d2d] py-2.5 text-sm font-semibold text-white transition hover:bg-[#d73211] disabled:opacity-60"
            >
              {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
            </button>

            <p className="text-center text-[11px] text-slate-400">
              Chưa có tài khoản? Chọn &quot;Tạo tài khoản&quot; để đăng ký mới.
            </p>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="VD: ban@email.com"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Tên hiển thị
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="VD: Nguyễn Văn A"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Mật khẩu
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Nhập lại mật khẩu
              </label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Nhập lại mật khẩu"
                className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-[#ee4d2d]"
              />
            </div>

            {error && (
              <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-600">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[#ee4d2d] py-2.5 text-sm font-semibold text-white transition hover:bg-[#d73211] disabled:opacity-60"
            >
              {loading ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
