import type { AlbumDetail, TrackInAlbum, TrackSummary } from '@/api/types';

export function toTrackSummary(album: AlbumDetail, track: TrackInAlbum): TrackSummary {
  return {
    id: track.id,
    code: track.code,
    title: track.title,
    trackNumber: track.trackNumber,
    durationSec: track.durationSec,
    explicit: track.explicit,
    playCount: track.playCount,
    lyricsMode: track.lyricsMode,
    peaks: track.peaks ?? null,
    featuredArtists: track.featuredArtists,
    artist: album.artist,
    album: {
      id: album.id,
      title: album.title,
      coverUrl: album.coverUrl,
      cassette: album.cassette,
      releaseDate: album.releaseDate,
    },
  };
}
