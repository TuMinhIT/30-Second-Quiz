import { Clock } from 'lucide-react';

interface QuizTimerProps {
  timeLeft: number;
  totalTime: number;
}

export function QuizTimer({ timeLeft, totalTime }: QuizTimerProps) {
  if (totalTime <= 0) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-600">
        <Clock className="h-4 w-4" />
        <span>Không giới hạn</span>
      </div>
    );
  }

  const ratio = Math.max(0, Math.min(100, (timeLeft / totalTime) * 100));
  const isDanger = timeLeft <= 5;
  const isWarning = timeLeft > 5 && timeLeft <= 10;

  const barColor = isDanger
    ? 'bg-danger-500'
    : isWarning
      ? 'bg-warning-500'
      : 'bg-primary-600';

  const textColor = isDanger
    ? 'text-danger-600'
    : isWarning
      ? 'text-warning-600'
      : 'text-slate-700';

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between text-sm font-semibold">
        <span className="text-slate-500">Thời gian còn lại</span>
        <span className={`inline-flex items-center gap-1 ${textColor}`}>
          <Clock className="h-4 w-4" />
          {timeLeft}s
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className={`h-full transition-all duration-500 ${barColor}`}
          style={{ width: `${ratio}%` }}
        />
      </div>
    </div>
  );
}
