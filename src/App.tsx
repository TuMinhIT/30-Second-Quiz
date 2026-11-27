import { RouterProvider } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { router } from '@/router';

export function App() {
  useAuth();
  return <RouterProvider router={router} />;
}
