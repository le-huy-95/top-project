import { INestApplication } from '@nestjs/common';
import * as crypto from 'crypto';
import request from 'supertest';
import { createTestApp, uniqueSuffix } from './utils/test-app';

const PARTNER_ID = process.env.SHOPEE_PARTNER_ID ?? '1000001';
const PARTNER_KEY =
  process.env.SHOPEE_PARTNER_KEY ?? 'test_partner_key_for_mock_api';
const SHOP_ID = process.env.SHOPEE_SHOP_ID ?? '12345678';

/** Tạo chữ ký push giống ShopeeSignService bên nestjs-mockdata. */
function signPush(
  shopId: string,
  timestamp: number,
  data: Record<string, unknown>,
): string {
  const baseString = `${PARTNER_ID}${shopId}${timestamp}${JSON.stringify(data)}`;
  return crypto
    .createHmac('sha256', PARTNER_KEY)
    .update(baseString)
    .digest('hex');
}

describe('Chat & Webhook (e2e)', () => {
  let app: INestApplication;
  let sellerToken: string;

  beforeAll(async () => {
    app = await createTestApp();

    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        username: `e2e_seller_${uniqueSuffix()}`,
        password: 'password123',
        displayName: 'E2E Seller',
        accountType: 'seller',
        externalId: `seller_e2e_${uniqueSuffix()}`,
        shopId: SHOP_ID,
      })
      .expect(201);

    sellerToken = res.body.access_token;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Bảo vệ bằng JWT', () => {
    it('GET /chat/conversations không token trả về 401', async () => {
      await request(app.getHttpServer()).get('/chat/conversations').expect(401);
    });

    it('GET /chat/conversations có token seller trả về mảng', async () => {
      const res = await request(app.getHttpServer())
        .get('/chat/conversations')
        .set('Authorization', `Bearer ${sellerToken}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('POST /webhook/shopee/push', () => {
    it('payload thiếu trường bắt buộc trả về 400', async () => {
      await request(app.getHttpServer())
        .post('/webhook/shopee/push')
        .send({ shop_id: SHOP_ID })
        .expect(400);
    });

    it('chữ ký sai trả về 401', async () => {
      const timestamp = Math.floor(Date.now() / 1000);
      const data = {
        conversation_id: `conv_e2e_${uniqueSuffix()}`,
        message_id: `msg_e2e_${uniqueSuffix()}`,
        from_id: 'buyer_e2e',
        to_id: 'seller_shop',
        message_type: 'text',
        content: { text: 'hello' },
        timestamp,
      };

      await request(app.getHttpServer())
        .post('/webhook/shopee/push')
        .send({
          shop_id: SHOP_ID,
          code: 10,
          timestamp,
          data,
          sign: 'chu_ky_sai',
        })
        .expect(401);
    });

    it('chữ ký hợp lệ -> lưu tin nhắn (stored=true) và idempotent khi gửi lại', async () => {
      const timestamp = Math.floor(Date.now() / 1000);
      const conversationId = `conv_e2e_${uniqueSuffix()}`;
      const messageId = `msg_e2e_${uniqueSuffix()}`;
      const data = {
        conversation_id: conversationId,
        message_id: messageId,
        from_id: 'buyer_e2e',
        to_id: 'seller_shop',
        message_type: 'text',
        content: { text: 'Xin chào shop, sản phẩm còn hàng không?' },
        timestamp,
      };
      const sign = signPush(SHOP_ID, timestamp, data);

      const body = {
        shop_id: SHOP_ID,
        code: 10,
        timestamp,
        data,
        sign,
      };

      const first = await request(app.getHttpServer())
        .post('/webhook/shopee/push')
        .send(body)
        .expect(200);
      expect(first.body).toEqual({ ack: true, stored: true });

      // Gửi lại đúng message_id -> phải bị bỏ qua (idempotent).
      const second = await request(app.getHttpServer())
        .post('/webhook/shopee/push')
        .send(body)
        .expect(200);
      expect(second.body).toEqual({ ack: true, stored: false });

      // Tin nhắn vừa nhận phải xuất hiện khi seller xem messages.
      const messages = await request(app.getHttpServer())
        .get(`/chat/conversations/${conversationId}/messages`)
        .set('Authorization', `Bearer ${sellerToken}`)
        .expect(200);

      expect(Array.isArray(messages.body)).toBe(true);
      const found = messages.body.find(
        (m: { messageId: string }) => m.messageId === messageId,
      );
      expect(found).toBeDefined();
      expect(found.direction).toBe('in');
      expect(found.content).toEqual({
        text: 'Xin chào shop, sản phẩm còn hàng không?',
      });
    });
  });
});
