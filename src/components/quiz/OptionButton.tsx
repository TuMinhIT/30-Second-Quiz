import type { QuestionOption } from '@/types';

export type OptionFeedbackState = 'correct' | 'wrong' | 'neutral';

interface OptionButtonProps {
  option: QuestionOption;
  displayLabel: string;
  selected: boolean;
  disabled?: boolean;
  feedbackState?: OptionFeedbackState;
  onSelect: (label: QuestionOption['label']) => void;
}

export function OptionButton({
  option,
  displayLabel,
  selected,
  disabled = false,
  feedbackState,
  onSelect,
}: OptionButtonProps) {
  let containerClass =
    'border-slate-200 bg-white hover:border-primary-300 hover:bg-slate-50';
  let badgeClass = 'bg-slate-100 text-slate-700';

  if (feedbackState === 'correct') {
    containerClass =
      'border-green-500 bg-success-50 ring-2 ring-green-500/20';
    badgeClass = 'bg-green-600 text-white';
  } else if (feedbackState === 'wrong') {
    containerClass = 'border-red-500 bg-danger-50 ring-2 ring-red-500/20';
    badgeClass = 'bg-red-600 text-white';
  } else if (selected) {
    containerClass =
      'border-primary-600 bg-primary-50 ring-2 ring-primary-500/20';
    badgeClass = 'bg-primary-600 text-white';
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(option.label)}
      className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-all ${containerClass} disabled:cursor-not-allowed`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${badgeClass}`}
      >
        {displayLabel}
      </span>
      <span className="pt-0.5 text-sm leading-relaxed text-slate-800 md:text-base">
        {option.text}
      </span>
    </button>
  );
}
