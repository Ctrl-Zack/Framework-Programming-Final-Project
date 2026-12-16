// Domain event names and payloads. Services emit with `await this.events.emitAsync(...)`;
// mail listeners (B10) subscribe to them.
export const EVENTS = {
  storageThresholdCrossed: 'storage.threshold_crossed',
} as const;

export type StorageThresholdCrossedEvent = {
  artistId: string;
  usedBytes: number;
  quotaBytes: number;
};
