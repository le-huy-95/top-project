import type { Conversation } from './types';

/** Định dạng timestamp (giây) thành giờ:phút theo locale VN. */
export function formatTime(tsSeconds: string | number): string {
  const n = Number(tsSeconds);
  if (!n) return '';
  const d = new Date(n * 1000);
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

/** Nhãn người mua của một hội thoại. */
export function buyerLabel(conv: Conversation): string {
  return conv.toId;
}

/** Tiêu đề cuộc trò chuyện = tên shop đang nhắn tin (fallback: Shop <id>). */
export function shopLabel(conv: Conversation): string {
  return conv.shopName || `Shop ${conv.shopId}`;
}
