import { FirebaseError } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Unsubscribe,
  type User,
} from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import type { UserProfile } from '@/types';

const googleProvider = new GoogleAuthProvider();

// Bản cũ lưu hồ sơ (kể cả quyền admin) ở đây; nay chỉ còn dùng để dọn dẹp.
const LEGACY_USER_STORAGE_KEY = '30s_quiz_username_profile_v1';

// Firebase Auth cần email, nên tên người dùng được ánh xạ sang tên miền dành riêng
// (RFC 2606) không ai sở hữu.
const USERNAME_EMAIL_DOMAIN = '@users.example.com';

// Phải khớp với isAdmin() trong firestore.rules — rules mới là nơi thực sự chặn quyền.
const ADMIN_EMAIL = 'vominhtu1212004@gmail.com';

const MIN_USERNAME_LENGTH = 2;
const MAX_USERNAME_LENGTH = 60;
export const MIN_PASSWORD_LENGTH = 8;

const AUTH_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  'auth/invalid-credential': 'Tên người dùng hoặc mật khẩu không đúng.',
  'auth/user-not-found': 'Tên người dùng hoặc mật khẩu không đúng.',
  'auth/wrong-password': 'Tên người dùng hoặc mật khẩu không đúng.',
  'auth/email-already-in-use':
    'Tên này đã có người dùng. Hãy chọn tên khác hoặc đăng nhập.',
  'auth/weak-password': 'Mật khẩu quá yếu, hãy chọn mật khẩu dài hơn.',
  'auth/too-many-requests':
    'Bạn đã thử quá nhiều lần. Hãy đợi vài phút rồi thử lại.',
  'auth/network-request-failed':
    'Không kết nối được máy chủ. Hãy kiểm tra mạng rồi thử lại.',
  'auth/operation-not-allowed':
    'Kiểu đăng nhập này chưa được bật trong Firebase Console.',
  'auth/popup-closed-by-user': 'Bạn đã đóng cửa sổ đăng nhập Google.',
  'auth/popup-blocked':
    'Trình duyệt đã chặn cửa sổ đăng nhập Google. Hãy cho phép popup rồi thử lại.',
};

export const getAuthErrorMessage = (err: unknown, fallback: string): string => {
  if (err instanceof FirebaseError) {
    return AUTH_ERROR_MESSAGES[err.code] ?? fallback;
  }
  return err instanceof Error ? err.message : fallback;
};

export const isAdminUser = (user: UserProfile | null): boolean =>
  user?.role === 'admin';

/** Tài khoản tạo trước khi chuyển sang Firebase Auth (UID suy ra từ tên). */
export const isLegacyUid = (uid: string): boolean =>
  uid === 'guest' || uid.startsWith('user_') || uid.startsWith('admin_');

const normalizeDisplayName = (rawName: string): string =>
  rawName.trim().replace(/\s+/g, ' ');

const usernameToEmail = (displayName: string): string => {
  const slug = displayName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (slug.length < MIN_USERNAME_LENGTH || slug.length > MAX_USERNAME_LENGTH) {
    throw new Error(
      `Tên người dùng cần từ ${MIN_USERNAME_LENGTH} đến ${MAX_USERNAME_LENGTH} ký tự chữ hoặc số.`
    );
  }
  return `${slug}${USERNAME_EMAIL_DOMAIN}`;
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

const mapFirebaseUser = (user: User): UserProfile => ({
  uid: user.uid,
  displayName: user.displayName,
  email: user.email?.endsWith(USERNAME_EMAIL_DOMAIN) ? null : user.email,
  photoURL: user.photoURL,
  role:
    user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
      ? 'admin'
      : 'user',
});

export const signUpWithUsername = async (
  rawName: string,
  password: string
): Promise<UserProfile> => {
  const displayName = normalizeDisplayName(rawName);
  const email = usernameToEmail(displayName);
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`);
  }

  const { user } = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(user, { displayName });

  const profile: UserProfile = { ...mapFirebaseUser(user), displayName };
  void persistUserProfileToFirestore(profile);
  return profile;
};

export const signInWithUsername = async (
  rawName: string,
  password: string
): Promise<UserProfile> => {
  const email = usernameToEmail(normalizeDisplayName(rawName));
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  const profile = mapFirebaseUser(user);
  void persistUserProfileToFirestore(profile);
  return profile;
};

export const signInWithGoogle = async (): Promise<UserProfile> => {
  const { user } = await signInWithPopup(auth, googleProvider);
  const profile = mapFirebaseUser(user);
  void persistUserProfileToFirestore(profile);
  return profile;
};

export const signOutUser = async (): Promise<void> => {
  await signOut(auth);
};

export const subscribeToAuthChanges = (
  callback: (user: UserProfile | null) => void
): Unsubscribe => {
  try {
    localStorage.removeItem(LEGACY_USER_STORAGE_KEY);
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }

  return onAuthStateChanged(auth, (firebaseUser) => {
    callback(firebaseUser ? mapFirebaseUser(firebaseUser) : null);
  });
};
