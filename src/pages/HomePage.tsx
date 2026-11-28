import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BookOpen, Pencil, Play, Search, Trash2, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { useAuthStore } from '@/store/authStore';
import { useQuestionSetStore } from '@/store/questionSetStore';
import {
  clearSavedQuizDraft,
  getSavedQuizDraft,
  useQuizStore,
  type SavedQuizDraft,
} from '@/store/quizStore';

export function HomePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { sets, loading, error, fetchSets, removeSet } = useQuestionSetStore();
  const restoreDraft = useQuizStore((s) => s.restoreDraft);

  const [keyword, setKeyword] = useState('');
  const [savedDraft, setSavedDraft] = useState<SavedQuizDraft | null>(null);

  useEffect(() => {
    if (!user?.uid) return;
    void fetchSets(user.uid);
    setSavedDraft(getSavedQuizDraft(user.uid));
  }, [user?.uid, fetchSets]);

  const filteredSets = sets.filter((item) =>
    item.name.toLowerCase().includes(keyword.trim().toLowerCase())
  );

  const handleResumeDraft = () => {
    if (!savedDraft) return;
    restoreDraft(savedDraft);
    navigate(`/quiz/${savedDraft.setId}`);
  };

  const handleDiscardDraft = () => {
    if (!user?.uid) return;
    clearSavedQuizDraft(user.uid);
    setSavedDraft(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Thư viện bộ đề của {user?.displayName ?? 'bạn'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Bộ đề được lưu trữ riêng theo tài khoản. Chọn bộ câu hỏi có sẵn
            hoặc upload file Word (.docx) mới.
          </p>
        </div>
        <Link to="/upload">
          <Button>
            <Upload className="h-4 w-4" />
            Upload file Word
          </Button>
        </Link>
      </div>

      {savedDraft && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-amber-300 bg-amber-50/70 p-4">
          <div>
            <p className="text-sm font-bold text-amber-900">
              Bạn có bài làm đang dở: {savedDraft.setName}
            </p>
            <p className="text-xs text-amber-800">
              Đã hoàn thành {savedDraft.answers.length}/
              {savedDraft.questions.length} câu (chế độ{' '}
              {savedDraft.mode === 'practice' ? 'Luyện tập' : 'Thi thử'})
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

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="Tìm kiếm bộ câu hỏi..."
          className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
        />
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <Spinner label="Đang tải danh sách bộ đề..." />
      ) : filteredSets.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-10 w-10" />}
          title="Chưa có bộ câu hỏi nào"
          description="Hãy upload file Word (.docx) để tự động trích xuất câu hỏi và bắt đầu ôn tập."
          action={
            <Link to="/upload">
              <Button>Upload bộ đề đầu tiên</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredSets.map((setItem) => (
            <Card
              key={setItem.id}
              className="flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    {setItem.name}
                  </h2>
                  <Badge variant="primary">
                    {setItem.totalQuestions} câu
                  </Badge>
                </div>
                {setItem.description && (
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                    {setItem.description}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <Link to={`/sets/${setItem.id}`}>
                    <Button size="sm">
                      <Play className="h-3.5 w-3.5" />
                      Làm bài
                    </Button>
                  </Link>
                  <Link to={`/sets/${setItem.id}?tab=edit`}>
                    <Button variant="outline" size="sm">
                      <Pencil className="h-3.5 w-3.5" />
                      Tìm &amp; sửa
                    </Button>
                  </Link>
                </div>

                {user?.uid === setItem.ownerId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void removeSet(setItem.id)}
                    title="Xóa bộ đề"
                  >
                    <Trash2 className="h-4 w-4 text-slate-400 hover:text-danger-600" />
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
