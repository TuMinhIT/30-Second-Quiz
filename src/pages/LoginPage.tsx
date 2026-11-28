import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { Clock, FileText, Sparkles, User } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { isFirebaseConfigured } from '@/services/firebase';
import { useAuthStore } from '@/store/authStore';

export function LoginPage() {
  const user = useAuthStore((s) => s.user);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const loginWithUsername = useAuthStore((s) => s.loginWithUsername);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);
  const clearError = useAuthStore((s) => s.clearError);

  const [username, setUsername] = useState('');

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleUsernameSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loginWithUsername(username);
  };

  return (
    <div className="mx-auto flex max-w-md flex-col items-center justify-center py-8">
      <Card className="w-full p-6 text-center sm:p-8">
        <img
          src="/logo.jpg"
          alt="30-Second Quiz"
          className="mx-auto mb-4 h-16 w-16 rounded-2xl object-cover shadow-sm"
        />
        <h1 className="text-2xl font-bold text-slate-900">30-Second Quiz</h1>
        <p className="mt-2 text-sm text-slate-600">
          Biến file Word trắc nghiệm thành bài thi thử với bộ đếm 30 giây/câu và
          lưu trữ bộ đề riêng theo tài khoản của bạn.
        </p>

        <div className="mt-5 space-y-2 text-left text-sm text-slate-600">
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
            <span>Lưu trữ bộ đề riêng biệt &amp; theo dõi tiến độ</span>
          </div>
        </div>

        {!isFirebaseConfigured && (
          <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-left text-xs text-amber-800">
            Chưa cấu hình biến môi trường Firebase trong <code>.env</code>. Hãy
            copy từ <code>.env.example</code> và điền Firebase Config trước khi
            sử dụng.
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleUsernameSubmit} className="mt-6 space-y-3 text-left">
          <div>
            <label
              htmlFor="username-input"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Đăng nhập bằng tên người dùng
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="username-input"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (error) clearError();
                }}
                placeholder="VD: Minh Tú, minhtu01..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                autoComplete="username"
              />
            </div>
            <p className="mt-1.5 text-xs text-slate-500">
              Mỗi tên người dùng có thư viện bộ đề và lịch sử riêng. Nhập lại
              đúng tên đã tạo để truy cập từ thiết bị khác.
            </p>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            loading={loading}
            disabled={!isFirebaseConfigured || username.trim().length < 2}
          >
            Đăng nhập bằng tên này
          </Button>
        </form>

        <div className="my-4 flex items-center gap-3">
          <div className="h-px flex-1 bg-slate-200" />
          <span className="text-xs text-slate-400">hoặc</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <Button
          type="button"
          variant="outline"
          size="md"
          className="w-full"
          loading={loading}
          disabled={!isFirebaseConfigured}
          onClick={() => void loginWithGoogle()}
        >
          Đăng nhập với Google
        </Button>
        <p className="mt-2 text-[11px] text-slate-400">
          Nếu mở link từ Zalo/Messenger trên điện thoại, hãy dùng tên người dùng
          ở trên hoặc mở trang bằng Safari/Chrome.
        </p>
      </Card>
    </div>
  );
}
