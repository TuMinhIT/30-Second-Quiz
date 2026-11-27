import { Navigate } from 'react-router-dom';
import { Clock, FileText, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { isFirebaseConfigured } from '@/services/firebase';
import { useAuthStore } from '@/store/authStore';

export function LoginPage() {
  const user = useAuthStore((s) => s.user);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);

  if (user) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center py-10">
      <Card className="w-full p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-600 text-xl font-bold text-white shadow-sm">
          30s
        </div>
        <h1 className="text-2xl font-bold text-slate-900">30-Second Quiz</h1>
        <p className="mt-2 text-sm text-slate-600">
          Biến file Word trắc nghiệm thành bài thi thử với bộ đếm 30 giây/câu và
          lưu tiến độ trên đám mây.
        </p>

        <div className="mt-6 space-y-2.5 text-left text-sm text-slate-600">
          <div className="flex items-center gap-2.5">
            <FileText className="h-4 w-4 shrink-0 text-primary-600" />
            <span>Tự động đọc câu hỏi &amp; đáp án từ file .docx</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 shrink-0 text-primary-600" />
            <span>Luyện phản xạ nhanh với bộ đếm 30 giây mỗi câu</span>
          </div>
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-primary-600" />
            <span>Ôn lại câu sai &amp; theo dõi biểu đồ tiến độ</span>
          </div>
        </div>

        {!isFirebaseConfigured && (
          <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-left text-xs text-amber-800">
            Chưa cấu hình biến môi trường Firebase trong <code>.env.local</code>.
            Hãy copy từ <code>.env.example</code> và điền Firebase Config trước
            khi đăng nhập.
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <Button
          size="lg"
          className="mt-6 w-full"
          loading={loading}
          disabled={!isFirebaseConfigured}
          onClick={() => void loginWithGoogle()}
        >
          Đăng nhập với Google
        </Button>
      </Card>
    </div>
  );
}
