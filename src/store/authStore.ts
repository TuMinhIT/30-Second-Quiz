import { create } from 'zustand';
import {
  signInAsAdmin,
  signInWithGoogle,
  signInWithUsername,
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
  loginWithUsername: (username: string) => Promise<void>;
  loginAsAdmin: (email: string, password: string) => Promise<void>;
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

  loginWithUsername: async (username: string) => {
    set({ loading: true, error: null });
    try {
      const user = await signInWithUsername(username);
      set({ user, initialized: true, loading: false });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Đăng nhập thất bại';
      set({ error: message, loading: false });
    }
  },

  loginAsAdmin: async (email: string, password: string) => {
    set({ loading: true, error: null });
    try {
      const user = await signInAsAdmin(email, password);
      set({ user, initialized: true, loading: false });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Đăng nhập Admin thất bại';
      set({ error: message, loading: false });
    }
  },

  loginWithGoogle: async () => {
    set({ loading: true, error: null });
    try {
      const user = await signInWithGoogle();
      set({ user, initialized: true, loading: false });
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
      const message =
        err instanceof Error ? err.message : 'Đăng xuất thất bại';
      set({ error: message, loading: false });
    }
  },

  clearError: () => set({ error: null }),
}));
