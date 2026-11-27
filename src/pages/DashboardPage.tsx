import { useEffect, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { getQuizSessionsByUser } from '@/services/quizService';
import { useAuthStore } from '@/store/authStore';
import type { QuizSession } from '@/types';
import { aggregateQuizStats } from '@/utils/quizScorer';

export function DashboardPage() {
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
    return <Spinner label="Đang tổng hợp thống kê..." />;
  }

  const stats = aggregateQuizStats(sessions);
  const chartData = [...sessions]
    .reverse()
    .slice(-15)
    .map((s, idx) => ({
      name: `#${idx + 1}`,
      score: s.percentage,
    }));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Thống kê tiến độ</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <p className="text-xs font-medium text-slate-500">Số bài đã làm</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.totalSessions}
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">Điểm trung bình</p>
          <p className="mt-1 text-2xl font-bold text-primary-600">
            {stats.averageScore}%
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">Điểm cao nhất</p>
          <p className="mt-1 text-2xl font-bold text-success-600">
            {stats.bestScore}%
          </p>
        </Card>
        <Card>
          <p className="text-xs font-medium text-slate-500">
            Tổng câu đã trả lời
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.correctAnswers}/{stats.totalQuestionsAnswered}
          </p>
        </Card>
      </div>

      <Card className="p-6">
        <h2 className="mb-4 text-base font-bold text-slate-900">
          Biểu đồ điểm 15 lần làm bài gần nhất (%)
        </h2>
        {chartData.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            Chưa có dữ liệu biểu đồ. Hãy làm bài quiz để bắt đầu theo dõi.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                <YAxis domain={[0, 100]} stroke="#64748b" fontSize={12} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );
}
