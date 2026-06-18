# nestjs-mockdata

Mock API Shopee V2 SellerChat (`get_conversation_list`, `get_message`, `send_message`, `read_conversation`), dùng PostgreSQL Docker (`datamock`) và xác thực chữ ký HMAC-SHA256 giống Shopee.

## Danh sách API

| Method | Path | Mô tả |
|--------|------|-------|
| `GET`  | `/health` | Kiểm tra trạng thái service |
| `POST` | `/api/v2/sellerchat/get_conversation_list` | Lấy danh sách hội thoại của shop |
| `POST` | `/api/v2/sellerchat/get_message` | Lấy tin nhắn trong một hội thoại |
| `POST` | `/api/v2/sellerchat/send_message` | Gửi tin nhắn từ người bán |
| `POST` | `/api/v2/sellerchat/read_conversation` | Đánh dấu hội thoại đã đọc |
| `POST` | `/api/v2/sellerchat/simulate_incoming` | Giả lập tin nhắn ĐẾN từ buyer (tạo realtime để test Webchat Push) |

Tất cả API `/api/v2/sellerchat/*` đều yêu cầu Common Parameters (query) + `sign` như mô tả ở dưới.

## Webchat Push (cơ chế realtime, mô phỏng Push Mechanism của Shopee)

Khi có tin nhắn mới (`send_message` hoặc `simulate_incoming`), service ký HMAC-SHA256 và
gửi **HTTP POST callback** tới ISV (mặc định `nestjs-app` tại `PUSH_CALLBACK_URL`):

```
baseString = partner_id + shop_id + timestamp + JSON.stringify(data)
sign = HMAC-SHA256(baseString, partner_key).hex
```

Cấu hình `.env`: `PUSH_ENABLED=true`, `PUSH_CALLBACK_URL=http://localhost:3000/webhook/shopee/push`.

## Cấu trúc

```
nestjs-mockdata/
├── docker-compose.yml      # PostgreSQL container: data-mock-db
├── .env                    # Cấu hình DB + partner key
├── scripts/
│   └── sample-api-call.mjs # Script mẫu gọi API
└── src/
    ├── shopee/             # Sign + Auth guard
    └── conversations/      # Entity, API, seed data
```

## Khởi chạy

```bash
# 1. Bật database Docker
npm run docker:up

# 2. Chạy API (port 3001)
npm run start:dev

# 3. Gọi thử API mẫu
npm run sample:api
```

Health check: `GET http://localhost:3001/health`

## Database Docker

| Thông số   | Giá trị    |
|-----------|------------|
| Container | data-mock-db |
| Database  | datamock   |
| User      | mockuser   |
| Password  | mockpass   |
| Port      | 5433       |

### Bảng dữ liệu

| Bảng | Mô tả |
|------|-------|
| `conversations` | Danh sách hội thoại của shop |
| `messages` | Tin nhắn trong từng hội thoại |
| `participants` | Thông tin người tham gia chat: người bán & người mua (cột `type`: `seller`/`buyer`) |
| `shops` | Thông tin chi tiết của shop/người bán (tên shop, region, status, partner_id...) |

- Bảng `participants` liên kết với `conversations`/`messages` qua `participant_id` (trùng với `from_id` / `to_id`).
- Bảng `shops` liên kết với `conversations`/`messages`/`participants` qua `shop_id`; cột `seller_id` trỏ tới `participants.participant_id` của người bán.

## API: get_conversation_list

**Method:** `POST`  
**Path:** `/api/v2/sellerchat/get_conversation_list`

### Common Parameters (Query String)

| Param         | Mô tả                          |
|---------------|--------------------------------|
| partner_id    | ID ứng dụng                    |
| timestamp     | Unix timestamp (giây)          |
| access_token  | Token shop                     |
| shop_id       | ID shop                        |
| sign          | HMAC-SHA256 signature          |

### Business Parameters (Body JSON)

| Param      | Mô tả                    |
|------------|--------------------------|
| page_size  | Số bản ghi/trang (1-100) |
| cursor     | Cursor phân trang (optional) |

### Công thức tạo sign

```
baseString = partner_id + path + timestamp + access_token + shop_id + JSON.stringify(body)
sign = HMAC-SHA256(baseString, partner_key).hex
```

### Response mẫu

```json
{
  "error": "",
  "message": "",
  "request_id": "...",
  "response": {
    "conversation_list": [
      {
        "conversation_id": "conv_001",
        "to_id": "buyer_1001",
        "from_id": "seller_shop",
        "last_message_id": "msg_9001",
        "last_message_content": "Chào shop, sản phẩm còn hàng không ạ?",
        "unread_count": 2,
        "last_message_timestamp": 1718650000
      }
    ],
    "next_cursor": "eyJvZmZzZXQiOjV9",
    "is_more": true
  }
}
```

## API: get_message

**Method:** `POST` · **Path:** `/api/v2/sellerchat/get_message`

Lấy danh sách tin nhắn bên trong một hội thoại (sắp xếp mới → cũ, cursor để tải tin cũ hơn).

### Business Parameters (Body JSON)

| Param           | Kiểu    | Bắt buộc | Mô tả                                  |
|-----------------|---------|----------|----------------------------------------|
| conversation_id | string  | ✅       | ID hội thoại cần lấy                    |
| cursor          | string  | ❌       | Cursor phân trang (lấy tin cũ hơn)      |
| page_size       | integer | ❌       | Số tin/trang (1–100), mặc định 20       |

### Response (`response`)

```json
{
  "message_list": [
    {
      "message_id": "msg_001_04",
      "from_id": "buyer_1001",
      "to_id": "seller_shop",
      "message_type": "text",
      "content": { "text": "Chào shop, sản phẩm còn hàng không ạ?" },
      "timestamp": 1718650000
    }
  ],
  "next_cursor": "eyJvZmZzZXQiOjIwfQ",
  "is_more": true
}
```

| Trường | Mô tả |
|--------|-------|
| message_list[].message_id | ID duy nhất của tin nhắn |
| message_list[].from_id | ID người gửi |
| message_list[].to_id | ID người nhận |
| message_list[].message_type | Loại tin: `text`, `image`, `product`, `order`, `sticker` |
| message_list[].content | Nội dung dạng object (vd text: `{ "text": "..." }`) |
| message_list[].timestamp | Thời điểm gửi (Unix giây) |
| next_cursor | Cursor cho lần gọi tiếp theo (rỗng nếu hết) |
| is_more | Còn tin để tải thêm hay không |

## API: send_message

**Method:** `POST` · **Path:** `/api/v2/sellerchat/send_message`

Gửi tin nhắn từ phía người bán cho người mua. Tin nhắn được lưu DB và cập nhật luôn `last_message_*` của hội thoại.

### Business Parameters (Body JSON)

| Param           | Kiểu   | Bắt buộc | Mô tả                                         |
|-----------------|--------|----------|-----------------------------------------------|
| conversation_id | string | ✅       | ID hội thoại mục tiêu                          |
| message_type    | string | ❌       | `text` (mặc định), `image`, `product`, `order`, `sticker` |
| content         | object | ✅       | Nội dung tin nhắn                              |

Ví dụ `content` theo `message_type`:

- `text`: `{ "text": "Nội dung cần gửi" }`
- `image`: `{ "url": "https://..." }`
- `product`: `{ "item_id": 123456 }`

### Response (`response`)

```json
{
  "message_id": "msg_a1b2c3d4e5f6a7b8",
  "status": "success",
  "to_id": "buyer_1001",
  "message_type": "text",
  "content": { "text": "Dạ shop xác nhận đơn của bạn nhé!" },
  "timestamp": 1718650100
}
```

## API: read_conversation

**Method:** `POST` · **Path:** `/api/v2/sellerchat/read_conversation`

Đánh dấu hội thoại là đã đọc (đặt `unread_count = 0`).

### Business Parameters (Body JSON)

| Param           | Kiểu   | Bắt buộc | Mô tả                          |
|-----------------|--------|----------|--------------------------------|
| conversation_id | string | ✅       | ID hội thoại muốn đánh dấu đọc  |

### Response (`response`)

```json
{
  "conversation_id": "conv_001",
  "unread_count": 0,
  "status": "success"
}
```

> Nếu `conversation_id` không tồn tại hoặc không thuộc shop, các API `get_message` / `send_message` / `read_conversation` trả về HTTP `404` với message `Conversation not found or does not belong to this shop`.

## Gọi API bằng curl (PowerShell)

Thay `TIMESTAMP` và `SIGN` bằng giá trị tính từ script, hoặc dùng `npm run sample:api`.

```powershell
curl -X POST "http://localhost:3001/api/v2/sellerchat/get_conversation_list?partner_id=1000001&timestamp=TIMESTAMP&access_token=mock_access_token_abc123&shop_id=12345678&sign=SIGN" `
  -H "Content-Type: application/json" `
  -d "{\"page_size\": 5}"
```

## Biến môi trường (.env)

| Biến               | Mặc định                      |
|--------------------|-------------------------------|
| PORT               | 3001                          |
| SHOPEE_PARTNER_ID  | 1000001                       |
| SHOPEE_PARTNER_KEY | test_partner_key_for_mock_api |
| MOCK_ACCESS_TOKEN  | mock_access_token_abc123      |
| MOCK_SHOP_ID       | 12345678                      |
