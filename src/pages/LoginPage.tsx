import { useState, type FormEvent } from 'react';
import { Navigate } from 'react-router-dom';
import { Clock, FileText, Lock, Mail, Shield, Sparkles, User } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { isFirebaseConfigured } from '@/services/firebase';
import { useAuthStore } from '@/store/authStore';

type LoginMode = 'user' | 'admin';

export function LoginPage() {
  const user = useAuthStore((s) => s.user);
  const loading = useAuthStore((s) => s.loading);
  const error = useAuthStore((s) => s.error);
  const loginWithUsername = useAuthStore((s) => s.loginWithUsername);
  const loginAsAdmin = useAuthStore((s) => s.loginAsAdmin);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);
  const clearError = useAuthStore((s) => s.clearError);

  const [mode, setMode] = useState<LoginMode>('user');
  const [username, setUsername] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  if (user) {
    return <Navigate to={user.role === 'admin' ? '/admin' : '/'} replace />;
  }

  const handleModeChange = (nextMode: LoginMode) => {
    setMode(nextMode);
    if (error) clearError();
  };

  const handleUsernameSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loginWithUsername(username);
  };

  const handleAdminSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void loginAsAdmin(adminEmail, adminPassword);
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

        <div className="mt-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => handleModeChange('user')}
            className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mode === 'user'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            Người dùng
          </button>
          <button
            type="button"
            onClick={() => handleModeChange('admin')}
            className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-semibold transition-colors ${
              mode === 'admin'
                ? 'bg-white text-primary-700 shadow-sm'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            Quản trị (Admin)
          </button>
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

        {mode === 'user' ? (
          <>
            <form
              onSubmit={handleUsernameSubmit}
              className="mt-5 space-y-3 text-left"
            >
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
                  Mỗi tên người dùng có thư viện bộ đề và lịch sử riêng. Nhập
                  lại đúng tên đã tạo để truy cập từ thiết bị khác.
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
              Nếu mở link từ Zalo/Messenger trên điện thoại, hãy dùng tên người
              dùng ở trên hoặc mở trang bằng Safari/Chrome.
            </p>
          </>
        ) : (
          <form onSubmit={handleAdminSubmit} className="mt-5 space-y-3 text-left">
            <div>
              <label
                htmlFor="admin-email-input"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Email Admin
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-email-input"
                  type="email"
                  value={adminEmail}
                  onChange={(e) => {
                    setAdminEmail(e.target.value);
                    if (error) clearError();
                  }}
                  placeholder="admin@example.com"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  autoComplete="email"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password-input"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="admin-password-input"
                  type="password"
                  value={adminPassword}
                  onChange={(e) => {
                    setAdminPassword(e.target.value);
                    if (error) clearError();
                  }}
                  placeholder="Nhập mật khẩu Admin..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/20"
                  autoComplete="current-password"
                  required
                />
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={loading}
              disabled={
                !isFirebaseConfigured ||
                !adminEmail.trim() ||
                !adminPassword
              }
            >
              <Shield className="h-4 w-4" />
              Đăng nhập trang Admin
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
