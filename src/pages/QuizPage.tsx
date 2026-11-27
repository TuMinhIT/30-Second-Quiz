import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Flag } from 'lucide-react';
import { QuestionCard } from '@/components/quiz/QuestionCard';
import { QuizTimer } from '@/components/quiz/QuizTimer';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { useQuizTimer } from '@/hooks/useQuizTimer';
import { saveQuizSession } from '@/services/quizService';
import { useAuthStore } from '@/store/authStore';
import { useQuizStore } from '@/store/quizStore';
import type { QuestionOption } from '@/types';
import { calculateQuizScore } from '@/utils/quizScorer';

export function QuizPage() {
  const { setId } = useParams<{ setId: string }>();
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const {
    setName,
    questions,
    currentIndex,
    answers,
    timePerQuestion,
    isFinished,
    submitAnswer,
    resetQuiz,
  } = useQuizStore();

  const [selected, setSelected] = useState<QuestionOption['label'] | null>(null);
  const [saving, setSaving] = useState(false);

  const currentQuestion = questions[currentIndex];

  useEffect(() => {
    if (questions.length === 0 && !isFinished) {
      navigate(setId ? `/sets/${setId}` : '/', { replace: true });
    }
  }, [questions.length, isFinished, navigate, setId]);

  useEffect(() => {
    if (!isFinished || answers.length === 0 || !user || !setId || saving) return;

    const persistSession = async () => {
      setSaving(true);
      try {
        const summary = calculateQuizScore(answers);
        const sessionId = await saveQuizSession({
          userId: user.uid,
          setId,
          setName,
          score: summary.score,
          totalQuestions: summary.totalQuestions,
          percentage: summary.percentage,
          duration: summary.duration,
          answers,
        });
        navigate(`/result/${sessionId}`, { replace: true });
      } catch (err) {
        console.error('Failed to save quiz session:', err);
        setSaving(false);
      }
    };

    void persistSession();
  }, [isFinished, answers, user, setId, setName, navigate, saving]);

  const handleTimeout = useCallback(() => {
    submitAnswer(selected, timePerQuestion);
    setSelected(null);
  }, [selected, submitAnswer, timePerQuestion]);

  const { timeLeft, timeSpent } = useQuizTimer({
    duration: timePerQuestion,
    questionKey: currentQuestion?.id ?? currentIndex,
    paused: isFinished || !currentQuestion,
    onTimeout: handleTimeout,
  });

  const handleNext = () => {
    submitAnswer(selected, timeSpent);
    setSelected(null);
  };

  if (saving || isFinished) {
    return <Spinner label="Đang lưu kết quả bài làm..." />;
  }

  if (!currentQuestion) {
    return null;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between gap-4">
        <span className="truncate text-sm font-medium text-slate-600">
          {setName}
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            resetQuiz();
            navigate(setId ? `/sets/${setId}` : '/');
          }}
        >
          <Flag className="h-4 w-4" />
          Thoát
        </Button>
      </div>

      <QuizTimer timeLeft={timeLeft} totalTime={timePerQuestion} />

      <QuestionCard
        question={currentQuestion}
        questionNumber={currentIndex + 1}
        totalQuestions={questions.length}
        selectedAnswer={selected}
        onSelectAnswer={setSelected}
      />

      <div className="flex justify-end">
        <Button size="lg" onClick={handleNext}>
          {currentIndex + 1 === questions.length ? 'Nộp bài' : 'Câu tiếp theo'}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
