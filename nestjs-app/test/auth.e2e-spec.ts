import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp, uniqueSuffix } from './utils/test-app';

describe('Auth (e2e)', () => {
  let app: INestApplication;

  const username = `e2e_buyer_${uniqueSuffix()}`;
  const password = 'password123';
  let accessToken: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/register', () => {
    it('đăng ký tài khoản mới thành công và trả về token', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          username,
          password,
          displayName: 'E2E Buyer',
          accountType: 'buyer',
        })
        .expect(201);

      expect(res.body).toHaveProperty('access_token');
      expect(typeof res.body.access_token).toBe('string');
      expect(res.body.account).toMatchObject({
        username,
        externalId: username,
        accountType: 'buyer',
        displayName: 'E2E Buyer',
      });

      accessToken = res.body.access_token;
    });

    it('từ chối khi username đã tồn tại (409)', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          username,
          password,
          displayName: 'Trùng username',
          accountType: 'buyer',
        })
        .expect(409);
    });

    it('từ chối khi password quá ngắn (400)', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          username: `short_${uniqueSuffix()}`,
          password: '123',
          displayName: 'Short Pass',
          accountType: 'buyer',
        })
        .expect(400);
    });

    it('từ chối khi accountType không hợp lệ (400)', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          username: `invalid_${uniqueSuffix()}`,
          password,
          displayName: 'Invalid Type',
          accountType: 'admin',
        })
        .expect(400);
    });
  });

  describe('POST /auth/login', () => {
    it('đăng nhập đúng mật khẩu trả về 200 + token', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username, password })
        .expect(200);

      expect(res.body).toHaveProperty('access_token');
      expect(res.body.account.username).toBe(username);
    });

    it('sai mật khẩu trả về 401', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username, password: 'wrong_password' })
        .expect(401);
    });

    it('username không tồn tại trả về 401', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ username: `khong_ton_tai_${uniqueSuffix()}`, password })
        .expect(401);
    });
  });

  describe('GET /auth/me', () => {
    it('không có token trả về 401', async () => {
      await request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('token hợp lệ trả về thông tin user', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);

      expect(res.body).toMatchObject({
        externalId: username,
        accountType: 'buyer',
        displayName: 'E2E Buyer',
      });
    });

    it('token sai định dạng trả về 401', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer token_khong_hop_le')
        .expect(401);
    });
  });
});
