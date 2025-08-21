# THIÊN MUSIC (React + Tailwind + Node.js + SQLite)

## Chạy nhanh
```bash
# 1) Giải nén zip
cd thien-music

# 2) Cài dependencies (tự động cài FE/BE)
npm install

# 3) Chạy cả frontend và backend
npm run dev
# Frontend: http://localhost:5173
# Backend:  http://localhost:4000
```

## Tính năng
- Đăng ký / Đăng nhập (JWT, SQLite)
- Upload bài hát (audio) + ảnh bìa (cover)
- Phân loại theo thể loại (US-UK, K-POP, J-POP, Nhạc Việt, Remix)
- Yêu thích bài hát (favorites) theo user
- Player với avatar xoay khi phát (góc dưới trái)

## Ghi chú
- File media lưu trong `backend/uploads/`
- DB SQLite lưu trong `backend/data/thienmusic.db` (tự tạo khi chạy)
- Đổi JWT secret trong `backend/.env`