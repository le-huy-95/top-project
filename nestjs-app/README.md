# nestjs-app — Webchat Push + Realtime (Socket.IO)

App đóng vai **ISV/Partner + Push Gateway**: nhận **Webchat Push** (HTTP POST callback có ký HMAC) từ Shopee mock (`nestjs-mockdata`), lưu PostgreSQL, rồi đẩy realtime xuống client bằng **Socket.IO**. Xác thực bằng **JWT** (id người dùng nằm trong token, dùng để xếp room realtime).

## Kiến trúc (theo mô hình decoupled của Shopee Open Platform)

```
[Buyer/Seller gửi tin] -> nestjs-mockdata (Shopee Open Platform)
                                |
              (1) Webchat Push: HMAC-SHA256 + HTTP POST callback
                                v
                  nestjs-app  POST /webhook/shopee/push
                                |
              (2) Lưu Postgres (chat_messages) + upsert conversations
                                |
              (3) EventEmitter -> Socket.IO Gateway emit theo room user:<external_id>
                                v
                          Client (trang test public/index.html)
```

- **Webhook** = lớp tách biệt (decoupled) giữa "hành động chat" và "thông báo".
- **Socket.IO Gateway** = Push Gateway tầng client, có thể nâng cấp lên Redis Pub/Sub để scale ngang.

## Bảng dữ liệu (PostgreSQL `appdata`, port 5434)

| Bảng | Mô tả |
|------|-------|
| `accounts` | Thông tin đăng nhập của **shop (seller)** hoặc **người mua (buyer)**. Phân biệt bằng `account_type`; `external_id` map với from_id/to_id bên mockdata. |
| `conversations` | Cache hội thoại đồng bộ từ `get_conversation_list` của mockdata. |
| `chat_messages` | **Tin nhắn chi tiết** giữa seller & buyer; `message_id` unique (idempotent webhook). |

## Khởi chạy

```bash
# 1. Bật database Docker (Postgres 5434)
npm run docker:up

# 2. Chạy app (port 3000) — KHÔNG dùng watch để tránh restart liên tục trong OneDrive
npm run start

# 3. (Đảm bảo nestjs-mockdata đang chạy ở 3001 + DB của nó)
```

Tài khoản seed sẵn (mật khẩu `password123`):
- `shop` (seller, external_id `seller_shop`)
- `buyer_1001` … `buyer_1012` (buyer)

## Test realtime

1. Mở `http://localhost:3000` (trang `public/index.html`).
2. Đăng nhập `shop / password123` → tự kết nối Socket.IO.
3. Mở tab thứ 2 đăng nhập `buyer_1001 / password123`, gửi tin → tab `shop` nhận **realtime** ngay.
4. Hoặc chạy script demo: `npm run demo`.

## API chính

| Method | Path | Mô tả |
|--------|------|-------|
| POST | `/auth/register` | Đăng ký account (seller/buyer) |
| POST | `/auth/login` | Đăng nhập → `access_token` (JWT) |
| GET  | `/auth/me` | Thông tin user hiện tại (JWT) |
| GET  | `/chat/conversations` | Danh sách hội thoại theo vai trò |
| GET  | `/chat/conversations/:id/messages` | Tin nhắn trong hội thoại |
| POST | `/chat/send` | Gửi tin (seller→buyer hoặc buyer→seller) |
| POST | `/chat/sync` | Đồng bộ lại conversation từ mockdata |
| POST | `/webhook/shopee/push` | Nhận Webchat Push từ mockdata (verify HMAC) |

Realtime: kết nối Socket.IO namespace `/realtime` với `auth: { token }`, lắng nghe sự kiện `new_message`.

## Biến môi trường (.env)

| Biến | Mặc định |
|------|----------|
| PORT | 3000 |
| DB_PORT | 5434 |
| JWT_SECRET | super_secret_jwt_key_for_app_demo |
| SHOPEE_BASE_URL | http://localhost:3001 |
| SHOPEE_PARTNER_KEY | test_partner_key_for_mock_api |
| SHOPEE_SHOP_ID | 12345678 |
| SYNC_CONVERSATIONS_ON_BOOT | true |

## Cơ chế ký Webchat Push

```
baseString = partner_id + shop_id + timestamp + JSON.stringify(data)
sign = HMAC-SHA256(baseString, partner_key).hex
```

Phải khớp giữa `nestjs-mockdata` (ký) và `nestjs-app` (verify).
