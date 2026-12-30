# 🤖 Agent Guidelines — 30-Second Quiz

Tài liệu này định nghĩa các quy tắc và context để AI Agent hiểu rõ dự án và hỗ trợ hiệu quả.

---

## 📌 Mô Tả Dự Án

**30-Second Quiz** là ứng dụng web React + TypeScript cho phép:
1. Upload file Word (`.docx`) chứa câu hỏi trắc nghiệm
2. Parse tự động thành ngân hàng câu hỏi
3. Làm quiz với bộ đếm 30 giây/câu
4. Lưu lịch sử & thống kê qua Firebase Firestore
5. Đăng nhập Google hoặc tên + mật khẩu qua Firebase Auth

---

## 🛠️ Tech Stack (Bắt Buộc Dùng)

- **Framework**: React 18 + TypeScript (strict mode)
- **Build**: Vite 5
- **Styling**: Tailwind CSS 3 — KHÔNG dùng CSS modules hay styled-components
- **State**: Zustand — KHÔNG dùng Redux hay Context API cho global state
- **Routing**: React Router v6 (data router pattern)
- **Firebase**: SDK v9+ (modular, tree-shakable) — KHÔNG dùng SDK v8 compat
- **Package manager**: npm — KHÔNG dùng pnpm hay yarn

---

## 📐 Quy Tắc Code

### TypeScript
- Luôn khai báo kiểu rõ ràng, KHÔNG dùng `any`
- Interface cho object types, type alias cho union/intersection
- Dùng `const` assertions khi cần (`as const`)
- Tất cả props component phải có interface riêng

### React
- Functional components ONLY — KHÔNG class components
- Custom hooks cho logic có state phức tạp (prefix `use`)
- Tên component: PascalCase; tên file: PascalCase.tsx
- Tên hook: camelCase; tên file: camelCase.ts

### Firebase (Modular SDK v9+)
```typescript
// ✅ ĐÚNG — modular import
import { getFirestore, collection, getDocs } from 'firebase/firestore';

// ❌ SAI — compat import
import firebase from 'firebase/app';
firebase.firestore().collection(...)
```

### Cấu Trúc File Services
```typescript
// src/services/questionService.ts — pattern chuẩn
export const addQuestion = async (q: Question): Promise<string> => { ... }
export const getQuestions = async (setId: string): Promise<Question[]> => { ... }
export const deleteQuestion = async (id: string): Promise<void> => { ... }
```

### Tailwind
- Mobile-first: mặc định mobile, breakpoint `md:` cho desktop
- KHÔNG inline style trừ khi dynamic value không thể dùng Tailwind
- Nhóm class theo: layout → spacing → sizing → color → typography → effects

---

## 📁 Cấu Trúc Thư Mục (Tuân Thủ Nghiêm Ngặt)

```
src/
├── components/
│   ├── ui/          # Dumb/presentational components
│   ├── quiz/        # Quiz domain components
│   └── layout/      # Layout wrappers
├── pages/           # Route-level components
├── hooks/           # Custom hooks
├── store/           # Zustand stores (1 file = 1 domain)
├── services/        # Firebase & external API calls
├── utils/           # Pure helper functions
└── types/           # TypeScript types/interfaces (index.ts)
```

---

## 🔥 Firebase Firestore — Schema

```
users/{userId}
  - displayName: string
  - email: string
  - createdAt: Timestamp

questionSets/{setId}
  - name: string
  - description: string
  - ownerId: string
  - totalQuestions: number
  - createdAt: Timestamp
  - updatedAt: Timestamp

questionSets/{setId}/questions/{questionId}
  - content: string
  - options: { label: string; text: string }[]
  - correctAnswer: string        // "A" | "B" | "C" | "D"
  - explanation: string
  - category: string
  - order: number

quizSessions/{sessionId}
  - userId: string
  - setId: string
  - score: number
  - totalQuestions: number
  - duration: number             // seconds
  - answers: { questionId: string; answer: string; correct: boolean; timeSpent: number }[]
  - completedAt: Timestamp
```

---

## 🌿 Quy Tắc Git

- Branch: `feature/<tính-năng>`, `fix/<bug>`, `chore/<task>`
- Commit: conventional commits — `feat:`, `fix:`, `chore:`, `docs:`, `style:`, `refactor:`
- Mỗi commit là 1 đơn vị logic hoàn chỉnh
- KHÔNG commit file `.env`, `node_modules`, build artifacts

---

## ⚠️ Những Điều Agent KHÔNG Được Làm

1. KHÔNG tự ý đổi tech stack (đặc biệt không đổi từ Tailwind → CSS khác)
2. KHÔNG dùng Firebase SDK v8 compat layer
3. KHÔNG tạo file `.env` thật — chỉ tạo `.env.example`
4. KHÔNG commit secret/API key
5. KHÔNG dùng `any` trong TypeScript
6. KHÔNG xóa file `.docx` gốc trong thư mục dự án

---

## 🧩 Skills Có Sẵn

Xem thư mục `.agents/skills/` cho các hướng dẫn chuyên biệt:
- `firebase-quiz` — Setup Firebase, Firestore rules, Auth
- `docx-parser` — Parse file Word với mammoth.js
- `deploy` — Build & deploy lên Firebase Hosting
