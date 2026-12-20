import { request } from '../client';

export type StreamUrl = { url: string; previewOnly: boolean; expiresAt: string | null };

export const streamApi = {
  streamUrl: (trackId: string) => request<StreamUrl>('GET', `/tracks/${trackId}/stream-url`),
  reportPlay: (trackId: string, listenedSec: number) =>
    request<{ counted: boolean }>('POST', `/tracks/${trackId}/plays`, { body: { listenedSec } }),
};
