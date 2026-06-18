/**
 * Cấu hình endpoint dùng chung (đọc từ biến môi trường NEXT_PUBLIC_* nên
 * dùng được ở cả Server Component lẫn Client Component).
 *
 * - API_BASE_URL: backend ISV/người bán (nestjs-app), mặc định cổng 3000.
 * - MOCK_BASE_URL: Shopee Open Platform mock (nestjs-mockdata), cổng 3002.
 * - REALTIME_URL: namespace Socket.IO của nestjs-app.
 */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3000';

export const MOCK_BASE_URL =
  process.env.NEXT_PUBLIC_MOCK_BASE_URL ?? 'http://localhost:3002';

export const REALTIME_URL =
  process.env.NEXT_PUBLIC_REALTIME_URL ?? 'http://localhost:3000';

export const SHOPEE_PARTNER_ID =
  process.env.NEXT_PUBLIC_SHOPEE_PARTNER_ID ?? '1000001';
