import type { Question, QuizAnswer, QuizSession, QuizStats } from '@/types';

export interface TopWrongQuestion {
  question: Question;
  wrongCount: number;
  attemptCount: number;
}

export interface ScoreSummary {
  score: number;
  totalQuestions: number;
  percentage: number;
  duration: number;
  unansweredCount: number;
  wrongQuestionIds: string[];
}

/**
 * Tính tổng kết điểm từ danh sách câu trả lời của 1 phiên quiz.
 */
export const calculateQuizScore = (answers: readonly QuizAnswer[]): ScoreSummary => {
  const totalQuestions = answers.length;
  if (totalQuestions === 0) {
    return {
      score: 0,
      totalQuestions: 0,
      percentage: 0,
      duration: 0,
      unansweredCount: 0,
      wrongQuestionIds: [],
    };
  }

  let score = 0;
  let duration = 0;
  let unansweredCount = 0;
  const wrongQuestionIds: string[] = [];

  for (const item of answers) {
    duration += item.timeSpent;
    if (item.answer === null) {
      unansweredCount += 1;
    }
    if (item.correct) {
      score += 1;
    } else {
      wrongQuestionIds.push(item.questionId);
    }
  }

  const percentage = Math.round((score / totalQuestions) * 100);

  return {
    score,
    totalQuestions,
    percentage,
    duration,
    unansweredCount,
    wrongQuestionIds,
  };
};

/**
 * Tổng hợp thống kê từ danh sách các phiên làm bài đã hoàn thành.
 */
export const aggregateQuizStats = (sessions: readonly QuizSession[]): QuizStats => {
  if (sessions.length === 0) {
    return {
      totalSessions: 0,
      averageScore: 0,
      bestScore: 0,
      totalQuestionsAnswered: 0,
      correctAnswers: 0,
      accuracy: 0,
    };
  }

  let sumPercentage = 0;
  let bestScore = 0;
  let totalQuestionsAnswered = 0;
  let correctAnswers = 0;

  for (const session of sessions) {
    sumPercentage += session.percentage;
    if (session.percentage > bestScore) {
      bestScore = session.percentage;
    }
    totalQuestionsAnswered += session.totalQuestions;
    correctAnswers += session.score;
  }

  return {
    totalSessions: sessions.length,
    averageScore: Math.round(sumPercentage / sessions.length),
    bestScore,
    totalQuestionsAnswered,
    correctAnswers,
    accuracy:
      totalQuestionsAnswered > 0
        ? Math.round((correctAnswers / totalQuestionsAnswered) * 100)
        : 0,
  };
};

/**
 * Thống kê danh sách các câu hay làm sai nhất qua nhiều phiên của 1 bộ đề.
 */
export const aggregateWrongQuestions = (
  sessions: readonly QuizSession[],
  questionMap: Readonly<Record<string, Question>>,
  maxItems = 20
): TopWrongQuestion[] => {
  const statsMap = new Map<string, { wrong: number; attempt: number }>();

  for (const session of sessions) {
    for (const ans of session.answers) {
      if (!questionMap[ans.questionId]) continue;
      const entry = statsMap.get(ans.questionId) ?? { wrong: 0, attempt: 0 };
      entry.attempt += 1;
      if (!ans.correct) {
        entry.wrong += 1;
      }
      statsMap.set(ans.questionId, entry);
    }
  }

  const results: TopWrongQuestion[] = [];
  for (const [questionId, count] of statsMap.entries()) {
    if (count.wrong <= 0) continue;
    const question = questionMap[questionId];
    if (!question) continue;
    results.push({
      question,
      wrongCount: count.wrong,
      attemptCount: count.attempt,
    });
  }

  results.sort((a, b) => {
    if (b.wrongCount !== a.wrongCount) return b.wrongCount - a.wrongCount;
    return b.wrongCount / b.attemptCount - a.wrongCount / a.attemptCount;
  });

  return results.slice(0, maxItems);
};
