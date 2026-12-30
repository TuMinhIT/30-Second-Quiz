import { create } from 'zustand';
import {
  getAuthErrorMessage,
  signInWithGoogle,
  signInWithUsername,
  signOutUser,
  signUpWithUsername,
  subscribeToAuthChanges,
} from '@/services/authService';
import type { UserProfile } from '@/types';

interface AuthState {
  user: UserProfile | null;
  initialized: boolean;
  loading: boolean;
  error: string | null;
  initAuthListener: () => () => void;
  loginWithUsername: (username: string, password: string) => Promise<void>;
  registerWithUsername: (username: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => {
  const runSignIn = async (
    signIn: () => Promise<UserProfile>,
    fallbackMessage: string
  ): Promise<void> => {
    set({ loading: true, error: null });
    try {
      const user = await signIn();
      set({ user, initialized: true, loading: false });
    } catch (err) {
      set({ error: getAuthErrorMessage(err, fallbackMessage), loading: false });
    }
  };

  return {
    user: null,
    initialized: false,
    loading: false,
    error: null,

    initAuthListener: () => {
      return subscribeToAuthChanges((user) => {
        set({ user, initialized: true, loading: false });
      });
    },

    loginWithUsername: (username, password) =>
      runSignIn(
        () => signInWithUsername(username, password),
        'Đăng nhập thất bại'
      ),

    registerWithUsername: (username, password) =>
      runSignIn(
        () => signUpWithUsername(username, password),
        'Tạo tài khoản thất bại'
      ),

    loginWithGoogle: () =>
      runSignIn(signInWithGoogle, 'Đăng nhập Google thất bại'),

    logout: async () => {
      set({ loading: true, error: null });
      try {
        await signOutUser();
        set({ user: null, loading: false });
      } catch (err) {
        set({
          error: getAuthErrorMessage(err, 'Đăng xuất thất bại'),
          loading: false,
        });
      }
    },

    clearError: () => set({ error: null }),
  };
});
