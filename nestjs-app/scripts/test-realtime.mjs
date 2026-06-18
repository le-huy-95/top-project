/**
 * Test realtime end-to-end qua Socket.IO (namespace /realtime).
 *
 * Luồng kiểm thử:
 *   1. Đăng nhập seller (shop) + buyer (buyer_1001) lấy JWT.
 *   2. Mở 2 kết nối Socket.IO tới ws://localhost:3000/realtime (auth bằng JWT).
 *   3. Buyer gửi tin qua REST /chat/send -> mockdata push webhook về app.
 *   4. Khẳng định CẢ seller VÀ buyer nhận được event 'new_message' realtime.
 *   5. Test thêm: kết nối thiếu token phải bị từ chối ('unauthorized').
 *
 * Chạy: node scripts/test-realtime.mjs
 * Yêu cầu: nestjs-app (3000) + nestjs-mockdata (3001) + Postgres đang chạy.
 */

import { io } from 'socket.io-client';

const APP = process.env.APP_HOST ?? 'http://localhost:3000';
const REALTIME_URL = `${APP}/realtime`;

let passed = 0;
let failed = 0;

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}${detail ? ` -> ${detail}` : ''}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail ? ` -> ${detail}` : ''}`);
  }
}

async function api(path, { token, body, method = 'POST' } = {}) {
  const res = await fetch(APP + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`${path} -> ${res.status}: ${JSON.stringify(data)}`);
  }
  return data;
}

async function login(username, password) {
  const data = await api('/auth/login', { body: { username, password } });
  return data;
}

/** Kết nối Socket.IO, resolve khi nhận 'connected' (hoặc reject nếu 'unauthorized'). */
function connect(token) {
  return new Promise((resolve, reject) => {
    const socket = io(REALTIME_URL, {
      transports: ['websocket'],
      auth: token ? { token } : {},
      reconnection: false,
      timeout: 5000,
    });
    const timer = setTimeout(
      () => reject(new Error('timeout chờ connected')),
      6000,
    );
    socket.on('connected', (info) => {
      clearTimeout(timer);
      resolve({ socket, info });
    });
    socket.on('unauthorized', (msg) => {
      clearTimeout(timer);
      reject(new Error(`unauthorized: ${JSON.stringify(msg)}`));
    });
    socket.on('connect_error', (err) => {
      clearTimeout(timer);
      reject(new Error(`connect_error: ${err.message}`));
    });
  });
}

/** Chờ event 'new_message' khớp điều kiện trong khoảng thời gian cho trước. */
function waitForMessage(socket, predicate, ms = 5000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    socket.on('new_message', (payload) => {
      if (predicate(payload)) {
        clearTimeout(timer);
        resolve(payload);
      }
    });
  });
}

async function main() {
  console.log('=== TEST REALTIME SOCKET.IO (/realtime) ===\n');

  // 1) Đăng nhập
  const seller = await login('shop', 'password123');
  const buyer = await login('buyer_1001', 'password123');
  console.log(
    `Đăng nhập OK: seller=${seller.account.externalId}, buyer=${buyer.account.externalId}\n`,
  );

  // 2) Test từ chối khi thiếu token
  console.log('[A] Bảo mật handshake');
  let rejected = false;
  try {
    await connect(undefined);
  } catch (e) {
    rejected = /unauthorized|connect_error/.test(e.message);
  }
  check('Kết nối thiếu JWT bị từ chối', rejected);

  // 3) Kết nối hợp lệ
  console.log('\n[B] Kết nối realtime hợp lệ');
  const { socket: sellerSocket, info: sellerInfo } = await connect(
    seller.access_token,
  );
  check(
    'Seller nhận event connected',
    sellerInfo?.externalId === seller.account.externalId,
    JSON.stringify(sellerInfo),
  );

  const { socket: buyerSocket, info: buyerInfo } = await connect(
    buyer.access_token,
  );
  check(
    'Buyer nhận event connected',
    buyerInfo?.externalId === buyer.account.externalId,
    JSON.stringify(buyerInfo),
  );

  // 4) Lấy conversation demo của seller
  const convs = await api('/chat/conversations', {
    token: seller.access_token,
    method: 'GET',
  });
  const conv = convs.find((c) => c.toId === buyer.account.externalId) ?? convs[0];
  const convId = conv.conversationId ?? conv.conversation_id;
  console.log(`\n[C] Conversation demo: ${convId}`);

  const marker = `RT-${Date.now()}`;

  // 5) Buyer gửi tin -> cả 2 socket phải nhận 'new_message'
  const sellerWait = waitForMessage(
    sellerSocket,
    (p) => p.conversationId === convId && p.content?.text?.includes(marker),
  );
  const buyerWait = waitForMessage(
    buyerSocket,
    (p) => p.conversationId === convId && p.content?.text?.includes(marker),
  );

  await api('/chat/send', {
    token: buyer.access_token,
    body: {
      conversationId: convId,
      messageType: 'text',
      content: { text: `${marker}: shop ơi đơn tới đâu rồi ạ?` },
    },
  });
  console.log('  -> Buyer đã gửi tin, chờ realtime...');

  const [sellerMsg, buyerMsg] = await Promise.all([sellerWait, buyerWait]);
  check('Seller nhận new_message realtime', !!sellerMsg, sellerMsg?.messageId);
  check('Buyer nhận new_message realtime', !!buyerMsg, buyerMsg?.messageId);
  if (sellerMsg) {
    check(
      'Payload có direction=in (buyer -> seller)',
      sellerMsg.direction === 'in',
      `direction=${sellerMsg.direction}`,
    );
    check(
      'Nội dung tin khớp',
      sellerMsg.content?.text?.includes(marker),
      sellerMsg.content?.text,
    );
  }

  // 6) Seller trả lời -> cả 2 socket nhận tiếp
  console.log('\n[D] Seller trả lời');
  const marker2 = `RT-REPLY-${Date.now()}`;
  const sellerWait2 = waitForMessage(
    sellerSocket,
    (p) => p.content?.text?.includes(marker2),
  );
  const buyerWait2 = waitForMessage(
    buyerSocket,
    (p) => p.content?.text?.includes(marker2),
  );
  await api('/chat/send', {
    token: seller.access_token,
    body: {
      conversationId: convId,
      messageType: 'text',
      content: { text: `${marker2}: đơn đang giao, mai tới nhé!` },
    },
  });
  const [s2, b2] = await Promise.all([sellerWait2, buyerWait2]);
  check('Seller nhận tin trả lời realtime', !!s2);
  check('Buyer nhận tin trả lời realtime', !!b2);
  if (b2) {
    check(
      'Tin trả lời có direction=out (seller -> buyer)',
      b2.direction === 'out',
      `direction=${b2.direction}`,
    );
  }

  sellerSocket.close();
  buyerSocket.close();

  console.log(`\n=== KẾT QUẢ: ${passed} PASS / ${failed} FAIL ===`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((e) => {
  console.error('\nLỗi test realtime:', e.message);
  process.exit(1);
});
