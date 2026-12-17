import { request } from '../client';

/** Guests get `previewOnly: true` and no token; the server sends only about the first 30 s. */
export type StreamUrl = { url: string; previewOnly: boolean; expiresAt: string | null };

export const streamApi = {
  streamUrl: (trackId: string) => request<StreamUrl>('GET', `/tracks/${trackId}/stream-url`),
  reportPlay: (trackId: string, listenedSec: number) =>
    request<{ counted: boolean }>('POST', `/tracks/${trackId}/plays`, { body: { listenedSec } }),
};
