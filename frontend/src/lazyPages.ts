import { lazy } from 'react';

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
export const MixtapePage = lazy(() =>
  import('@/features/mixtapes/MixtapePage').then((m) => ({ default: m.MixtapePage })),
);
export const BlendsPage = lazy(() =>
  import('@/features/blends/BlendsPage').then((m) => ({ default: m.BlendsPage })),
);
export const BlendPage = lazy(() =>
  import('@/features/blends/BlendPage').then((m) => ({ default: m.BlendPage })),
);
export const JoinBlendPage = lazy(() =>
  import('@/features/blends/JoinBlendPage').then((m) => ({ default: m.JoinBlendPage })),
);
