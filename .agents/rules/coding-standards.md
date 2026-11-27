# Coding Standards — 30-Second Quiz

Các quy tắc này áp dụng cho toàn bộ dự án và luôn được thực thi.

## TypeScript

- **Strict mode bắt buộc**: `"strict": true` trong tsconfig — KHÔNG tắt
- **Không dùng `any`**: Dùng `unknown` nếu không biết type, sau đó type guard
- **Explicit return types**: Luôn khai báo return type cho functions trong `services/` và `utils/`
- **Barrel exports**: Mỗi thư mục có `index.ts` re-export

## React

- **Hooks rules**: Không gọi hook trong loop, condition, hoặc nested function
- **Memoization**: Dùng `useMemo`/`useCallback` chỉ khi có performance issue thực sự
- **Error boundaries**: Bắt buộc wrap `<QuizPage>` và `<UploadPage>` với ErrorBoundary
- **Loading states**: Mọi async operation đều cần loading + error state

## Naming Conventions

| Loại | Convention | Ví dụ |
|------|-----------|-------|
| Component | PascalCase | `QuizTimer.tsx` |
| Hook | camelCase prefix `use` | `useQuizSession.ts` |
| Service | camelCase suffix `Service` | `questionService.ts` |
| Store | camelCase suffix `Store` | `quizStore.ts` |
| Constant | SCREAMING_SNAKE_CASE | `MAX_QUESTION_TIME = 30` |
| Type/Interface | PascalCase | `QuizSession`, `Question` |

## File Structure Rules

- Mỗi component có 1 file `.tsx` — KHÔNG nhét nhiều components vào 1 file
- Test file đặt cùng thư mục với file được test: `Component.test.tsx`
- Assets (ảnh, fonts) đặt trong `public/` hoặc `src/assets/`

## Firebase Rules

- Luôn dùng **modular SDK** (firebase v9+) — không dùng compat
- Mọi Firestore write đều có `serverTimestamp()` cho timestamp fields
- Không expose security rules lỗi — test rules trước khi deploy
- Batch writes khi insert nhiều documents (> 5)

## Git

- Conventional Commits: `feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `style:`, `test:`
- Không commit: `.env`, `.env.local`, `dist/`, `node_modules/`
- PR title phải theo conventional commits format
