import { useEffect, useRef, useState } from 'react';

interface UseQuizTimerOptions {
  duration: number; // giây mỗi câu (0 = không giới hạn)
  questionKey: string | number;
  paused?: boolean;
  onTimeout: () => void;
}

export const useQuizTimer = ({
  duration,
  questionKey,
  paused = false,
  onTimeout,
}: UseQuizTimerOptions) => {
  const [timeLeft, setTimeLeft] = useState<number>(duration);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const hasTimedOutRef = useRef(false);

  useEffect(() => {
    setTimeLeft(duration);
    hasTimedOutRef.current = false;
  }, [duration, questionKey]);

  useEffect(() => {
    if (duration <= 0 || paused) return;

    const intervalId = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(intervalId);
          if (!hasTimedOutRef.current) {
            hasTimedOutRef.current = true;
            window.setTimeout(() => onTimeoutRef.current(), 0);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [duration, questionKey, paused]);

  const timeSpent = duration > 0 ? Math.max(0, duration - timeLeft) : 0;

  return { timeLeft, timeSpent };
};
