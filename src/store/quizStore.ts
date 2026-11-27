import { create } from 'zustand';
import { shuffleArray } from '@/utils/shuffle';
import type { Question, QuestionOption, QuizAnswer, QuizConfig } from '@/types';

export const DEFAULT_TIME_PER_QUESTION = 30;

interface QuizState {
  setId: string | null;
  setName: string;
  questions: Question[];
  currentIndex: number;
  answers: QuizAnswer[];
  timePerQuestion: number;
  isFinished: boolean;
  startQuiz: (
    setName: string,
    sourceQuestions: readonly Question[],
    config: QuizConfig
  ) => void;
  submitAnswer: (
    answer: QuestionOption['label'] | null,
    timeSpent: number
  ) => void;
  resetQuiz: () => void;
}

export const useQuizStore = create<QuizState>((set, get) => ({
  setId: null,
  setName: '',
  questions: [],
  currentIndex: 0,
  answers: [],
  timePerQuestion: DEFAULT_TIME_PER_QUESTION,
  isFinished: false,

  startQuiz: (setName, sourceQuestions, config) => {
    let pool = config.category
      ? sourceQuestions.filter((q) => q.category === config.category)
      : [...sourceQuestions];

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

    set({
      setId: config.setId,
      setName,
      questions: selected,
      currentIndex: 0,
      answers: [],
      timePerQuestion: config.timePerQuestion || DEFAULT_TIME_PER_QUESTION,
      isFinished: selected.length === 0,
    });
  },

  submitAnswer: (answer, timeSpent) => {
    const { questions, currentIndex, answers } = get();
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

    set({
      answers: nextAnswers,
      currentIndex: isFinished ? currentIndex : nextIndex,
      isFinished,
    });
  },

  resetQuiz: () =>
    set({
      setId: null,
      setName: '',
      questions: [],
      currentIndex: 0,
      answers: [],
      timePerQuestion: DEFAULT_TIME_PER_QUESTION,
      isFinished: false,
    }),
}));
