import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Download, ListChecks, Play } from 'lucide-react';
import { QuestionBankEditor } from '@/components/quiz/QuestionBankEditor';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { getQuestionSetById } from '@/services/questionService';
import { isAdminUser } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { useQuestionSetStore } from '@/store/questionSetStore';
import { useQuizStore } from '@/store/quizStore';
import type { QuestionSet } from '@/types';

type DetailTab = 'quiz' | 'edit';

export function SetDetailPage() {
  const { setId } = useParams<{ setId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const { currentQuestions, fetchQuestions, loading } = useQuestionSetStore();
  const startQuiz = useQuizStore((s) => s.startQuiz);

  const initialTab: DetailTab =
    searchParams.get('tab') === 'edit' ? 'edit' : 'quiz';
  const [activeTab, setActiveTab] = useState<DetailTab>(initialTab);
  const [questionSet, setQuestionSet] = useState<QuestionSet | null>(null);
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
    void getQuestionSetById(setId).then((setInfo) => setQuestionSet(setInfo));
    void fetchQuestions(setId).then((loaded) => {
      setTotalQuestions(Math.min(20, loaded.length || 20));
    });
  }, [setId, fetchQuestions]);

  const handleSwitchTab = (tab: DetailTab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'edit' ? { tab: 'edit' } : {}, { replace: true });
  };

  const handleStart = () => {
    if (!setId || !questionSet || currentQuestions.length === 0) return;
    startQuiz(questionSet.name, currentQuestions, {
      setId,
      totalQuestions: Math.min(totalQuestions, currentQuestions.length),
      timePerQuestion,
      shuffleQuestions,
      shuffleOptions,
    });
    navigate(`/quiz/${setId}`);
  };

  const handleExportJson = () => {
    if (!questionSet) return;
    const blob = new Blob(
      [JSON.stringify({ set: questionSet, questions: currentQuestions }, null, 2)],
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

      {activeTab === 'quiz' ? (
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

          <div className="grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Số câu muốn ôn
              </label>
              <select
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {[10, 20, 40, 60].map((num) => (
                  <option key={num} value={num}>
                    {num} câu
                  </option>
                ))}
                <option value={currentQuestions.length}>
                  Tất cả ({currentQuestions.length} câu)
                </option>
              </select>
            </div>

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
              disabled={currentQuestions.length === 0}
              onClick={handleStart}
            >
              <Play className="h-4 w-4" />
              Bắt đầu làm bài
            </Button>
          </div>
        </Card>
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
