import { request } from '../client';
import type { AlbumDetail, ArtistDetail, Genre, TrackDetail } from '../types';

export const catalogApi = {
  genres: () => request<Genre[]>('GET', '/genres'),
  artist: (slug: string) => request<ArtistDetail>('GET', `/artists/${encodeURIComponent(slug)}`),
  album: (id: string) => request<AlbumDetail>('GET', `/albums/${id}`),
  track: (id: string) => request<TrackDetail>('GET', `/tracks/${id}`),
};
