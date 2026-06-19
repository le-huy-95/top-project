'use client';

/**
 * Điểm gom toàn bộ API "mock" (gọi sang nestjs-app + nestjs-mockdata) cho app
 * người bán. Import từ '@/api/mock' để dùng ở hooks/components.
 */
export { api } from './client';
export * from './auth.api';
export * from './credentials.api';
export * from './chat.api';
export * from './shopee-login.api';
