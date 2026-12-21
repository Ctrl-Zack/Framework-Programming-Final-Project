import { describe, expect, it } from 'vitest';
import type { SearchSuggestion } from '@/api/types';
import { suggestionDetail, suggestionPath } from './suggestions';

const make = (kind: SearchSuggestion['kind'], subtitle: string | null): SearchSuggestion => ({
  kind,
  id: 'id-1',
  name: 'Name',
  subtitle,
  imageUrl: null,
  targetId: 'target',
  score: 0.8,
});

describe('suggestions', () => {
  it('opens the album for tracks and albums, the artist by slug and the mixtape', () => {
    expect(suggestionPath(make('track', 'A'))).toBe('/album/target');
    expect(suggestionPath(make('album', 'A'))).toBe('/album/target');
    expect(suggestionPath(make('artist', null))).toBe('/artist/target');
    expect(suggestionPath(make('playlist', 'fan'))).toBe('/mixtape/target');
  });

  it('describes the kind and, when there is one, the subtitle', () => {
    expect(suggestionDetail(make('track', 'Alpha Waves'))).toBe('Track · Alpha Waves');
    expect(suggestionDetail(make('playlist', 'fan_one'))).toBe('Mixtape · fan_one');
    expect(suggestionDetail(make('artist', null))).toBe('Artist');
  });
});
