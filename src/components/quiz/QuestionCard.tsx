import { OptionButton } from '@/components/quiz/OptionButton';
import { Card } from '@/components/ui/Card';
import type { Question, QuestionOption } from '@/types';

const DISPLAY_LETTERS = ['A', 'B', 'C', 'D'] as const;

interface QuestionCardProps {
  question: Question;
  questionNumber: number;
  totalQuestions: number;
  selectedAnswer: QuestionOption['label'] | null;
  onSelectAnswer: (label: QuestionOption['label']) => void;
}

export function QuestionCard({
  question,
  questionNumber,
  totalQuestions,
  selectedAnswer,
  onSelectAnswer,
}: QuestionCardProps) {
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
        {question.options.map((opt, idx) => (
          <OptionButton
            key={opt.label}
            option={opt}
            displayLabel={DISPLAY_LETTERS[idx] ?? opt.label}
            selected={selectedAnswer === opt.label}
            onSelect={onSelectAnswer}
          />
        ))}
      </div>
    </Card>
  );
}
