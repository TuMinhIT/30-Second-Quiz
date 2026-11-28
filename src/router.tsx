import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AdminRoute } from '@/components/layout/AdminRoute';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { MainLayout } from '@/components/layout/MainLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { Spinner } from '@/components/ui/Spinner';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';

const UploadPage = lazy(() =>
  import('@/pages/UploadPage').then((m) => ({ default: m.UploadPage }))
);
const SetDetailPage = lazy(() =>
  import('@/pages/SetDetailPage').then((m) => ({ default: m.SetDetailPage }))
);
const QuizPage = lazy(() =>
  import('@/pages/QuizPage').then((m) => ({ default: m.QuizPage }))
);
const ResultPage = lazy(() =>
  import('@/pages/ResultPage').then((m) => ({ default: m.ResultPage }))
);
const HistoryPage = lazy(() =>
  import('@/pages/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const DashboardPage = lazy(() =>
  import('@/pages/DashboardPage').then((m) => ({ default: m.DashboardPage }))
);
const AdminPage = lazy(() =>
  import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);

const withSuspense = (node: ReactNode) => (
  <Suspense fallback={<Spinner label="Đang tải trang..." />}>{node}</Suspense>
);

export const router = createBrowserRouter([
  {
    path: '/',
    element: <MainLayout />,
    children: [
      {
        path: 'login',
        element: <LoginPage />,
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            index: true,
            element: <HomePage />,
          },
          {
            path: 'upload',
            element: withSuspense(
              <ErrorBoundary fallbackTitle="Lỗi khi tải trang Upload Word">
                <UploadPage />
              </ErrorBoundary>
            ),
          },
          {
            path: 'sets/:setId',
            element: withSuspense(<SetDetailPage />),
          },
          {
            path: 'quiz/:setId',
            element: withSuspense(
              <ErrorBoundary fallbackTitle="Lỗi trong phiên làm bài Quiz">
                <QuizPage />
              </ErrorBoundary>
            ),
          },
          {
            path: 'result/:sessionId',
            element: withSuspense(<ResultPage />),
          },
          {
            path: 'history',
            element: withSuspense(<HistoryPage />),
          },
          {
            path: 'dashboard',
            element: withSuspense(<DashboardPage />),
          },
          {
            element: <AdminRoute />,
            children: [
              {
                path: 'admin',
                element: withSuspense(
                  <ErrorBoundary fallbackTitle="Lỗi khi tải trang Admin">
                    <AdminPage />
                  </ErrorBoundary>
                ),
              },
            ],
          },
        ],
      },
    ],
  },
]);
