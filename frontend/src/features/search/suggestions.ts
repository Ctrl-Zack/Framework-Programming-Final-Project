import type { SearchSuggestion } from '@/api/types';

/** Suggestions start once this many characters are typed (the API rejects fewer). */
export const SUGGEST_MIN_LENGTH = 2;

const KIND_LABELS: Record<SearchSuggestion['kind'], string> = {
  track: 'Track',
  album: 'Album',
  artist: 'Artist',
  playlist: 'Mixtape',
};

/** The page a suggestion opens: a track opens its album. */
export function suggestionPath(s: SearchSuggestion): string {
  switch (s.kind) {
    case 'track':
    case 'album':
      return `/album/${s.targetId}`;
    case 'artist':
      return `/artist/${s.targetId}`;
    case 'playlist':
      return `/mixtape/${s.targetId}`;
  }
}

/** "Track · Alpha Waves", or just "Artist". */
export function suggestionDetail(s: SearchSuggestion): string {
  return [KIND_LABELS[s.kind], s.subtitle].filter(Boolean).join(' · ');
}
