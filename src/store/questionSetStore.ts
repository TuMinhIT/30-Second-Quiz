import { create } from 'zustand';
import {
  createQuestionSet,
  deleteQuestionSet,
  getQuestionsBySetId,
  getQuestionSets,
  type CreateQuestionSetInput,
} from '@/services/questionService';
import type { Question, QuestionSet } from '@/types';

interface QuestionSetState {
  sets: QuestionSet[];
  currentQuestions: Question[];
  loading: boolean;
  error: string | null;
  fetchSets: (ownerId?: string) => Promise<void>;
  fetchQuestions: (setId: string) => Promise<Question[]>;
  addSet: (input: CreateQuestionSetInput) => Promise<string>;
  removeSet: (setId: string) => Promise<void>;
  clearError: () => void;
}

export const useQuestionSetStore = create<QuestionSetState>((set) => ({
  sets: [],
  currentQuestions: [],
  loading: false,
  error: null,

  fetchSets: async (ownerId) => {
    set({ loading: true, error: null });
    try {
      const sets = await getQuestionSets(ownerId);
      set({ sets, loading: false });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải danh sách bộ đề';
      set({ error: message, loading: false });
    }
  },

  fetchQuestions: async (setId) => {
    set({ loading: true, error: null });
    try {
      const questions = await getQuestionsBySetId(setId);
      set({ currentQuestions: questions, loading: false });
      return questions;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể tải câu hỏi';
      set({ error: message, loading: false });
      return [];
    }
  },

  addSet: async (input) => {
    set({ loading: true, error: null });
    try {
      const newId = await createQuestionSet(input);
      set({ loading: false });
      return newId;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể lưu bộ câu hỏi';
      set({ error: message, loading: false });
      throw err;
    }
  },

  removeSet: async (setId) => {
    set({ loading: true, error: null });
    try {
      await deleteQuestionSet(setId);
      set((state) => ({
        sets: state.sets.filter((s) => s.id !== setId),
        loading: false,
      }));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể xóa bộ câu hỏi';
      set({ error: message, loading: false });
    }
  },

  clearError: () => set({ error: null }),
}));
