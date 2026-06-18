'use client';

import { io, type Socket } from 'socket.io-client';
import { REALTIME_URL } from './config';

/**
 * Kết nối Socket.IO tới namespace /realtime của mock, định danh bằng buyer_id
 * để được join vào room buyer:<buyer_id> và nhận tin nhắn realtime.
 */
export function createBuyerSocket(buyerId: string): Socket {
  return io(`${REALTIME_URL}/realtime`, {
    auth: { buyer_id: buyerId },
    transports: ['websocket'],
    autoConnect: true,
  });
}
