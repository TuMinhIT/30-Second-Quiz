import { createBrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { MainLayout } from '@/components/layout/MainLayout';
import { ProtectedRoute } from '@/components/layout/ProtectedRoute';
import { DashboardPage } from '@/pages/DashboardPage';
import { HistoryPage } from '@/pages/HistoryPage';
import { HomePage } from '@/pages/HomePage';
import { LoginPage } from '@/pages/LoginPage';
import { QuizPage } from '@/pages/QuizPage';
import { ResultPage } from '@/pages/ResultPage';
import { SetDetailPage } from '@/pages/SetDetailPage';
import { UploadPage } from '@/pages/UploadPage';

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
            element: (
              <ErrorBoundary fallbackTitle="Lỗi khi tải trang Upload Word">
                <UploadPage />
              </ErrorBoundary>
            ),
          },
          {
            path: 'sets/:setId',
            element: <SetDetailPage />,
          },
          {
            path: 'quiz/:setId',
            element: (
              <ErrorBoundary fallbackTitle="Lỗi trong phiên làm bài Quiz">
                <QuizPage />
              </ErrorBoundary>
            ),
          },
          {
            path: 'result/:sessionId',
            element: <ResultPage />,
          },
          {
            path: 'history',
            element: <HistoryPage />,
          },
          {
            path: 'dashboard',
            element: <DashboardPage />,
          },
        ],
      },
    ],
  },
]);
