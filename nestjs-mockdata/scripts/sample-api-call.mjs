/**
 * Script mẫu gọi các API mock SellerChat (chuẩn Shopee V2 sign).
 *
 * Chạy: node scripts/sample-api-call.mjs
 * Yêu cầu: server đang chạy (npm run start:dev) và Docker DB đã up.
 */

import crypto from 'crypto';

const HOST = process.env.MOCK_HOST ?? 'http://localhost:3001';
const PARTNER_ID = process.env.SHOPEE_PARTNER_ID ?? '1000001';
const PARTNER_KEY =
  process.env.SHOPEE_PARTNER_KEY ?? 'test_partner_key_for_mock_api';
const ACCESS_TOKEN =
  process.env.MOCK_ACCESS_TOKEN ?? 'mock_access_token_abc123';
const SHOP_ID = process.env.MOCK_SHOP_ID ?? '12345678';

function generateSign(path, body, timestamp) {
  const bodyString = JSON.stringify(body);
  const baseString = `${PARTNER_ID}${path}${timestamp}${ACCESS_TOKEN}${SHOP_ID}${bodyString}`;
  return crypto
    .createHmac('sha256', PARTNER_KEY)
    .update(baseString)
    .digest('hex');
}

async function callApi(path, body) {
  const timestamp = Math.floor(Date.now() / 1000);
  const sign = generateSign(path, body, timestamp);

  const query = new URLSearchParams({
    partner_id: PARTNER_ID,
    timestamp: String(timestamp),
    access_token: ACCESS_TOKEN,
    shop_id: SHOP_ID,
    sign,
  });

  const url = `${HOST}${path}?${query.toString()}`;
  console.log(`\n--- POST ${path} ---`);
  console.log('Body:', JSON.stringify(body));

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  console.log('Status:', response.status);
  console.log(JSON.stringify(data, null, 2));
  return data;
}

async function main() {
  // 1. Lấy danh sách hội thoại
  console.log('========== 1. get_conversation_list ==========');
  const convs = await callApi('/api/v2/sellerchat/get_conversation_list', {
    page_size: 3,
  });

  const firstConversationId =
    convs.response?.conversation_list?.[0]?.conversation_id ?? 'conv_001';

  // 2. Lấy tin nhắn trong hội thoại đầu tiên
  console.log('\n========== 2. get_message ==========');
  await callApi('/api/v2/sellerchat/get_message', {
    conversation_id: firstConversationId,
    page_size: 5,
  });

  // 3. Gửi tin nhắn text
  console.log('\n========== 3. send_message ==========');
  await callApi('/api/v2/sellerchat/send_message', {
    conversation_id: firstConversationId,
    message_type: 'text',
    content: { text: 'Dạ shop xác nhận đơn của bạn nhé!' },
  });

  // 4. Đánh dấu hội thoại đã đọc
  console.log('\n========== 4. read_conversation ==========');
  await callApi('/api/v2/sellerchat/read_conversation', {
    conversation_id: firstConversationId,
  });
}

main().catch((error) => {
  console.error('Error:', error.message);
  process.exit(1);
});
