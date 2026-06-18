/** Endpoint của Shopee Open Platform mock (nestjs-mockdata). */
export const MOCK_BASE_URL =
  process.env.NEXT_PUBLIC_MOCK_BASE_URL ?? 'http://localhost:3002';

/** Namespace Socket.IO realtime của mock (cùng cổng 3002). */
export const REALTIME_URL =
  process.env.NEXT_PUBLIC_REALTIME_URL ?? 'http://localhost:3002';
