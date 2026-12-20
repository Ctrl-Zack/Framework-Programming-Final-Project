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
import { AlbumPage } from '@/features/album/AlbumPage';
import { ArtistPage } from '@/features/artist/ArtistPage';
import { HomePage } from '@/features/home/HomePage';
import { HistoryPage } from '@/features/library/HistoryPage';
import { LibraryPage } from '@/features/library/LibraryPage';
import { InvitesPage } from '@/features/mixtapes/InvitesPage';
import { NotFoundPage } from '@/features/NotFoundPage';
import { LyricsPage } from '@/features/player/LyricsPage';
import { SearchPage } from '@/features/search/SearchPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { StudioLayout } from '@/features/studio/StudioLayout';
import {
  AdminStatsPage,
  AlbumEditorPage,
  AlbumsListPage,
  AnalyticsPage,
  BlendPage,
  BlendsPage,
  JoinBlendPage,
  MixtapePage,
  ReportsPage,
  ReviewQueuePage,
  UsersPage,
} from '@/lazyPages';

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
      { path: '/blend/join/:code', element: <JoinBlendPage /> },
      {
        path: '/blends',
        element: (
          <RequireAuth>
            <BlendsPage />
          </RequireAuth>
        ),
      },
      {
        path: '/blend/:id',
        element: (
          <RequireAuth>
            <BlendPage />
          </RequireAuth>
        ),
      },
      { path: '/lyrics', element: <LyricsPage /> },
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
