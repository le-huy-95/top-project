/**
 * Tên các cookie phiên đăng nhập. Tách riêng (KHÔNG 'use client') để cả
 * Server Component (next/headers) lẫn Client Component đều import an toàn.
 */
export const TOKEN_COOKIE = 'token';
export const REFRESH_COOKIE = 'refresh_token';
export const ACCOUNT_COOKIE = 'account';
