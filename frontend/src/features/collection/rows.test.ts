import { describe, expect, it } from 'vitest';
import type { PlaylistSummary } from '@/api/types';
import { arrangeRows, mixtapeRow, type CollectionRow } from './rows';

const row = (title: string, keywords = title): CollectionRow => ({
  id: title,
  title,
  meta: '',
  to: '/',
  imageUrl: null,
  keywords,
});

describe('arrangeRows', () => {
  const rows = [row('rain tapes', 'rain tapes Sari'), row('Bus Ride'), row('ambient')];

  it('keeps the server order when no filter and Recent', () => {
    expect(arrangeRows(rows, '', 'recent').map((r) => r.title)).toEqual([
      'rain tapes',
      'Bus Ride',
      'ambient',
    ]);
  });

  it('sorts A to Z without caring about case', () => {
    expect(arrangeRows(rows, '', 'az').map((r) => r.title)).toEqual([
      'ambient',
      'Bus Ride',
      'rain tapes',
    ]);
  });

  it('filters on name and owner or artist, any case, ignoring spaces around', () => {
    expect(arrangeRows(rows, '  SARI ', 'recent').map((r) => r.title)).toEqual(['rain tapes']);
    expect(arrangeRows(rows, 'zzz', 'recent')).toEqual([]);
  });
});

describe('mixtapeRow', () => {
  const mixtape = {
    id: 'm1',
    title: 'Night bus',
    coverUrl: null,
    cassetteColor: '#3366cc',
    trackCount: 1,
    owner: { id: 'u2', displayName: 'Sari' },
  } as PlaylistSummary;

  it('says how many tracks for my own mixtape, and who shared it otherwise', () => {
    expect(mixtapeRow(mixtape, 'u2').meta).toBe('1 track');
    expect(mixtapeRow(mixtape, 'u1').meta).toBe('Shared by Sari');
  });
});
