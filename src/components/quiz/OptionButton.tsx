import type { QuestionOption } from '@/types';

interface OptionButtonProps {
  option: QuestionOption;
  displayLabel: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: (label: QuestionOption['label']) => void;
}

export function OptionButton({
  option,
  displayLabel,
  selected,
  disabled = false,
  onSelect,
}: OptionButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(option.label)}
      className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition-all ${
        selected
          ? 'border-primary-600 bg-primary-50 ring-2 ring-primary-500/20'
          : 'border-slate-200 bg-white hover:border-primary-300 hover:bg-slate-50'
      } disabled:cursor-not-allowed disabled:opacity-60`}
    >
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${
          selected
            ? 'bg-primary-600 text-white'
            : 'bg-slate-100 text-slate-700'
        }`}
      >
        {displayLabel}
      </span>
      <span className="pt-0.5 text-sm leading-relaxed text-slate-800 md:text-base">
        {option.text}
      </span>
    </button>
  );
}
