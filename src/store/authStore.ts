import { create } from 'zustand';
import {
  signInWithGoogle,
  signOutUser,
  subscribeToAuthChanges,
} from '@/services/authService';
import type { UserProfile } from '@/types';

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
  user: null,
  initialized: false,
  loading: false,
  error: null,

  initAuthListener: () => {
    return subscribeToAuthChanges((user) => {
      set({ user, initialized: true, loading: false });
    });
  },

  loginWithGoogle: async () => {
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
