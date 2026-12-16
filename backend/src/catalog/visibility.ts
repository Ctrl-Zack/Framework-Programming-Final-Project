import { Prisma } from '@prisma/client';
import type { AuthUser } from '../common/guards/jwt-auth.guard';

// Public visibility rule (PRODUCT_SPEC.md section 7).
export const publicAlbumWhere = {
  status: 'PUBLISHED',
  publishedAt: { not: null },
  deletedAt: null,
} satisfies Prisma.AlbumWhereInput;
export const publicTrackWhere = {
  hidden: false,
  audioId: { not: null },
  album: publicAlbumWhere,
} satisfies Prisma.TrackWhereInput;

type AlbumVisibility = {
  status: string;
  publishedAt: Date | null;
  deletedAt: Date | null;
};

export const isAlbumPublic = (a: AlbumVisibility): boolean =>
  a.status === 'PUBLISHED' && a.publishedAt !== null && a.deletedAt === null;

export const isTrackPublic = (
  t: { hidden: boolean; audioId: string | null },
  album: AlbumVisibility,
): boolean => !t.hidden && t.audioId !== null && isAlbumPublic(album);

/** Owners and admins see everything that is not deleted, including drafts and hidden tracks. */
export const isPrivileged = (
  viewer: AuthUser | undefined,
  artistId: string,
): boolean =>
  !!viewer && (viewer.role === 'ADMIN' || viewer.artistId === artistId);
