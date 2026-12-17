import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/components/layout/AppLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { Placeholder } from '@/components/Placeholder';
import { RequireAuth, RequireRole } from '@/components/RequireAuth';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/features/auth/VerifyEmailPage';
import { AlbumPage } from '@/features/album/AlbumPage';
import { ArtistPage } from '@/features/artist/ArtistPage';
import { HomePage } from '@/features/home/HomePage';
import { NotFoundPage } from '@/features/NotFoundPage';
import { SearchPage } from '@/features/search/SearchPage';

// Routes from FRONTEND_PLAN section 6. Screens marked Placeholder are built in later F1 parts.
export const router = createBrowserRouter([
  {
    element: <AuthLayout />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/register', element: <RegisterPage /> },
      { path: '/verify-email', element: <VerifyEmailPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/search', element: <SearchPage /> },
      { path: '/album/:id', element: <AlbumPage /> },
      { path: '/artist/:slug', element: <ArtistPage /> },
      { path: '/mixtape/:id', element: <Placeholder title="Mixtape" /> },
      {
        path: '/library',
        element: (
          <RequireAuth>
            <Placeholder title="Library" />
          </RequireAuth>
        ),
      },
      {
        path: '/history',
        element: (
          <RequireAuth>
            <Placeholder title="History" />
          </RequireAuth>
        ),
      },
      {
        path: '/settings',
        element: (
          <RequireAuth>
            <Placeholder title="Settings" />
          </RequireAuth>
        ),
      },
      {
        path: '/studio/*',
        element: (
          <RequireRole roles={['ARTIST']}>
            <Placeholder title="Studio" />
          </RequireRole>
        ),
      },
      {
        path: '/admin/*',
        element: (
          <RequireRole roles={['ADMIN']}>
            <Placeholder title="Admin" />
          </RequireRole>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
