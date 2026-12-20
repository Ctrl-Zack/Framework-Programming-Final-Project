import { request } from '../client';
import { upload, fileForm, type OnProgress } from '../upload';
import type {
  AlbumDetail,
  AlbumSummary,
  CassetteStyle,
  Paginated,
  ReleaseStatus,
  StatusLogEntry,
  TrackDetail,
  TrackSummary,
} from '../types';
import { toQuery } from './browse';

export type AlbumFields = {
  title: string;
  type: AlbumSummary['type'];
  genreId: number;
  releaseDate: string;
  description?: string;
  cassetteColor?: string;
  cassetteStyle?: CassetteStyle;
};

export type TrackFields = {
  title?: string;
  explicit?: boolean;
  lyrics?: string;
  syncedLyricsLrc?: string;
  trackNumber?: number;
  featuredArtistIds?: string[];
};

export const studioApi = {
  myAlbums: (status: ReleaseStatus | undefined, page: number) =>
    request<Paginated<AlbumSummary>>('GET', `/me/albums${toQuery({ status, page, limit: 20 })}`),
  createAlbum: (body: AlbumFields) => request<AlbumDetail>('POST', '/albums', { body }),
  updateAlbum: (id: string, body: Partial<AlbumFields>) =>
    request<AlbumDetail>('PATCH', `/albums/${id}`, { body }),
  deleteAlbum: (id: string) => request<void>('DELETE', `/albums/${id}`),
  uploadCover: (id: string, file: File, onProgress?: OnProgress) =>
    upload<AlbumDetail>('POST', `/albums/${id}/cover`, fileForm(file), onProgress),

  uploadTrack: (
    albumId: string,
    file: File,
    fields: {
      title: string;
      explicit: boolean;
      lyrics: string;
      syncedLyricsLrc?: string;
      peaks?: number[];
    },
    onProgress?: OnProgress,
  ) =>
    upload<TrackSummary>(
      'POST',
      `/albums/${albumId}/tracks`,
      fileForm(file, {
        title: fields.title,
        explicit: String(fields.explicit),
        ...(fields.lyrics ? { lyrics: fields.lyrics } : {}),
        ...(fields.syncedLyricsLrc ? { syncedLyricsLrc: fields.syncedLyricsLrc } : {}),
        ...(fields.peaks ? { peaks: JSON.stringify(fields.peaks) } : {}),
      }),
      onProgress,
    ),
  uploadTracks: (
    albumId: string,
    files: File[],
    onProgress?: OnProgress,
    peaksList?: (number[] | null)[],
  ) => {
    const form = new FormData();
    for (const file of files) form.append('files', file);
    if (peaksList?.some((p) => p !== null)) form.append('peaksList', JSON.stringify(peaksList));
    return upload<TrackSummary[]>('POST', `/albums/${albumId}/tracks/bulk`, form, onProgress);
  },
  updateTrack: (id: string, body: TrackFields) =>
    request<TrackDetail>('PATCH', `/tracks/${id}`, { body }),
  replaceAudio: (id: string, file: File, onProgress?: OnProgress, peaks?: number[]) =>
    upload<TrackDetail>(
      'PUT',
      `/tracks/${id}/audio`,
      fileForm(file, peaks ? { peaks: JSON.stringify(peaks) } : undefined),
      onProgress,
    ),
  setHidden: (id: string, hidden: boolean) =>
    request<TrackDetail>('PATCH', `/tracks/${id}/visibility`, { body: { hidden } }),
  deleteTrack: (id: string) => request<void>('DELETE', `/tracks/${id}`),

  submit: (id: string) =>
    request<AlbumDetail>('POST', `/albums/${id}/submit`, { body: { confirmRights: true } }),
  reopen: (id: string) => request<AlbumDetail>('POST', `/albums/${id}/reopen`),
  unpublish: (id: string) => request<AlbumDetail>('POST', `/albums/${id}/unpublish`),
  statusLog: (id: string) => request<StatusLogEntry[]>('GET', `/albums/${id}/status-log`),
};
