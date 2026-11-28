import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import type { UserProfile } from '@/types';

const googleProvider = new GoogleAuthProvider();
const LOCAL_USER_STORAGE_KEY = '30s_quiz_username_profile_v1';

export const ADMIN_EMAIL = 'vominhtu1212004@gmail.com';
const ADMIN_PASSWORD = '134679';
const ADMIN_UID = 'admin_vominhtu1212004';

export const isAdminUser = (user: UserProfile | null): boolean => {
  if (!user) return false;
  return (
    user.role === 'admin' ||
    user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
  );
};

export const normalizeUsernameToUid = (rawName: string): string => {
  const slug = rawName
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug ? `user_${slug}` : '';
};

export const getStoredUsernameProfile = (): UserProfile | null => {
  try {
    const raw = localStorage.getItem(LOCAL_USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (typeof parsed.uid === 'string' && parsed.uid.length > 0) {
      return {
        uid: parsed.uid,
        displayName: parsed.displayName ?? parsed.uid,
        email: parsed.email ?? null,
        photoURL: parsed.photoURL ?? null,
        role:
          parsed.role === 'admin' ||
          parsed.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
            ? 'admin'
            : 'user',
      };
    }
    return null;
  } catch {
    return null;
  }
};

const persistUserProfileToFirestore = async (
  profile: UserProfile
): Promise<void> => {
  try {
    await setDoc(
      doc(db, 'users', profile.uid),
      {
        displayName: profile.displayName ?? '',
        email: profile.email ?? '',
        photoURL: profile.photoURL ?? '',
        role: isAdminUser(profile) ? 'admin' : 'user',
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn('Could not sync user profile to Firestore:', err);
  }
};

export const mapFirebaseUser = (user: User): UserProfile => ({
  uid: user.uid,
  displayName: user.displayName,
  email: user.email,
  photoURL: user.photoURL,
  role:
    user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() ? 'admin' : 'user',
});

export const signInAsAdmin = async (
  email: string,
  password: string
): Promise<UserProfile> => {
  const normalizedEmail = email.trim().toLowerCase();
  if (
    normalizedEmail !== ADMIN_EMAIL.toLowerCase() ||
    password !== ADMIN_PASSWORD
  ) {
    throw new Error('Email hoặc mật khẩu Admin không chính xác.');
  }

  const profile: UserProfile = {
    uid: ADMIN_UID,
    displayName: 'Admin',
    email: ADMIN_EMAIL,
    photoURL: null,
    role: 'admin',
  };

  try {
    localStorage.setItem(LOCAL_USER_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }

  void persistUserProfileToFirestore(profile);
  return profile;
};

export const signInWithUsername = async (
  rawName: string
): Promise<UserProfile> => {
  const displayName = rawName.trim().replace(/\s+/g, ' ');
  const uid = normalizeUsernameToUid(displayName);

  if (displayName.length < 2 || uid.length < 'user_'.length + 2) {
    throw new Error('Tên người dùng cần ít nhất 2 ký tự chữ hoặc số.');
  }

  const profile: UserProfile = {
    uid,
    displayName,
    email: null,
    photoURL: null,
  };

  try {
    localStorage.setItem(LOCAL_USER_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }

  void persistUserProfileToFirestore(profile);
  return profile;
};

export const signInWithGoogle = async (): Promise<UserProfile> => {
  const result = await signInWithPopup(auth, googleProvider);
  const profile = mapFirebaseUser(result.user);

  try {
    localStorage.removeItem(LOCAL_USER_STORAGE_KEY);
  } catch {
    // ignore
  }

  await persistUserProfileToFirestore(profile);
  return profile;
};

export const signOutUser = async (): Promise<void> => {
  try {
    localStorage.removeItem(LOCAL_USER_STORAGE_KEY);
  } catch {
    // ignore
  }
  if (auth.currentUser) {
    await signOut(auth);
  }
};

export const subscribeToAuthChanges = (
  callback: (user: UserProfile | null) => void
): Unsubscribe => {
  const stored = getStoredUsernameProfile();
  if (stored) {
    callback(stored);
  }

  return onAuthStateChanged(auth, (firebaseUser) => {
    if (firebaseUser) {
      callback(mapFirebaseUser(firebaseUser));
      return;
    }
    callback(getStoredUsernameProfile());
  });
};
