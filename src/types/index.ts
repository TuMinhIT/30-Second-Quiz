// ============================================================
// Core Domain Types — 30-Second Quiz
// ============================================================

import { Timestamp } from 'firebase/firestore';

// ── Question ─────────────────────────────────────────────────

export interface QuestionOption {
  label: 'A' | 'B' | 'C' | 'D';
  text: string;
}

export interface Question {
  id: string;
  content: string;
  options: QuestionOption[];
  correctAnswer: 'A' | 'B' | 'C' | 'D';
  explanation?: string;
  category?: string;
  order: number;
  createdAt?: Timestamp;
}

// ── Question Set ──────────────────────────────────────────────

export interface QuestionSet {
  id: string;
  name: string;
  description?: string;
  ownerId: string;
  totalQuestions: number;
  tags?: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface QuestionSetWithQuestions extends QuestionSet {
  questions: Question[];
}

// ── Quiz Session ──────────────────────────────────────────────

export interface QuizAnswer {
  questionId: string;
  answer: 'A' | 'B' | 'C' | 'D' | null; // null = timeout/skip
  correct: boolean;
  timeSpent: number; // seconds
}

export interface QuizSession {
  id: string;
  userId: string;
  setId: string;
  setName: string;
  score: number;           // số câu đúng
  totalQuestions: number;
  percentage: number;      // 0-100
  duration: number;        // tổng thời gian (seconds)
  answers: QuizAnswer[];
  completedAt: Timestamp;
}

// ── Quiz Config (cấu hình trước khi làm bài) ─────────────────

export type QuizMode = 'exam' | 'practice';

export interface QuizConfig {
  setId: string;
  mode?: QuizMode;           // 'exam' (thi thử có đếm giờ) | 'practice' (luyện tập xem đáp án ngay)
  totalQuestions: number;    // số câu muốn thi
  timePerQuestion: number;   // giây/câu (default: 30, 0 = không giới hạn)
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  rangeStart?: number;       // câu bắt đầu (1-based, mặc định 1)
  rangeEnd?: number;         // câu kết thúc (1-based, mặc định hết bộ đề)
  category?: string;         // lọc theo chương/mục
}

// ── User ──────────────────────────────────────────────────────

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  role?: 'admin' | 'user';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

// ── UI State ──────────────────────────────────────────────────

export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export interface AsyncState<T> {
  data: T | null;
  status: LoadingState;
  error: string | null;
}

// ── Parse Result (từ docxParser) ──────────────────────────────

export interface ParsedQuestion {
  id: string;
  content: string;
  options: { label: string; text: string }[];
  correctAnswer: string;
  explanation?: string;
  order: number;
}

export interface ParseResult {
  questions: ParsedQuestion[];
  errors: { line: number; message: string }[];
  totalParsed: number;
}

// ── Stats ─────────────────────────────────────────────────────

export interface QuizStats {
  totalSessions: number;
  averageScore: number;
  bestScore: number;
  totalQuestionsAnswered: number;
  correctAnswers: number;
  accuracy: number; // 0-100
}
