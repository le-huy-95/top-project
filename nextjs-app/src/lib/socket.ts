'use client';

import { io, type Socket } from 'socket.io-client';
import { REALTIME_URL } from './config';

/**
 * Tạo kết nối Socket.IO tới namespace /realtime của nestjs-app.
 * Xác thực bằng JWT qua handshake.auth.token.
 */
export function createRealtimeSocket(token: string): Socket {
  return io(`${REALTIME_URL}/realtime`, {
    auth: { token },
    transports: ['websocket'],
    autoConnect: true,
  });
}
