import { create } from 'zustand';
import {
  signInWithGoogle,
  signOutUser,
  subscribeToAuthChanges,
} from '@/services/authService';
import type { UserProfile } from '@/types';

/** Tạm thời tắt đăng nhập để bất cứ ai có link đều dùng được */
export const AUTH_DISABLED = true;

const GUEST_USER: UserProfile = {
  uid: 'guest',
  displayName: 'Khách',
  email: null,
  photoURL: null,
};

interface AuthState {
  user: UserProfile | null;
  initialized: boolean;
  loading: boolean;
  error: string | null;
  initAuthListener: () => () => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: AUTH_DISABLED ? GUEST_USER : null,
  initialized: AUTH_DISABLED,
  loading: false,
  error: null,

  initAuthListener: () => {
    if (AUTH_DISABLED) {
      set({ user: GUEST_USER, initialized: true, loading: false });
      return () => {};
    }
    return subscribeToAuthChanges((user) => {
      set({ user, initialized: true, loading: false });
    });
  },

  loginWithGoogle: async () => {
    if (AUTH_DISABLED) return;
    set({ loading: true, error: null });
    try {
      const user = await signInWithGoogle();
      set({ user, loading: false });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Đăng nhập Google thất bại';
      set({ error: message, loading: false });
    }
  },

  logout: async () => {
    if (AUTH_DISABLED) return;
    set({ loading: true, error: null });
    try {
      await signOutUser();
      set({ user: null, loading: false });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Đăng xuất thất bại';
      set({ error: message, loading: false });
    }
  },

  clearError: () => set({ error: null }),
}));
