import { useEffect } from 'react';
import { playerStore, usePlayer } from '@/stores/player';

/**
 * Media Session API: the operating system's media controls and lock screen show the track and
 * can play, pause, stop, skip and go back (FRONTEND_PLAN 5.3).
 */
export function useMediaSession() {
  const track = usePlayer((s) => s.queue[s.index]?.track);

  useEffect(() => {
    if (!('mediaSession' in navigator) || !track) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist.artistName,
      album: track.album.title,
      artwork: track.album.coverUrl
        ? [
            {
              src: new URL(track.album.coverUrl, location.origin).href,
              sizes: '640x640',
              type: 'image/webp',
            },
          ]
        : [],
    });
  }, [track]);

  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const p = () => playerStore.getState();
    const handlers: [MediaSessionAction, () => void][] = [
      ['play', () => p().toggle()],
      ['pause', () => p().toggle()],
      ['nexttrack', () => p().next()],
      ['previoustrack', () => p().previous()],
      ['stop', () => p().stop()],
    ];
    for (const [action, handler] of handlers)
      navigator.mediaSession.setActionHandler(action, handler);
    return () => {
      for (const [action] of handlers) navigator.mediaSession.setActionHandler(action, null);
    };
  }, []);
}
