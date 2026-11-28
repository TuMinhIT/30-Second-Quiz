import { create } from 'zustand';
import { shuffleArray } from '@/utils/shuffle';
import type {
  Question,
  QuestionOption,
  QuizAnswer,
  QuizConfig,
  QuizMode,
} from '@/types';

export const DEFAULT_TIME_PER_QUESTION = 30;
const QUIZ_DRAFT_PREFIX = '30s_quiz_draft_v1_';

export interface SavedQuizDraft {
  userId: string;
  setId: string;
  setName: string;
  mode: QuizMode;
  questions: Omit<Question, 'createdAt'>[];
  currentIndex: number;
  answers: QuizAnswer[];
  timePerQuestion: number;
  savedAt: number;
}

const getDraftStorageKey = (userId: string): string =>
  `${QUIZ_DRAFT_PREFIX}${userId}`;

export const getSavedQuizDraft = (userId: string): SavedQuizDraft | null => {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(getDraftStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedQuizDraft>;
    if (
      typeof parsed.setId === 'string' &&
      Array.isArray(parsed.questions) &&
      parsed.questions.length > 0 &&
      Array.isArray(parsed.answers) &&
      typeof parsed.currentIndex === 'number'
    ) {
      return {
        userId,
        setId: parsed.setId,
        setName: String(parsed.setName ?? ''),
        mode: parsed.mode === 'practice' ? 'practice' : 'exam',
        questions: parsed.questions,
        currentIndex: parsed.currentIndex,
        answers: parsed.answers,
        timePerQuestion: Number(
          parsed.timePerQuestion ?? DEFAULT_TIME_PER_QUESTION
        ),
        savedAt: Number(parsed.savedAt ?? Date.now()),
      };
    }
    return null;
  } catch {
    return null;
  }
};

export const clearSavedQuizDraft = (userId: string): void => {
  if (!userId) return;
  try {
    localStorage.removeItem(getDraftStorageKey(userId));
  } catch {
    // ignore
  }
};

const persistQuizDraft = (
  draft: Omit<SavedQuizDraft, 'questions'> & { questions: readonly Question[] }
): void => {
  if (!draft.userId) return;
  try {
    const sanitized: SavedQuizDraft = {
      ...draft,
      questions: draft.questions.map(({ createdAt: _ignored, ...rest }) => rest),
    };
    localStorage.setItem(
      getDraftStorageKey(draft.userId),
      JSON.stringify(sanitized)
    );
  } catch {
    // Bỏ qua nếu đầy localStorage
  }
};

interface QuizState {
  draftOwnerId: string | null;
  setId: string | null;
  setName: string;
  mode: QuizMode;
  questions: Question[];
  currentIndex: number;
  answers: QuizAnswer[];
  timePerQuestion: number;
  isFinished: boolean;
  startQuiz: (
    setName: string,
    sourceQuestions: readonly Question[],
    config: QuizConfig,
    ownerId?: string
  ) => void;
  restoreDraft: (draft: SavedQuizDraft) => void;
  submitAnswer: (
    answer: QuestionOption['label'] | null,
    timeSpent: number
  ) => void;
  resetQuiz: (clearDraft?: boolean) => void;
}

export const useQuizStore = create<QuizState>((set, get) => ({
  draftOwnerId: null,
  setId: null,
  setName: '',
  mode: 'exam',
  questions: [],
  currentIndex: 0,
  answers: [],
  timePerQuestion: DEFAULT_TIME_PER_QUESTION,
  isFinished: false,

  startQuiz: (setName, sourceQuestions, config, ownerId) => {
    let pool = config.category
      ? sourceQuestions.filter((q) => q.category === config.category)
      : [...sourceQuestions];

    // Áp dụng phạm vi câu từ A đến B (1-based inclusive)
    if (config.rangeStart !== undefined || config.rangeEnd !== undefined) {
      const start = Math.max(1, config.rangeStart ?? 1);
      const end = Math.min(pool.length, config.rangeEnd ?? pool.length);
      if (start <= end) {
        pool = pool.slice(start - 1, end);
      } else {
        pool = [];
      }
    }

    if (config.shuffleQuestions) {
      pool = shuffleArray(pool);
    }

    const selected = pool.slice(0, config.totalQuestions).map((q) => {
      if (!config.shuffleOptions) return q;
      return {
        ...q,
        options: shuffleArray(q.options),
      };
    });

    const mode: QuizMode = config.mode === 'practice' ? 'practice' : 'exam';
    const timePerQuestion =
      mode === 'practice'
        ? 0
        : (config.timePerQuestion ?? DEFAULT_TIME_PER_QUESTION);

    const draftOwnerId = ownerId ?? get().draftOwnerId;

    set({
      draftOwnerId,
      setId: config.setId,
      setName,
      mode,
      questions: selected,
      currentIndex: 0,
      answers: [],
      timePerQuestion,
      isFinished: selected.length === 0,
    });

    if (draftOwnerId && selected.length > 0) {
      persistQuizDraft({
        userId: draftOwnerId,
        setId: config.setId,
        setName,
        mode,
        questions: selected,
        currentIndex: 0,
        answers: [],
        timePerQuestion,
        savedAt: Date.now(),
      });
    }
  },

  restoreDraft: (draft) => {
    set({
      draftOwnerId: draft.userId,
      setId: draft.setId,
      setName: draft.setName,
      mode: draft.mode,
      questions: draft.questions,
      currentIndex: Math.min(
        draft.currentIndex,
        Math.max(0, draft.questions.length - 1)
      ),
      answers: draft.answers,
      timePerQuestion: draft.timePerQuestion,
      isFinished: draft.answers.length >= draft.questions.length,
    });
  },

  submitAnswer: (answer, timeSpent) => {
    const {
      draftOwnerId,
      setId,
      setName,
      mode,
      questions,
      currentIndex,
      answers,
      timePerQuestion,
    } = get();
    const currentQuestion = questions[currentIndex];
    if (!currentQuestion) return;

    const record: QuizAnswer = {
      questionId: currentQuestion.id,
      answer,
      correct: answer !== null && answer === currentQuestion.correctAnswer,
      timeSpent,
    };

    const nextAnswers = [...answers, record];
    const nextIndex = currentIndex + 1;
    const isFinished = nextIndex >= questions.length;
    const safeIndex = isFinished ? currentIndex : nextIndex;

    set({
      answers: nextAnswers,
      currentIndex: safeIndex,
      isFinished,
    });

    if (draftOwnerId && setId) {
      persistQuizDraft({
        userId: draftOwnerId,
        setId,
        setName,
        mode,
        questions,
        currentIndex: safeIndex,
        answers: nextAnswers,
        timePerQuestion,
        savedAt: Date.now(),
      });
    }
  },

  resetQuiz: (clearDraft = true) => {
    const owner = get().draftOwnerId;
    if (clearDraft && owner) {
      clearSavedQuizDraft(owner);
    }
    set({
      setId: null,
      setName: '',
      mode: 'exam',
      questions: [],
      currentIndex: 0,
      answers: [],
      timePerQuestion: DEFAULT_TIME_PER_QUESTION,
      isFinished: false,
    });
  },
}));
