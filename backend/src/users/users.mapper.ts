import { ArtistProfile, FileAsset, Role, User } from '@prisma/client';
import { imageUrl } from '../common/mappers/urls';

export type UserRef = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
};

export type Me = UserRef & {
  email: string;
  role: Role;
  bio: string | null;
  emailVerified: boolean;
  emailPrefs: { newReleases: boolean; weeklyReport: boolean };
  artist: {
    id: string;
    artistName: string;
    slug: string;
    storageUsedBytes: number;
    storageQuotaBytes: number;
  } | null;
  createdAt: string;
};

export type UserWithRelations = User & {
  artist: ArtistProfile | null;
  avatar: FileAsset | null;
};

export function toUserRef(
  user: Pick<User, 'id' | 'username' | 'displayName'> & {
    avatar: FileAsset | null;
  },
): UserRef {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    avatarUrl: imageUrl(user.avatar),
  };
}

export function toMe(user: UserWithRelations): Me {
  // emailPrefs is JSON in the database; missing keys mean "on" (the defaults).
  const prefs = (user.emailPrefs ?? {}) as {
    newReleases?: boolean;
    weeklyReport?: boolean;
  };
  return {
    ...toUserRef(user),
    email: user.email,
    role: user.role,
    bio: user.bio,
    emailVerified: user.emailVerifiedAt !== null,
    emailPrefs: {
      newReleases: prefs.newReleases !== false,
      weeklyReport: prefs.weeklyReport !== false,
    },
    artist: user.artist
      ? {
          id: user.artist.id,
          artistName: user.artist.artistName,
          slug: user.artist.slug,
          storageUsedBytes: user.artist.storageUsedBytes,
          storageQuotaBytes: user.artist.storageQuotaBytes,
        }
      : null,
    createdAt: user.createdAt.toISOString(),
  };
}
