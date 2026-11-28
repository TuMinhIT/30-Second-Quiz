import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpenCheck,
  Clock,
  Download,
  ListChecks,
  Play,
  Trash2,
} from 'lucide-react';
import { QuestionBankEditor } from '@/components/quiz/QuestionBankEditor';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { isAdminUser } from '@/services/authService';
import { getQuestionSetById } from '@/services/questionService';
import { getQuizSessionsBySet } from '@/services/quizService';
import { useAuthStore } from '@/store/authStore';
import { useQuestionSetStore } from '@/store/questionSetStore';
import {
  clearSavedQuizDraft,
  getSavedQuizDraft,
  useQuizStore,
  type SavedQuizDraft,
} from '@/store/quizStore';
import type { Question, QuestionSet, QuizMode, QuizSession } from '@/types';
import { aggregateWrongQuestions } from '@/utils/quizScorer';

type DetailTab = 'quiz' | 'edit';

export function SetDetailPage() {
  const { setId } = useParams<{ setId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const { currentQuestions, fetchQuestions, loading } = useQuestionSetStore();
  const startQuiz = useQuizStore((s) => s.startQuiz);
  const restoreDraft = useQuizStore((s) => s.restoreDraft);

  const initialTab: DetailTab =
    searchParams.get('tab') === 'edit' ? 'edit' : 'quiz';
  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab);
  const [questionSet, setQuestionSet] = useState<QuestionSet | null>(null);
  const [setSessions, setSetSessions] = useState<QuizSession[]>([]);
  const [savedDraft, setSavedDraft] = useState<SavedQuizDraft | null>(null);

  const [quizMode, setQuizMode] = useState<QuizMode>('exam');
  const [rangeStart, setRangeStart] = useState(1);
  const [rangeEnd, setRangeEnd] = useState(1);
  const [totalQuestions, setTotalQuestions] = useState(20);
  const [timePerQuestion, setTimePerQuestion] = useState(30);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    setActiveTab(tabParam === 'edit' ? 'edit' : 'quiz');
  }, [searchParams]);

  useEffect(() => {
    if (!setId) return;

    const load = async () => {
      const setInfo = await getQuestionSetById(setId);
      setQuestionSet(setInfo);
      const loaded = await fetchQuestions(
        setId,
        setInfo?.updatedAt?.toMillis()
      );
      const len = loaded.length || 1;
      setRangeStart(1);
      setRangeEnd(len);
      setTotalQuestions(Math.min(20, len));
    };

    void load();
  }, [setId, fetchQuestions]);

  useEffect(() => {
    if (!setId || !user?.uid) return;
    const draft = getSavedQuizDraft(user.uid);
    setSavedDraft(draft && draft.setId === setId ? draft : null);

    void getQuizSessionsBySet(user.uid, setId, 30)
      .then((list) => setSetSessions(list))
      .catch(() => setSetSessions([]));
  }, [setId, user?.uid]);

  const maxQuestions = Math.max(1, currentQuestions.length);
  const safeRangeStart = Math.min(Math.max(1, rangeStart), maxQuestions);
  const safeRangeEnd = Math.min(
    Math.max(safeRangeStart, rangeEnd),
    maxQuestions
  );
  const rangeCount =
    currentQuestions.length > 0 ? safeRangeEnd - safeRangeStart + 1 : 0;

  const effectiveTotalQuestions = Math.min(
    Math.max(1, totalQuestions),
    Math.max(1, rangeCount)
  );

  const questionMap = useMemo(() => {
    const map: Record<string, Question> = {};
    for (const q of currentQuestions) {
      map[q.id] = q;
    }
    return map;
  }, [currentQuestions]);

  const topWrongQuestions = useMemo(
    () => aggregateWrongQuestions(setSessions, questionMap, 15),
    [setSessions, questionMap]
  );

  const handleSwitchTab = (tab: DetailTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'edit' ? { tab: 'edit' } : {}, { replace: true });
  };

  const handleRangeStartChange = (val: number) => {
    const clamped = Math.min(Math.max(1, val || 1), maxQuestions);
    setRangeStart(clamped);
    if (clamped > rangeEnd) {
      setRangeEnd(clamped);
    }
  };

  const handleRangeEndChange = (val: number) => {
    const clamped = Math.min(Math.max(safeRangeStart, val || 1), maxQuestions);
    setRangeEnd(clamped);
  };

  const handleStart = () => {
    if (!setId || !questionSet || currentQuestions.length === 0) return;
    startQuiz(
      questionSet.name,
      currentQuestions,
      {
        setId,
        mode: quizMode,
        rangeStart: safeRangeStart,
        rangeEnd: safeRangeEnd,
        totalQuestions: effectiveTotalQuestions,
        timePerQuestion: quizMode === 'practice' ? 0 : timePerQuestion,
        shuffleQuestions,
        shuffleOptions,
      },
      user?.uid
    );
    navigate(`/quiz/${setId}`);
  };

  const handleStartTopWrong = () => {
    if (!setId || !questionSet || topWrongQuestions.length === 0) return;
    startQuiz(
      `${questionSet.name} (Top câu hay sai)`,
      topWrongQuestions.map((item) => item.question),
      {
        setId,
        mode: 'practice',
        totalQuestions: topWrongQuestions.length,
        timePerQuestion: 0,
        shuffleQuestions: true,
        shuffleOptions: true,
      },
      user?.uid
    );
    navigate(`/quiz/${setId}`);
  };

  const handleResumeDraft = () => {
    if (!savedDraft || !setId) return;
    restoreDraft(savedDraft);
    navigate(`/quiz/${setId}`);
  };

  const handleDiscardDraft = () => {
    if (!user?.uid) return;
    clearSavedQuizDraft(user.uid);
    setSavedDraft(null);
  };

  const handleExportJson = () => {
    if (!questionSet) return;
    const blob = new Blob(
      [
        JSON.stringify(
          { set: questionSet, questions: currentQuestions },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${questionSet.name}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if ((loading && currentQuestions.length === 0) || !questionSet || !setId) {
    return <Spinner label="Đang tải thông tin bộ câu hỏi..." />;
  }

  const canEdit = Boolean(
    user && (user.uid === questionSet.ownerId || isAdminUser(user))
  );

  const presetCounts = [10, 20, 40, 60].filter((num) => num < rangeCount);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại thư viện
        </Link>

        <div className="flex items-center gap-2">
          <Button
            variant={activeTab === 'quiz' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => handleSwitchTab('quiz')}
          >
            <Play className="h-3.5 w-3.5" />
            Cấu hình &amp; Làm bài
          </Button>
          <Button
            variant={activeTab === 'edit' ? 'primary' : 'outline'}
            size="sm"
            onClick={() => handleSwitchTab('edit')}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Tìm kiếm &amp; Sửa ({currentQuestions.length})
          </Button>
        </div>
      </div>

      {savedDraft && activeTab === 'quiz' && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-amber-300 bg-amber-50/70 p-4">
          <div>
            <p className="text-sm font-bold text-amber-900">
              Bạn đang làm dở bài này (đã trả lời {savedDraft.answers.length}/
              {savedDraft.questions.length} câu)
            </p>
            <p className="text-xs text-amber-800">
              Chế độ:{' '}
              {savedDraft.mode === 'practice' ? 'Luyện tập' : 'Thi thử'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={handleResumeDraft}>
              <Play className="h-3.5 w-3.5" />
              Tiếp tục làm bài
            </Button>
            <Button variant="outline" size="sm" onClick={handleDiscardDraft}>
              <Trash2 className="h-3.5 w-3.5" />
              Bỏ nháp
            </Button>
          </div>
        </Card>
      )}

      {activeTab === 'quiz' ? (
        <>
          <Card className="space-y-6 p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">
                  {questionSet.name}
                </h1>
                {questionSet.description && (
                  <p className="mt-1 text-sm text-slate-600">
                    {questionSet.description}
                  </p>
                )}
              </div>
              <Badge variant="primary">{currentQuestions.length} câu hỏi</Badge>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-5">
              <span className="block text-sm font-medium text-slate-700">
                Chế độ làm bài
              </span>
              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setQuizMode('exam')}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    quizMode === 'exam'
                      ? 'border-primary-600 bg-primary-50/60 ring-2 ring-primary-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />
                  <div>
                    <p className="text-sm font-bold text-slate-900">Thi thử</p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Có bộ đếm thời gian mỗi câu, nộp bài xong mới xem điểm.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setQuizMode('practice')}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    quizMode === 'practice'
                      ? 'border-primary-600 bg-primary-50/60 ring-2 ring-primary-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <BookOpenCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" />
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      Luyện tập
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Không áp lực 30 giây, chọn xong hiện ngay đáp án &amp; giải
                      thích.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-medium text-slate-700">
                  Phạm vi câu muốn ôn (Từ câu A đến câu B)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setRangeStart(1);
                    setRangeEnd(maxQuestions);
                    setTotalQuestions(maxQuestions);
                  }}
                  className="text-xs font-medium text-primary-600 hover:underline"
                >
                  Chọn toàn bộ (1 - {maxQuestions})
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-500">
                    Từ câu
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={maxQuestions}
                    value={safeRangeStart}
                    onChange={(e) =>
                      handleRangeStartChange(Number(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-500">
                    Đến câu
                  </label>
                  <input
                    type="number"
                    min={safeRangeStart}
                    max={maxQuestions}
                    value={safeRangeEnd}
                    onChange={(e) =>
                      handleRangeEndChange(Number(e.target.value))
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="col-span-2 flex items-end sm:col-span-1">
                  <div className="w-full rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-700">
                    Có <strong>{rangeCount}</strong> câu trong đoạn{' '}
                    <strong>
                      {safeRangeStart} → {safeRangeEnd}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Số câu muốn làm trong phạm vi này
                </label>
                <select
                  value={effectiveTotalQuestions}
                  onChange={(e) => setTotalQuestions(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {presetCounts.map((num) => (
                    <option key={num} value={num}>
                      {num} câu
                    </option>
                  ))}
                  <option value={rangeCount}>
                    Tất cả trong phạm vi ({rangeCount} câu)
                  </option>
                </select>
              </div>

              {quizMode === 'exam' && (
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Thời gian mỗi câu
                  </label>
                  <select
                    value={timePerQuestion}
                    onChange={(e) => setTimePerQuestion(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value={15}>15 giây / câu</option>
                    <option value={30}>30 giây / câu (Mặc định)</option>
                    <option value={45}>45 giây / câu</option>
                    <option value={60}>60 giây / câu</option>
                    <option value={0}>Không giới hạn</option>
                  </select>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <label className="flex items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={shuffleQuestions}
                  onChange={(e) => setShuffleQuestions(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-primary-600"
                />
                Xáo trộn thứ tự câu hỏi
              </label>
              <label className="flex items-center gap-2.5 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={shuffleOptions}
                  onChange={(e) => setShuffleOptions(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-primary-600"
                />
                Xáo trộn thứ tự đáp án
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <Button variant="outline" size="sm" onClick={handleExportJson}>
                <Download className="h-4 w-4" />
                Export JSON
              </Button>
              <Button
                size="lg"
                disabled={currentQuestions.length === 0 || rangeCount === 0}
                onClick={handleStart}
              >
                <Play className="h-4 w-4" />
                {quizMode === 'practice'
                  ? `Luyện tập (${effectiveTotalQuestions} câu)`
                  : `Bắt đầu thi thử (${effectiveTotalQuestions} câu)`}
              </Button>
            </div>
          </Card>

          {topWrongQuestions.length > 0 && (
            <Card className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-500" />
                    <h2 className="text-base font-bold text-slate-900">
                      Top câu hay sai nhất của bạn trong bộ đề này
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tổng hợp từ {setSessions.length} lượt làm bài gần nhất.
                  </p>
                </div>
                <Button size="sm" onClick={handleStartTopWrong}>
                  <BookOpenCheck className="h-4 w-4" />
                  Ôn ngay {topWrongQuestions.length} câu hay sai
                </Button>
              </div>

              <div className="space-y-2">
                {topWrongQuestions.slice(0, 5).map((item, idx) => (
                  <div
                    key={item.question.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <p className="line-clamp-2 text-slate-800">
                      <strong className="mr-1 text-slate-900">
                        #{idx + 1}
                      </strong>
                      {item.question.content}
                    </p>
                    <Badge variant="danger" className="shrink-0">
                      Sai {item.wrongCount}/{item.attemptCount} lần
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-xl font-bold text-slate-900">
              {questionSet.name}
            </h1>
            <Badge variant="primary">{currentQuestions.length} câu hỏi</Badge>
          </div>

          <QuestionBankEditor
            setId={setId}
            questions={currentQuestions}
            canEdit={canEdit}
          />
        </div>
      )}
    </div>
  );
}
