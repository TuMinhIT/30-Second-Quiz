import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BookOpenCheck,
  CheckCircle2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import {
  getQuestionSetById,
  getQuestionsBySetId,
} from '@/services/questionService';
import { getQuizSessionById } from '@/services/quizService';
import { useAuthStore } from '@/store/authStore';
import { DEFAULT_TIME_PER_QUESTION, useQuizStore } from '@/store/quizStore';
import type { Question, QuizMode, QuizSession } from '@/types';

type FilterMode = 'all' | 'wrong';

export function ResultPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const startQuiz = useQuizStore((s) => s.startQuiz);

  const [session, setSession] = useState<QuizSession | null>(null);
  const [questionMap, setQuestionMap] = useState<Record<string, Question>>({});
  const [filter, setFilter] = useState<FilterMode>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionId) return;

    const load = async () => {
      setLoading(true);
      const data = await getQuizSessionById(sessionId);
      setSession(data);
      if (data) {
        const setInfo = await getQuestionSetById(data.setId);
        const questions = await getQuestionsBySetId(
          data.setId,
          setInfo?.updatedAt?.toMillis()
        );
        const map: Record<string, Question> = {};
        questions.forEach((q) => {
          map[q.id] = q;
        });
        setQuestionMap(map);
      }
      setLoading(false);
    };

    load().catch((err: unknown) => {
      console.error('Failed to load quiz result:', err);
      setLoading(false);
    });
  }, [sessionId]);

  if (loading) {
    return <Spinner label="Đang tải kết quả..." />;
  }

  if (!session) {
    return (
      <Card className="text-center">
        <p className="text-slate-600">Không tìm thấy phiên làm bài.</p>
        <Link to="/" className="mt-4 inline-block">
          <Button>Về trang chủ</Button>
        </Link>
      </Card>
    );
  }

  const wrongQuestions = session.answers
    .filter((a) => !a.correct)
    .map((a) => questionMap[a.questionId])
    .filter((q): q is Question => Boolean(q));

  const handleRetryWrong = (retryMode: QuizMode) => {
    if (wrongQuestions.length === 0) return;
    startQuiz(
      `${session.setName} (Ôn câu sai)`,
      wrongQuestions,
      {
        setId: session.setId,
        mode: retryMode,
        totalQuestions: wrongQuestions.length,
        timePerQuestion: retryMode === 'practice' ? 0 : DEFAULT_TIME_PER_QUESTION,
        shuffleQuestions: true,
        shuffleOptions: true,
      },
      user?.uid
    );
    navigate(`/quiz/${session.setId}`);
  };

  const displayedAnswers =
    filter === 'wrong'
      ? session.answers.filter((a) => !a.correct)
      : session.answers;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Card className="p-6 text-center">
        <p className="text-sm font-medium text-slate-500">{session.setName}</p>
        <h1 className="mt-1 text-4xl font-extrabold text-primary-600">
          {session.score} / {session.totalQuestions}
        </h1>
        <p className="mt-1 text-base font-semibold text-slate-800">
          Đạt {session.percentage}% • Thời gian: {session.duration}s
        </p>

        <div className="mt-5 flex flex-wrap justify-center gap-2.5">
          <Link to={`/sets/${session.setId}`}>
            <Button variant="outline">Cấu hình làm lại</Button>
          </Link>
          {wrongQuestions.length > 0 && (
            <>
              <Button onClick={() => handleRetryWrong('practice')}>
                <BookOpenCheck className="h-4 w-4" />
                Làm lại {wrongQuestions.length} câu sai (Luyện tập)
              </Button>
              <Button
                variant="secondary"
                onClick={() => handleRetryWrong('exam')}
              >
                <RotateCcw className="h-4 w-4" />
                Thi lại {wrongQuestions.length} câu sai (30s)
              </Button>
            </>
          )}
        </div>
      </Card>

      <div className="flex items-center gap-2">
        <Button
          variant={filter === 'all' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setFilter('all')}
        >
          Tất cả ({session.answers.length})
        </Button>
        <Button
          variant={filter === 'wrong' ? 'primary' : 'outline'}
          size="sm"
          onClick={() => setFilter('wrong')}
        >
          Câu sai ({wrongQuestions.length})
        </Button>
      </div>

      <div className="space-y-3">
        {displayedAnswers.map((ans, idx) => {
          const q = questionMap[ans.questionId];
          if (!q) return null;

          return (
            <Card key={ans.questionId} className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">
                  Câu {idx + 1}: {q.content}
                </p>
                {ans.correct ? (
                  <Badge variant="success">
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                    Đúng
                  </Badge>
                ) : (
                  <Badge variant="danger">
                    <XCircle className="mr-1 h-3.5 w-3.5" />
                    {ans.answer ? 'Sai' : 'Hết giờ'}
                  </Badge>
                )}
              </div>

              <div className="space-y-1 text-xs">
                {q.options.map((opt) => {
                  const isCorrect = opt.label === q.correctAnswer;
                  const isChosen = opt.label === ans.answer;

                  return (
                    <div
                      key={opt.label}
                      className={`rounded-md px-3 py-1.5 ${
                        isCorrect
                          ? 'bg-success-50 font-semibold text-green-800'
                          : isChosen
                            ? 'bg-danger-50 text-red-700'
                            : 'text-slate-600'
                      }`}
                    >
                      {opt.label}. {opt.text}
                    </div>
                  );
                })}
              </div>

              {q.explanation && (
                <p className="rounded bg-slate-50 p-2 text-xs text-slate-600">
                  💡 {q.explanation}
                </p>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
