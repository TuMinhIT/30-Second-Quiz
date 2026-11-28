import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  Flag,
  PauseCircle,
  Play,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { QuestionCard } from '@/components/quiz/QuestionCard';
import { QuizTimer } from '@/components/quiz/QuizTimer';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { useQuizTimer } from '@/hooks/useQuizTimer';
import { saveQuizSession } from '@/services/quizService';
import { useAuthStore } from '@/store/authStore';
import {
  clearSavedQuizDraft,
  getSavedQuizDraft,
  useQuizStore,
  type SavedQuizDraft,
} from '@/store/quizStore';
import type { QuestionOption } from '@/types';
import { calculateQuizScore } from '@/utils/quizScorer';

export function QuizPage() {
  const { setId } = useParams<{ setId: string }>();
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const {
    setName,
    mode,
    questions,
    currentIndex,
    answers,
    timePerQuestion,
    isFinished,
    restoreDraft,
    submitAnswer,
    resetQuiz,
  } = useQuizStore();

  const [selected, setSelected] = useState<QuestionOption['label'] | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingDraft, setPendingDraft] = useState<SavedQuizDraft | null>(null);

  const questionStartRef = useRef<number>(Date.now());
  const hasTriedPersistRef = useRef(false);

  const currentQuestion = questions[currentIndex];
  const isPracticeMode = mode === 'practice';

  // Reset đồng hồ đo thời gian cho chế độ Luyện tập mỗi khi sang câu mới
  useEffect(() => {
    questionStartRef.current = Date.now();
  }, [currentIndex, currentQuestion?.id]);

  // Kiểm tra bản nháp đang làm dở nếu người dùng F5 / mở lại trang
  useEffect(() => {
    if (questions.length > 0 || isFinished) {
      setPendingDraft(null);
      return;
    }

    const draft = user?.uid ? getSavedQuizDraft(user.uid) : null;
    if (draft && (!setId || draft.setId === setId)) {
      setPendingDraft(draft);
      return;
    }

    navigate(setId ? `/sets/${setId}` : '/', { replace: true });
  }, [questions.length, isFinished, user?.uid, setId, navigate]);

  const persistSession = useCallback(async () => {
    if (!user || !setId || answers.length === 0) return;
    setSaving(true);
    setSaveError(null);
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
      clearSavedQuizDraft(user.uid);
      resetQuiz(true);
      navigate(`/result/${sessionId}`, { replace: true });
    } catch (err) {
      console.error('Failed to save quiz session:', err);
      setSaveError(
        'Không thể lưu kết quả do lỗi kết nối mạng. Dữ liệu bài làm vẫn được giữ an toàn trên máy.'
      );
      setSaving(false);
    }
  }, [user, setId, setName, answers, navigate, resetQuiz]);

  useEffect(() => {
    if (!isFinished || answers.length === 0 || hasTriedPersistRef.current) {
      return;
    }
    hasTriedPersistRef.current = true;
    void persistSession();
  }, [isFinished, answers.length, persistSession]);

  const handleTimeout = useCallback(() => {
    submitAnswer(selected, timePerQuestion);
    setSelected(null);
  }, [selected, submitAnswer, timePerQuestion]);

  const { timeLeft, timeSpent } = useQuizTimer({
    duration: isPracticeMode ? 0 : timePerQuestion,
    questionKey: currentQuestion?.id ?? currentIndex,
    paused: isPracticeMode || isFinished || !currentQuestion,
    onTimeout: handleTimeout,
  });

  const handleNext = () => {
    const spent = isPracticeMode
      ? Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000))
      : timeSpent;
    submitAnswer(selected, spent);
    setSelected(null);
  };

  if (pendingDraft) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <Card className="space-y-4 p-6 text-center">
          <Badge variant="warning">Bài làm đang dở</Badge>
          <h1 className="text-xl font-bold text-slate-900">
            {pendingDraft.setName}
          </h1>
          <p className="text-sm text-slate-600">
            Bạn đã làm được{' '}
            <strong>
              {pendingDraft.answers.length}/{pendingDraft.questions.length}
            </strong>{' '}
            câu ở chế độ{' '}
            <strong>
              {pendingDraft.mode === 'practice' ? 'Luyện tập' : 'Thi thử'}
            </strong>
            . Bạn có muốn tiếp tục không?
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button
              onClick={() => {
                restoreDraft(pendingDraft);
                setPendingDraft(null);
              }}
            >
              <Play className="h-4 w-4" />
              Tiếp tục từ câu {pendingDraft.answers.length + 1}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                if (user?.uid) clearSavedQuizDraft(user.uid);
                navigate(setId ? `/sets/${setId}` : '/', { replace: true });
              }}
            >
              <Trash2 className="h-4 w-4" />
              Bỏ bài cũ, cấu hình lại
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (saveError) {
    return (
      <div className="mx-auto max-w-md py-10">
        <Card className="space-y-4 p-6 text-center">
          <p className="text-sm text-red-700">{saveError}</p>
          <div className="flex justify-center gap-3">
            <Button onClick={() => void persistSession()}>
              <RefreshCw className="h-4 w-4" />
              Thử lưu lại kết quả
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate(setId ? `/sets/${setId}` : '/')}
            >
              Về trang bộ đề
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (saving || isFinished) {
    return <Spinner label="Đang lưu kết quả bài làm..." />;
  }

  if (!currentQuestion) {
    return null;
  }

  const progressPercent = Math.round(
    ((currentIndex + 1) / questions.length) * 100
  );

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-sm font-medium text-slate-600">
            {setName}
          </span>
          {isPracticeMode && (
            <Badge variant="primary">
              <BookOpenCheck className="mr-1 h-3 w-3" />
              Luyện tập
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              resetQuiz(false);
              navigate(setId ? `/sets/${setId}` : '/');
            }}
            title="Giữ tiến độ hiện tại để làm tiếp sau"
          >
            <PauseCircle className="h-4 w-4" />
            Lưu tạm &amp; Thoát
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              resetQuiz(true);
              navigate(setId ? `/sets/${setId}` : '/');
            }}
            title="Hủy bài làm hiện tại"
          >
            <Flag className="h-4 w-4 text-slate-500" />
            Hủy bài
          </Button>
        </div>
      </div>

      {isPracticeMode ? (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Không giới hạn thời gian • Hiện đáp án ngay sau khi chọn</span>
            <span className="font-semibold text-primary-600">
              {currentIndex + 1}/{questions.length}
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-primary-600 transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      ) : (
        <QuizTimer timeLeft={timeLeft} totalTime={timePerQuestion} />
      )}

      <QuestionCard
        question={currentQuestion}
        questionNumber={currentIndex + 1}
        totalQuestions={questions.length}
        selectedAnswer={selected}
        showFeedback={isPracticeMode}
        onSelectAnswer={setSelected}
      />

      <div className="flex justify-end">
        <Button
          size="lg"
          disabled={isPracticeMode && selected === null}
          onClick={handleNext}
        >
          {currentIndex + 1 === questions.length ? 'Nộp bài' : 'Câu tiếp theo'}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
