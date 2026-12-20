import type { CollabRole, ReleaseStatus } from '@prisma/client';

// Domain event names and payloads. Services emit with `await this.events.emitAsync(...)`;
// mail listeners (B10) subscribe to them. Nothing breaks if no listener exists yet.
export const EVENTS = {
  authVerifyEmail: 'auth.verify_email',
  authPasswordReset: 'auth.password_reset',
  storageThresholdCrossed: 'storage.threshold_crossed',
  releaseSubmitted: 'release.submitted',
  releaseStatusChanged: 'release.status_changed',
  releasePublished: 'release.published',
  playlistInvited: 'playlist.invited',
  blendInvited: 'blend.invited',
  blendActivated: 'blend.activated',
} as const;

/** `token` is the raw token for the email link; only its hash is stored. */
export type AuthEmailEvent = {
  email: string;
  displayName: string;
  token: string;
};
export type StorageThresholdCrossedEvent = {
  artistId: string;
  usedBytes: number;
  quotaBytes: number;
};
export type ReleaseSubmittedEvent = { albumId: string };
/** `actorId` is null for system changes. */
export type ReleaseStatusChangedEvent = {
  albumId: string;
  from: ReleaseStatus;
  to: ReleaseStatus;
  reason: string | null;
  actorId: string | null;
};
/** The album became publicly visible (approved with a past date, or published by the job). */
export type ReleasePublishedEvent = { albumId: string };

export type PlaylistInvitedEvent = {
  playlistId: string;
  inviteeId: string;
  inviterId: string;
  role: CollabRole;
};

export type BlendInvitedEvent = {
  blendId: string;
  inviteeId: string;
  inviterId: string;
};

export type BlendActivatedEvent = {
  blendId: string;
  joinedUserId: string;
};
