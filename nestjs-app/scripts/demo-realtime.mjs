/**
 * Demo luồng Webchat Push end-to-end (REST):
 *  buyer gửi tin -> nestjs-app gọi mockdata simulate_incoming
 *  -> mockdata Push webhook -> nestjs-app lưu DB + emit Socket.IO.
 *
 * Mở public/index.html (http://localhost:3000) đăng nhập "shop" để thấy realtime.
 *
 * Chạy: node scripts/demo-realtime.mjs
 * Yêu cầu: nestjs-app (3000) + nestjs-mockdata (3001) + 2 Postgres đang chạy.
 */

const APP = process.env.APP_HOST ?? 'http://localhost:3000';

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
  console.log(`Đăng nhập ${username} -> ${data.account.externalId}`);
  return data.access_token;
}

async function main() {
  const sellerToken = await login('shop', 'password123');
  const buyerToken = await login('buyer_1001', 'password123');

  const convs = await api('/chat/conversations', {
    token: sellerToken,
    method: 'GET',
  });
  const conv = convs[0];
  console.log(`\nHội thoại demo: ${conv.conversation_id ?? conv.conversationId}`);
  const convId = conv.conversationId ?? conv.conversation_id;

  console.log('\n--- Buyer gửi tin (sẽ push realtime cho seller) ---');
  await api('/chat/send', {
    token: buyerToken,
    body: {
      conversationId: convId,
      messageType: 'text',
      content: { text: 'Realtime test: shop ơi đơn của mình tới đâu rồi ạ?' },
    },
  });

  await new Promise((r) => setTimeout(r, 800));

  console.log('\n--- Seller gửi trả lời ---');
  await api('/chat/send', {
    token: sellerToken,
    body: {
      conversationId: convId,
      messageType: 'text',
      content: { text: 'Dạ đơn của bạn đang giao, mai tới nhé!' },
    },
  });

  await new Promise((r) => setTimeout(r, 800));

  const msgs = await api(`/chat/conversations/${convId}/messages`, {
    token: sellerToken,
    method: 'GET',
  });
  console.log(`\nTin nhắn đã lưu trong ${convId}: ${msgs.length} tin`);
  msgs.slice(-4).forEach((m) => {
    const text = m.messageType === 'text' ? m.content.text : `[${m.messageType}]`;
    console.log(`  ${m.fromId} -> ${m.toId}: ${text}`);
  });

  console.log('\nXong. Mở http://localhost:3000 đăng nhập "shop" để xem realtime trực tiếp.');
}

main().catch((e) => {
  console.error('Lỗi demo:', e.message);
  process.exit(1);
});
