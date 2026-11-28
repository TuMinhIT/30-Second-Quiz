import { create } from 'zustand';
import {
  addQuestionsToSet,
  createQuestionSet,
  deleteQuestionFromSet,
  deleteQuestionSet,
  getQuestionsBySetId,
  getQuestionSets,
  updateQuestionInSet,
  updateQuestionSetMeta,
  type CreateQuestionSetInput,
  type UpdateQuestionInput,
} from '@/services/questionService';
import type { Question, QuestionSet } from '@/types';

interface QuestionSetState {
  sets: QuestionSet[];
  currentQuestions: Question[];
  loading: boolean;
  error: string | null;
  fetchSets: (ownerId?: string) => Promise<void>;
  fetchQuestions: (
    setId: string,
    expectedUpdatedAtMs?: number
  ) => Promise<Question[]>;
  addSet: (input: CreateQuestionSetInput) => Promise<string>;
  removeSet: (setId: string) => Promise<void>;
  updateQuestion: (
    setId: string,
    questionId: string,
    updates: UpdateQuestionInput
  ) => Promise<void>;
  deleteQuestion: (setId: string, questionId: string) => Promise<void>;
  appendQuestions: (
    setId: string,
    questions: Omit<Question, 'id' | 'createdAt'>[]
  ) => Promise<void>;
  updateSetMeta: (
    setId: string,
    updates: { name: string; description?: string }
  ) => Promise<void>;
  clearError: () => void;
}

export const useQuestionSetStore = create<QuestionSetState>((set, get) => ({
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

  fetchQuestions: async (setId, expectedUpdatedAtMs) => {
    set({ loading: true, error: null });
    try {
      const questions = await getQuestionsBySetId(setId, expectedUpdatedAtMs);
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

  updateQuestion: async (setId, questionId, updates) => {
    set({ error: null });
    try {
      await updateQuestionInSet(setId, questionId, updates);
      set((state) => ({
        currentQuestions: state.currentQuestions.map((q) => {
          if (q.id !== questionId) return q;
          return {
            ...q,
            ...(updates.content !== undefined
              ? { content: updates.content.trim() }
              : {}),
            ...(updates.options !== undefined
              ? {
                  options: updates.options.map((o) => ({
                    label: o.label,
                    text: o.text.trim(),
                  })),
                }
              : {}),
            ...(updates.correctAnswer !== undefined
              ? { correctAnswer: updates.correctAnswer }
              : {}),
            ...(updates.explanation !== undefined
              ? { explanation: updates.explanation.trim() || undefined }
              : {}),
          };
        }),
      }));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể cập nhật câu hỏi';
      set({ error: message });
      throw err;
    }
  },

  deleteQuestion: async (setId, questionId) => {
    set({ error: null });
    const nextTotal = Math.max(0, get().currentQuestions.length - 1);
    try {
      await deleteQuestionFromSet(setId, questionId, nextTotal);
      set((state) => ({
        currentQuestions: state.currentQuestions.filter(
          (q) => q.id !== questionId
        ),
        sets: state.sets.map((s) =>
          s.id === setId ? { ...s, totalQuestions: nextTotal } : s
        ),
      }));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể xóa câu hỏi';
      set({ error: message });
      throw err;
    }
  },

  appendQuestions: async (setId, questions) => {
    if (questions.length === 0) return;
    set({ loading: true, error: null });
    const current = get().currentQuestions;
    const maxOrder = current.reduce((max, q) => Math.max(max, q.order), -1);
    const startOrder = maxOrder + 1;

    try {
      const added = await addQuestionsToSet(setId, questions, startOrder);
      set((state) => {
        const nextTotal = state.currentQuestions.length + added.length;
        return {
          currentQuestions: [...state.currentQuestions, ...added],
          sets: state.sets.map((s) =>
            s.id === setId ? { ...s, totalQuestions: nextTotal } : s
          ),
          loading: false,
        };
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể thêm câu hỏi mới';
      set({ error: message, loading: false });
      throw err;
    }
  },

  updateSetMeta: async (setId, updates) => {
    set({ error: null });
    try {
      await updateQuestionSetMeta(setId, updates);
      set((state) => ({
        sets: state.sets.map((s) =>
          s.id === setId
            ? {
                ...s,
                name: updates.name.trim(),
                description: updates.description?.trim() || undefined,
              }
            : s
        ),
      }));
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể cập nhật thông tin bộ đề';
      set({ error: message });
      throw err;
    }
  },

  clearError: () => set({ error: null }),
}));
