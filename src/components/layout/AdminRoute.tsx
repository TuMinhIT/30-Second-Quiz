import { Link, Outlet } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Spinner } from '@/components/ui/Spinner';
import { isAdminUser } from '@/services/authService';
import { useAuthStore } from '@/store/authStore';

export function AdminRoute() {
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);

  if (!initialized) {
    return <Spinner label="Đang kiểm tra quyền Admin..." />;
  }

  if (!isAdminUser(user)) {
    return (
      <div className="mx-auto max-w-md py-12">
        <Card className="space-y-4 p-6 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-danger-600" />
          <h1 className="text-lg font-bold text-slate-900">
            Không có quyền truy cập
          </h1>
          <p className="text-sm text-slate-600">
            Trang này chỉ dành cho tài khoản Quản trị viên (Admin).
          </p>
          <Link to="/" className="inline-block">
            <Button>Quay về trang chủ</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return <Outlet />;
}
