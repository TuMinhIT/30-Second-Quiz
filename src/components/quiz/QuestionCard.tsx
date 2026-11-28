import { CheckCircle2, XCircle } from 'lucide-react';
import {
  OptionButton,
  type OptionFeedbackState,
} from '@/components/quiz/OptionButton';
import { Card } from '@/components/ui/Card';
import type { Question, QuestionOption } from '@/types';

const DISPLAY_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface QuestionCardProps {
  question: Question;
  questionNumber: number;
  totalQuestions: number;
  selectedAnswer: QuestionOption['label'] | null;
  showFeedback?: boolean;
  onSelectAnswer: (label: QuestionOption['label']) => void;
}

export function QuestionCard({
  question,
  questionNumber,
  totalQuestions,
  selectedAnswer,
  showFeedback = false,
  onSelectAnswer,
}: QuestionCardProps) {
  const isRevealed = showFeedback && selectedAnswer !== null;
  const isCorrect = selectedAnswer === question.correctAnswer;

  const correctOptionIndex = question.options.findIndex(
    (opt) => opt.label === question.correctAnswer
  );
  const correctDisplayLabel =
    correctOptionIndex >= 0
      ? (DISPLAY_LETTERS[correctOptionIndex] ?? question.correctAnswer)
      : question.correctAnswer;

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-slate-500">
        <span>
          Câu {questionNumber} / {totalQuestions}
        </span>
        {question.category && (
          <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">
            {question.category}
          </span>
        )}
      </div>

      <h2 className="text-lg font-semibold leading-relaxed text-slate-900 md:text-xl">
        {question.content}
      </h2>

      <div className="mt-5 space-y-3">
        {question.options.map((opt, idx) => {
          let feedbackState: OptionFeedbackState | undefined;
          if (isRevealed) {
            if (opt.label === question.correctAnswer) {
              feedbackState = 'correct';
            } else if (opt.label === selectedAnswer) {
              feedbackState = 'wrong';
            } else {
              feedbackState = 'neutral';
            }
          }

          return (
            <OptionButton
              key={opt.label}
              option={opt}
              displayLabel={DISPLAY_LETTERS[idx] ?? opt.label}
              selected={selectedAnswer === opt.label}
              disabled={isRevealed}
              feedbackState={feedbackState}
              onSelect={onSelectAnswer}
            />
          );
        })}
      </div>

      {isRevealed && (
        <div
          className={`mt-4 rounded-xl border p-3.5 text-sm ${
            isCorrect
              ? 'border-green-200 bg-success-50 text-green-900'
              : 'border-red-200 bg-danger-50 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {isCorrect ? (
              <>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-green-600" />
                <span>Chính xác!</span>
              </>
            ) : (
              <>
                <XCircle className="h-4 w-4 shrink-0 text-red-600" />
                <span>
                  Chưa đúng — Đáp án đúng là{' '}
                  <strong>{correctDisplayLabel}</strong>.
                </span>
              </>
            )}
          </div>
          {question.explanation && (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700">
              💡 <strong>Giải thích:</strong> {question.explanation}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
