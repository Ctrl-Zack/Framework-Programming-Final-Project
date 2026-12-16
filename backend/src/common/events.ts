// Domain event names and payloads. Services emit with `await this.events.emitAsync(...)`;
// mail listeners (B10) subscribe to them. Nothing breaks if no listener exists yet.
export const EVENTS = {
  authVerifyEmail: 'auth.verify_email',
  authPasswordReset: 'auth.password_reset',
  storageThresholdCrossed: 'storage.threshold_crossed',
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
