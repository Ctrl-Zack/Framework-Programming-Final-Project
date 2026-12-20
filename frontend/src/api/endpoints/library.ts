import { request } from '../client';

export const libraryApi = {
  likeTrack: (trackId: string, liked: boolean) =>
    request<void>(liked ? 'PUT' : 'DELETE', `/me/likes/tracks/${trackId}`),
  likedIds: (trackIds: string[]) =>
    request<{ likedIds: string[] }>(
      'GET',
      `/me/likes/tracks/check?ids=${trackIds.map(encodeURIComponent).join(',')}`,
    ),
  saveAlbum: (albumId: string, saved: boolean) =>
    request<void>(saved ? 'PUT' : 'DELETE', `/me/saved-albums/${albumId}`),
  followArtist: (artistId: string, following: boolean) =>
    request<void>(following ? 'PUT' : 'DELETE', `/me/following/${artistId}`),
};
