import { lazy } from 'react';

// Studio and admin pages load in their own chunks (ADR-072): most visitors never open them, and
// the charts library they use is the largest dependency. Their layouts show a skeleton meanwhile.
export const AnalyticsPage = lazy(() =>
  import('@/features/studio/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
export const AlbumsListPage = lazy(() =>
  import('@/features/studio/AlbumsListPage').then((m) => ({ default: m.AlbumsListPage })),
);
export const AlbumEditorPage = lazy(() =>
  import('@/features/studio/AlbumEditorPage').then((m) => ({ default: m.AlbumEditorPage })),
);
export const AdminStatsPage = lazy(() =>
  import('@/features/admin/AdminStatsPage').then((m) => ({ default: m.AdminStatsPage })),
);
export const ReviewQueuePage = lazy(() =>
  import('@/features/admin/ReviewQueuePage').then((m) => ({ default: m.ReviewQueuePage })),
);
export const ReportsPage = lazy(() =>
  import('@/features/admin/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);
export const UsersPage = lazy(() =>
  import('@/features/admin/UsersPage').then((m) => ({ default: m.UsersPage })),
);
