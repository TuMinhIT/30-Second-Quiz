# 🎯 30-Second Quiz

> Hệ thống ôn tập trắc nghiệm từ file Word — React + TypeScript + Firebase

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://typescriptlang.org/)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore-FFCA28?logo=firebase)](https://firebase.google.com/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3-06B6D4?logo=tailwindcss)](https://tailwindcss.com/)

---

## 📌 Mô Tả

**30-Second Quiz** cho phép người dùng:
- 📂 Upload file Word (`.docx`) chứa bộ câu hỏi trắc nghiệm
- 🔍 Tự động parse & lưu ngân hàng câu hỏi
- 🎮 Làm bài quiz với bộ đếm ngược 30 giây mỗi câu
- 📊 Xem thống kê tiến độ ôn tập
- 🔁 Xem lại câu sai và giải thích
- ☁️ Đồng bộ dữ liệu qua Firebase (nhiều thiết bị)

---

## 🛠️ Tech Stack

| Lớp | Công nghệ |
|-----|-----------|
| UI Framework | React 18 + TypeScript |
| Build Tool | Vite 5 |
| Styling | Tailwind CSS 3 |
| State Management | Zustand |
| Routing | React Router v6 |
| Word Parser | mammoth.js |
| Database | Firebase Firestore |
| Auth | Firebase Authentication |
| Hosting | Firebase Hosting |
| Charts | Recharts |

---

## 📁 Cấu Trúc Dự Án

```
30-Second-Quiz/
├── .agents/                    # Cấu hình Agent & Skills (Antigravity)
│   ├── skills/
│   │   ├── firebase-quiz/      # Skill: Firebase & Quiz setup
│   │   ├── docx-parser/        # Skill: Parse file Word
│   │   └── deploy/             # Skill: Deploy lên Firebase Hosting
│   └── rules/
│       └── coding-standards.md # Quy tắc code dự án
├── public/
├── src/
│   ├── components/             # UI Components tái sử dụng
│   │   ├── ui/                 # Base components (Button, Input, Card...)
│   │   ├── quiz/               # Quiz-specific components
│   │   └── layout/             # Layout components
│   ├── pages/                  # Các trang chính
│   │   ├── HomePage.tsx
│   │   ├── UploadPage.tsx
│   │   ├── QuizPage.tsx
│   │   ├── ResultPage.tsx
│   │   ├── HistoryPage.tsx
│   │   └── DashboardPage.tsx
│   ├── hooks/                  # Custom React hooks
│   ├── store/                  # Zustand stores
│   ├── services/               # Firebase & business logic
│   │   ├── firebase.ts         # Firebase config & init
│   │   ├── authService.ts      # Authentication
│   │   ├── questionService.ts  # CRUD câu hỏi
│   │   └── quizService.ts      # Logic quiz & lịch sử
│   ├── utils/                  # Helpers
│   │   └── docxParser.ts       # Parse file .docx
│   ├── types/                  # TypeScript interfaces
│   │   └── index.ts
│   └── main.tsx
├── AGENTS.md                   # Hướng dẫn cho AI Agent
├── .env.example                # Template biến môi trường
├── firebase.json               # Firebase config
├── .firebaserc                 # Firebase project
├── vite.config.ts
├── tailwind.config.ts
├── tsconfig.json
└── package.json
```

---

## 🚀 Bắt Đầu

### 1. Yêu Cầu

- Node.js >= 18
- npm >= 9
- Tài khoản Firebase (free)

### 2. Cài Đặt

```bash
# Clone & cài dependencies
cd 30-Second-Quiz
npm install

# Copy env template
cp .env.example .env.local
# → Điền Firebase config vào .env.local
```

### 3. Cấu Hình Firebase

1. Tạo project tại [console.firebase.google.com](https://console.firebase.google.com)
2. Bật **Firestore Database** (chọn mode `production`)
3. Bật **Authentication** → provider **Google** và **Email/Password** (dùng cho đăng nhập bằng tên + mật khẩu)
4. Copy config vào `.env.local`
5. Đặt email admin ở **cả hai** nơi: `isAdmin()` trong `firestore.rules` và `ADMIN_EMAIL` trong `src/services/authService.ts`. Admin đăng nhập bằng Google
6. Deploy rules: `npx firebase-tools deploy --only firestore:rules` (CI chỉ deploy hosting, không deploy rules)

### 4. Chạy Dev Server

```bash
npm run dev
# → http://localhost:5173
```

### 5. Deploy

```bash
npm run build
firebase deploy
```

---

## 📄 Định Dạng File Word Chuẩn

Để parser hoạt động chính xác, file `.docx` cần theo cấu trúc:

```
Câu 1: Nội dung câu hỏi đặt ở đây?
A. Đáp án A
B. Đáp án B
C. Đáp án C
D. Đáp án D
Đáp án: A

Câu 2: Câu hỏi tiếp theo?
...
```

**Hỗ trợ cả dạng:**
- `Câu 1:` / `Câu 1.` / `1.` / `1)`
- `A.` / `A)` / `a.` / `a)`
- `Đáp án:` / `ĐÁP ÁN:` / `Answer:`

---

## 🗺️ Lộ Trình

- [x] Phân tích & setup dự án
- [ ] Khởi tạo Vite + React + TypeScript
- [ ] Cài đặt & cấu hình Firebase
- [ ] Parse file Word (mammoth.js)
- [ ] UI Upload & Preview câu hỏi
- [ ] Quiz Engine (timer 30s)
- [ ] Lưu lịch sử & thống kê
- [ ] Firebase Auth (Google login)
- [ ] Sync Firestore
- [ ] Deploy Firebase Hosting

---

## 📝 License

MIT
