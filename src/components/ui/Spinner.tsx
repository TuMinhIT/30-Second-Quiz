interface SpinnerProps {
  label?: string;
  className?: string;
}

export function Spinner({ label = 'Đang tải...', className = '' }: SpinnerProps) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-12 ${className}`}>
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary-100 border-t-primary-600" />
      {label && <p className="text-sm text-slate-500">{label}</p>}
    </div>
  );
}
