import { describe, expect, it } from 'vitest';
import { readSearch, sameTabPlaceholder, writeSearch } from './searchParams';

describe('search URL state', () => {
  it('reads track filters, repeated genres and the page', () => {
    const { type, params } = readSearch(
      new URLSearchParams(
        'type=tracks&q=rain&genreId=1&genreId=5&yearFrom=2020&explicit=false&albumType=EP&sort=newest&order=asc&page=3',
      ),
    );
    expect(type).toBe('tracks');
    expect(params).toEqual({
      q: 'rain',
      genreId: [1, 5],
      yearFrom: 2020,
      explicit: false,
      albumType: 'EP',
      sort: 'newest',
      order: 'asc',
      page: 3,
    });
  });

  it('drops filters for other types, sorts for "all", and unknown values', () => {
    expect(
      readSearch(new URLSearchParams('type=albums&genreId=1&sort=duration&page=x')).params,
    ).toEqual({ page: 1 });
    expect(readSearch(new URLSearchParams('type=nope&q=a&sort=title')).params).toEqual({ q: 'a' });
    expect(readSearch(new URLSearchParams('type=nope')).type).toBe('all');
  });

  it('writes back without empty values and page 1', () => {
    const url = writeSearch('tracks', { q: 'rain', genreId: [1, 5], page: 1, yearTo: undefined });
    expect(url.toString()).toBe('type=tracks&q=rain&genreId=1&genreId=5');
    expect(writeSearch('all', {}).toString()).toBe('');
  });

  it('round-trips', () => {
    const state = readSearch(
      new URLSearchParams('type=tracks&q=x&genreId=2&minDuration=60&page=2'),
    );
    expect(readSearch(writeSearch(state.type, state.params))).toEqual(state);
  });
});

describe('search placeholder data', () => {
  const artists = { data: [{ id: 'a1', displayName: 'Artist' }] };

  it('keeps the previous result within the same tab (next page)', () => {
    const placeholder = sameTabPlaceholder('artists');
    expect(placeholder(artists, { queryKey: ['search', 'artists', { page: 1 }] })).toBe(artists);
  });

  it('drops the previous result when the tab changes', () => {
    // Artists shown as mixtape cards crashed the page (no trackCount).
    const placeholder = sameTabPlaceholder('playlists');
    expect(placeholder(artists, { queryKey: ['search', 'artists', {}] })).toBeUndefined();
  });

  it('has nothing to keep on the first load', () => {
    expect(sameTabPlaceholder('albums')(undefined, undefined)).toBeUndefined();
  });
});
