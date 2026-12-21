import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { publicAlbumWhere, publicTrackWhere } from '../catalog/visibility';
import { PrismaService } from '../prisma/prisma.service';
import { SuggestQueryDto } from './dto/search.dto';
import {
  albumSuggestionSelect,
  albumToSuggestion,
  artistSuggestionSelect,
  artistToSuggestion,
  playlistSuggestionSelect,
  playlistToSuggestion,
  SearchSuggestion,
  SuggestionKind,
  trackSuggestionSelect,
  trackToSuggestion,
} from './suggestions.mapper';

// A name is suggested when its word similarity to the query reaches this value
// (0.3 still catches typos like "mroning" for "Morning"), or when it contains the query.
const MIN_SCORE = 0.3;

type Ranked = { kind: SuggestionKind; id: string; score: number };

@Injectable()
export class SuggestionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** The public names closest to `q` across tracks, albums, artists and mixtapes, best first. */
  async suggest(q: SuggestQueryDto): Promise<SearchSuggestion[]> {
    const ranked = await this.rank(q.q, q.limit);
    return this.load(ranked);
  }

  /**
   * One SQL query ranks every kind together with pg_trgm's word_similarity, which compares
   * the query with the best-matching part of the name, so "morn" scores high for "Morning Pop".
   * The WHERE clauses repeat the public visibility rule of catalog/visibility.ts in SQL,
   * because the limit must apply after filtering.
   */
  private rank(text: string, limit: number): Promise<Ranked[]> {
    return this.prisma.$queryRaw<Ranked[]>(Prisma.sql`
      SELECT kind, id, score FROM (
        SELECT 'track' AS kind, t.id, t.title AS name, word_similarity(${text}, t.title) AS score
          FROM "Track" t JOIN "Album" a ON a.id = t."albumId"
          WHERE t.hidden = false AND t."audioId" IS NOT NULL
            AND a.status = 'PUBLISHED' AND a."publishedAt" IS NOT NULL AND a."deletedAt" IS NULL
        UNION ALL
        SELECT 'album', a.id, a.title, word_similarity(${text}, a.title)
          FROM "Album" a
          WHERE a.status = 'PUBLISHED' AND a."publishedAt" IS NOT NULL AND a."deletedAt" IS NULL
        UNION ALL
        SELECT 'artist', p.id, p."artistName", word_similarity(${text}, p."artistName")
          FROM "ArtistProfile" p
        UNION ALL
        SELECT 'playlist', pl.id, pl.title, word_similarity(${text}, pl.title)
          FROM "Playlist" pl
          WHERE pl.visibility = 'PUBLIC'
      ) candidates
      WHERE score >= ${MIN_SCORE} OR strpos(lower(name), lower(${text})) > 0
      ORDER BY score DESC, name ASC, id ASC
      LIMIT ${limit}
    `);
  }

  /** Loads the display fields of the ranked ids and keeps the ranking order. */
  private async load(ranked: Ranked[]): Promise<SearchSuggestion[]> {
    const idsOf = (kind: SuggestionKind) =>
      ranked.filter((r) => r.kind === kind).map((r) => r.id);
    // The Prisma visibility filters stay as the authority in case the SQL above drifts.
    const [tracks, albums, artists, playlists] = await Promise.all([
      this.prisma.track.findMany({
        where: { ...publicTrackWhere, id: { in: idsOf('track') } },
        select: trackSuggestionSelect,
      }),
      this.prisma.album.findMany({
        where: { ...publicAlbumWhere, id: { in: idsOf('album') } },
        select: albumSuggestionSelect,
      }),
      this.prisma.artistProfile.findMany({
        where: { id: { in: idsOf('artist') } },
        select: artistSuggestionSelect,
      }),
      this.prisma.playlist.findMany({
        where: { visibility: 'PUBLIC', id: { in: idsOf('playlist') } },
        select: playlistSuggestionSelect,
      }),
    ]);

    const byKey = new Map<string, Omit<SearchSuggestion, 'score'>>();
    for (const t of tracks) byKey.set(`track:${t.id}`, trackToSuggestion(t));
    for (const a of albums) byKey.set(`album:${a.id}`, albumToSuggestion(a));
    for (const a of artists) byKey.set(`artist:${a.id}`, artistToSuggestion(a));
    for (const p of playlists)
      byKey.set(`playlist:${p.id}`, playlistToSuggestion(p));

    return ranked.flatMap((r) => {
      const suggestion = byKey.get(`${r.kind}:${r.id}`);
      // Rounded so the response stays readable; the order was already decided in SQL.
      const score = Math.round(r.score * 100) / 100;
      return suggestion ? [{ ...suggestion, score }] : [];
    });
  }
}
