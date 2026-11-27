import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { getQuizSessionsByUser } from '@/services/quizService';
import { useAuthStore } from '@/store/authStore';
import type { QuizSession } from '@/types';

export function HistoryPage() {
  const user = useAuthStore((s) => s.user);
  const [sessions, setSessions] = useState<QuizSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    void getQuizSessionsByUser(user.uid).then((list) => {
      setSessions(list);
      setLoading(false);
    });
  }, [user]);

  if (loading) {
    return <Spinner label="Đang tải lịch sử làm bài..." />;
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Lịch sử làm bài</h1>

      {sessions.length === 0 ? (
        <EmptyState
          icon={<History className="h-10 w-10" />}
          title="Chưa có lịch sử làm bài"
          description="Hoàn thành bài quiz đầu tiên để xem lại kết quả và phân tích câu sai."
          action={
            <Link to="/">
              <Button>Chọn bộ câu hỏi</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => (
            <Card
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-4"
            >
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  {session.setName}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Thời gian: {session.duration}s •{' '}
                  {session.completedAt?.toDate().toLocaleString('vi-VN') ?? ''}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <Badge
                  variant={
                    session.percentage >= 80
                      ? 'success'
                      : session.percentage >= 50
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {session.score}/{session.totalQuestions} ({session.percentage}
                  %)
                </Badge>
                <Link to={`/result/${session.id}`}>
                  <Button variant="outline" size="sm">
                    Xem chi tiết
                  </Button>
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
