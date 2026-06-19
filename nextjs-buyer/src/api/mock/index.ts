'use client';

/**
 * Điểm gom toàn bộ API "mock" (gọi sang nestjs-mockdata) cho app người mua.
 * Import từ '@/api/mock' để dùng ở hooks/components.
 */
export { mockApi } from './client';
export type { Envelope } from './client';
export * from './auth.api';
export * from './chat.api';
export * from './shop.api';
