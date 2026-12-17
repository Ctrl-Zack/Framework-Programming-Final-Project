import { request } from '../client';
import { upload, fileForm, type OnProgress } from '../upload';
import type { Collaborator, Invite, Paginated, PlaylistDetail, PlaylistSummary } from '../types';
import { toQuery } from './browse';

export type Visibility = PlaylistSummary['visibility'];
export type CollaboratorRole = Collaborator['role'];

/** Body of POST /playlists and PATCH /playlists/:id (ARCHITECTURE 7.6). */
export type PlaylistFields = {
  title: string;
  description?: string;
  visibility?: Visibility;
  cassetteColor?: string;
  allowDuplicates?: boolean;
};

export const playlistsApi = {
  mine: (scope: 'owned' | 'shared' | 'all', page = 1, limit = 20) =>
    request<Paginated<PlaylistSummary>>('GET', `/me/playlists${toQuery({ scope, page, limit })}`),
  get: (id: string) => request<PlaylistDetail>('GET', `/playlists/${id}`),
  create: (body: PlaylistFields) => request<PlaylistDetail>('POST', '/playlists', { body }),
  update: (id: string, body: Partial<PlaylistFields>) =>
    request<PlaylistDetail>('PATCH', `/playlists/${id}`, { body }),
  remove: (id: string) => request<void>('DELETE', `/playlists/${id}`),
  uploadCover: (id: string, file: File, onProgress?: OnProgress) =>
    upload<PlaylistDetail>('POST', `/playlists/${id}/cover`, fileForm(file), onProgress),

  addTrack: (id: string, trackId: string) =>
    request<PlaylistDetail>('POST', `/playlists/${id}/tracks`, { body: { trackId } }),
  removeEntry: (id: string, entryId: string) =>
    request<PlaylistDetail>('DELETE', `/playlists/${id}/tracks/${entryId}`),
  reorder: (id: string, entryIds: string[]) =>
    request<PlaylistDetail>('PUT', `/playlists/${id}/tracks/order`, { body: { entryIds } }),

  invite: (id: string, username: string, role: CollaboratorRole) =>
    request<Collaborator>('POST', `/playlists/${id}/collaborators`, { body: { username, role } }),
  changeRole: (id: string, userId: string, role: CollaboratorRole) =>
    request<Collaborator>('PATCH', `/playlists/${id}/collaborators/${userId}`, { body: { role } }),
  /** The owner removes a collaborator, or a collaborator leaves (their own id). */
  removeCollaborator: (id: string, userId: string) =>
    request<void>('DELETE', `/playlists/${id}/collaborators/${userId}`),

  invites: () => request<Invite[]>('GET', '/me/invites'),
  accept: (playlistId: string) =>
    request<PlaylistSummary>('POST', `/me/invites/${playlistId}/accept`),
  decline: (playlistId: string) => request<void>('POST', `/me/invites/${playlistId}/decline`),
};
