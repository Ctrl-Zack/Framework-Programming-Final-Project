import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/components/layout/AppLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { RequireAuth, RequireRole } from '@/components/RequireAuth';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/features/auth/VerifyEmailPage';
import { AdminLayout } from '@/features/admin/AdminLayout';
import { AdminStatsPage } from '@/features/admin/AdminStatsPage';
import { ReportsPage } from '@/features/admin/ReportsPage';
import { ReviewQueuePage } from '@/features/admin/ReviewQueuePage';
import { UsersPage } from '@/features/admin/UsersPage';
import { AlbumPage } from '@/features/album/AlbumPage';
import { ArtistPage } from '@/features/artist/ArtistPage';
import { HomePage } from '@/features/home/HomePage';
import { HistoryPage } from '@/features/library/HistoryPage';
import { LibraryPage } from '@/features/library/LibraryPage';
import { InvitesPage } from '@/features/mixtapes/InvitesPage';
import { MixtapePage } from '@/features/mixtapes/MixtapePage';
import { NotFoundPage } from '@/features/NotFoundPage';
import { SearchPage } from '@/features/search/SearchPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { AlbumEditorPage } from '@/features/studio/AlbumEditorPage';
import { AlbumsListPage } from '@/features/studio/AlbumsListPage';
import { AnalyticsPage } from '@/features/studio/AnalyticsPage';
import { StudioLayout } from '@/features/studio/StudioLayout';

// Routes from FRONTEND_PLAN section 6.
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
      { path: '/mixtape/:id', element: <MixtapePage /> },
      {
        path: '/library',
        element: (
          <RequireAuth>
            <LibraryPage />
          </RequireAuth>
        ),
      },
      {
        path: '/history',
        element: (
          <RequireAuth>
            <HistoryPage />
          </RequireAuth>
        ),
      },
      {
        path: '/invites',
        element: (
          <RequireAuth>
            <InvitesPage />
          </RequireAuth>
        ),
      },
      {
        path: '/settings',
        element: (
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        ),
      },
      {
        path: '/studio',
        element: (
          <RequireRole roles={['ARTIST']}>
            <StudioLayout />
          </RequireRole>
        ),
        children: [
          { index: true, element: <AnalyticsPage /> },
          { path: 'albums', element: <AlbumsListPage /> },
          { path: 'albums/:id', element: <AlbumEditorPage /> },
        ],
      },
      {
        path: '/admin',
        element: (
          <RequireRole roles={['ADMIN']}>
            <AdminLayout />
          </RequireRole>
        ),
        children: [
          { index: true, element: <AdminStatsPage /> },
          { path: 'releases', element: <ReviewQueuePage /> },
          { path: 'reports', element: <ReportsPage /> },
          { path: 'users', element: <UsersPage /> },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
