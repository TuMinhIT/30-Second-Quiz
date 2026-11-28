import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  History,
  Home,
  LogOut,
  Shield,
  Upload,
  User,
} from 'lucide-react';
import { isAdminUser } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';
import { Button } from '@/components/ui/Button';

const navLinkClass = ({ isActive }: { isActive: boolean }): string =>
  `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-primary-50 text-primary-700'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`;

export function MainLayout() {
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <Link
            to="/"
            className="flex items-center gap-2 text-lg font-bold text-primary-600"
          >
            <img
              src="/logo.jpg"
              alt="30-Second Quiz"
              className="h-8 w-8 rounded-lg object-cover"
            />
            <span className="hidden sm:inline">30-Second Quiz</span>
          </Link>

          {user && (
            <nav className="flex items-center gap-1 overflow-x-auto">
              <NavLink to="/" end className={navLinkClass}>
                <Home className="h-4 w-4" />
                <span className="hidden md:inline">Trang chủ</span>
              </NavLink>
              <NavLink to="/upload" className={navLinkClass}>
                <Upload className="h-4 w-4" />
                <span className="hidden md:inline">Upload Word</span>
              </NavLink>
              <NavLink to="/history" className={navLinkClass}>
                <History className="h-4 w-4" />
                <span className="hidden md:inline">Lịch sử</span>
              </NavLink>
              <NavLink to="/dashboard" className={navLinkClass}>
                <BarChart3 className="h-4 w-4" />
                <span className="hidden md:inline">Thống kê</span>
              </NavLink>
              {isAdminUser(user) && (
                <NavLink to="/admin" className={navLinkClass}>
                  <Shield className="h-4 w-4" />
                  <span className="hidden md:inline">Admin</span>
                </NavLink>
              )}
            </nav>
          )}

          {user && (
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 sm:bg-transparent sm:px-0 sm:py-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName ?? 'User'}
                    className="h-6 w-6 rounded-full border border-slate-200 sm:h-7 sm:w-7"
                  />
                ) : isAdminUser(user) ? (
                  <Shield className="h-4 w-4 text-primary-600" />
                ) : (
                  <User className="h-4 w-4 text-slate-500" />
                )}
                <span className="max-w-[90px] truncate text-xs font-medium text-slate-700 sm:max-w-[140px] sm:text-sm">
                  {user.displayName ?? user.email}
                </span>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void logout()}
                title="Đăng xuất / Đổi người dùng"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
