---
name: firebase-quiz
description: >-
  Use this skill when setting up Firebase for the 30-Second Quiz project,
  including Firestore database schema, Security Rules, Firebase Authentication
  (Google provider), or when troubleshooting Firebase-related issues.
---

# Firebase Quiz Setup Skill

Hướng dẫn setup và làm việc với Firebase trong dự án 30-Second Quiz.

---

## 1. Khởi Tạo Firebase Project

### Cài Firebase CLI
```bash
npm install -D firebase-tools
```

### Login & Init
```bash
npx firebase login
npx firebase init
# Chọn: Firestore, Hosting, Authentication (nếu có)
# Hosting public dir: dist
# Single-page app: Yes
# Rewrite to index.html: Yes
```

---

## 2. Cấu Hình Environment Variables

File `.env.local` (KHÔNG commit):
```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_STORAGE_BUCKET=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
```

Khởi tạo Firebase (`src/services/firebase.ts`):
```typescript
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
```

---

## 3. Firestore Security Rules

> `firestore.rules` ở thư mục gốc là bản chuẩn. Đoạn dưới chỉ là ví dụ ban đầu, KHÔNG chép đè.

File `firestore.rules`:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // Users: chỉ đọc/ghi profile của chính mình
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }

    // Question Sets: owner full access, others read-only
    match /questionSets/{setId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update, delete: if request.auth != null
        && resource.data.ownerId == request.auth.uid;

      // Questions subcollection
      match /questions/{questionId} {
        allow read: if request.auth != null;
        allow write: if request.auth != null
          && get(/databases/$(database)/documents/questionSets/$(setId)).data.ownerId == request.auth.uid;
      }
    }

    // Quiz Sessions: chỉ đọc/ghi của chính mình
    match /quizSessions/{sessionId} {
      allow read, write: if request.auth != null
        && resource.data.userId == request.auth.uid;
      allow create: if request.auth != null
        && request.resource.data.userId == request.auth.uid;
    }
  }
}
```

---

## 4. Firestore Indexes

File `firestore.indexes.json`:
```json
{
  "indexes": [
    {
      "collectionGroup": "quizSessions",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "userId", "order": "ASCENDING" },
        { "fieldPath": "completedAt", "order": "DESCENDING" }
      ]
    },
    {
      "collectionGroup": "questionSets",
      "queryScope": "COLLECTION",
      "fields": [
        { "fieldPath": "ownerId", "order": "ASCENDING" },
        { "fieldPath": "updatedAt", "order": "DESCENDING" }
      ]
    }
  ],
  "fieldOverrides": []
}
```

---

## 5. Authentication — Google Provider

```typescript
// src/services/authService.ts
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';

const googleProvider = new GoogleAuthProvider();

export const signInWithGoogle = async () => {
  const result = await signInWithPopup(auth, googleProvider);
  const user = result.user;
  // Tạo/cập nhật user document
  await setDoc(doc(db, 'users', user.uid), {
    displayName: user.displayName,
    email: user.email,
    photoURL: user.photoURL,
    updatedAt: serverTimestamp(),
  }, { merge: true });
  return user;
};

export const signOutUser = () => signOut(auth);
```

---

## 6. Validation Checklist

Sau khi setup xong, kiểm tra:
- [ ] `pnpm dev` chạy không lỗi
- [ ] Console không có lỗi Firebase config
- [ ] Sign in Google popup hoạt động
- [ ] Firestore rules đã deploy: `npx firebase deploy --only firestore:rules`
- [ ] `.env.local` không bị commit vào git
