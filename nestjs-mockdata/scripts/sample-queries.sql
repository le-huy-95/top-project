-- Các câu truy vấn mẫu cho database datamock (PostgreSQL Docker)
-- Mở file này trong DBeaver, chọn từng câu rồi nhấn Ctrl+Enter để chạy.

-- 1. Đếm tổng số hội thoại và tin nhắn
SELECT
  (SELECT COUNT(*) FROM conversations) AS total_conversations,
  (SELECT COUNT(*) FROM messages)      AS total_messages;

-- 2. Danh sách hội thoại, sắp xếp theo tin nhắn mới nhất
SELECT
  conversation_id,
  to_id,
  unread_count,
  last_message_content,
  to_timestamp(last_message_timestamp) AS last_message_at
FROM conversations
ORDER BY last_message_timestamp DESC;

-- 3. Toàn bộ tin nhắn trong một hội thoại cụ thể (cũ -> mới)
SELECT
  message_id,
  from_id,
  to_id,
  message_type,
  content,
  to_timestamp(timestamp) AS sent_at
FROM messages
WHERE conversation_id = 'conv_001'
ORDER BY timestamp ASC;

-- 4. Thống kê số tin nhắn theo loại (message_type)
SELECT message_type, COUNT(*) AS so_luong
FROM messages
GROUP BY message_type
ORDER BY so_luong DESC;

-- 5. Tổng số tin nhắn chưa đọc của shop
SELECT SUM(unread_count) AS tong_chua_doc
FROM conversations;

-- 6. Join: mỗi hội thoại kèm số tin nhắn thực tế trong bảng messages
SELECT
  c.conversation_id,
  c.to_id,
  c.unread_count,
  COUNT(m.id) AS so_tin_nhan
FROM conversations c
LEFT JOIN messages m ON m.conversation_id = c.conversation_id
GROUP BY c.conversation_id, c.to_id, c.unread_count
ORDER BY c.conversation_id;
