---
name: deploy
description: >-
  Use this skill when building and deploying the 30-Second Quiz app to Firebase
  Hosting, or when setting up CI/CD with GitHub Actions for automatic deployment.
---

# Deploy Skill — Firebase Hosting

Hướng dẫn build và deploy 30-Second Quiz lên Firebase Hosting.

---

## 1. Điều Kiện Tiên Quyết

- [ ] Firebase CLI đã cài: `npm install -D firebase-tools`
- [ ] Đã login: `npx firebase login`
- [ ] `.firebaserc` đã có project ID đúng
- [ ] `firebase.json` đã cấu hình đúng

---

## 2. File Config Firebase

### `firebase.json`
```json
{
  "hosting": {
    "public": "dist",
    "ignore": ["firebase.json", "**/.*", "**/node_modules/**"],
    "rewrites": [
      { "source": "**", "destination": "/index.html" }
    ],
    "headers": [
      {
        "source": "**/*.@(js|css)",
        "headers": [{ "key": "Cache-Control", "value": "max-age=31536000" }]
      }
    ]
  },
  "firestore": {
    "rules": "firestore.rules",
    "indexes": "firestore.indexes.json"
  }
}
```

### `.firebaserc`
```json
{
  "projects": {
    "default": "<your-firebase-project-id>"
  }
}
```

---

## 3. Build & Deploy

```bash
# Build production
pnpm build

# Deploy tất cả (hosting + firestore rules)
npx firebase deploy

# Chỉ deploy hosting
npx firebase deploy --only hosting

# Chỉ deploy firestore rules
npx firebase deploy --only firestore:rules

# Preview trước khi deploy (tạo preview channel)
npx firebase hosting:channel:deploy preview --expires 1d
```

---

## 4. Biến Môi Trường Production

Vite đọc `.env.production` khi build:
```env
# .env.production (commit được vì không có secret thật)
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

> **Lưu ý**: Firebase API key an toàn để commit công khai — nó chỉ là client identifier, bảo mật thực sự qua Firestore Security Rules.

---

## 5. GitHub Actions CI/CD (Tùy Chọn)

```yaml
# .github/workflows/deploy.yml
name: Deploy to Firebase Hosting

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
        with: { version: 8 }
      - uses: actions/setup-node@v4
        with: { node-version: '20', cache: 'pnpm' }
      - run: pnpm install --frozen-lockfile
      - run: pnpm build
        env:
          VITE_FIREBASE_API_KEY: ${{ secrets.VITE_FIREBASE_API_KEY }}
          VITE_FIREBASE_AUTH_DOMAIN: ${{ secrets.VITE_FIREBASE_AUTH_DOMAIN }}
          VITE_FIREBASE_PROJECT_ID: ${{ secrets.VITE_FIREBASE_PROJECT_ID }}
          VITE_FIREBASE_STORAGE_BUCKET: ${{ secrets.VITE_FIREBASE_STORAGE_BUCKET }}
          VITE_FIREBASE_MESSAGING_SENDER_ID: ${{ secrets.VITE_FIREBASE_MESSAGING_SENDER_ID }}
          VITE_FIREBASE_APP_ID: ${{ secrets.VITE_FIREBASE_APP_ID }}
      - uses: FirebaseExtended/action-hosting-deploy@v0
        with:
          repoToken: ${{ secrets.GITHUB_TOKEN }}
          firebaseServiceAccount: ${{ secrets.FIREBASE_SERVICE_ACCOUNT }}
          channelId: live
          projectId: ${{ secrets.VITE_FIREBASE_PROJECT_ID }}
```

---

## 6. Validation Checklist

- [ ] `pnpm build` không có lỗi
- [ ] `dist/` chứa `index.html` và assets
- [ ] `npx firebase deploy --only hosting` thành công
- [ ] Mở URL `https://<project>.web.app` trên trình duyệt
- [ ] Đăng nhập Google hoạt động trên domain production
- [ ] Firestore rules đã deploy
