# Ritmo: Architecture

This file is the **contract** between backend and frontend: system shape, modules, endpoints with exact status codes, and response shapes. The verbatim Prisma schema and backend build details are in `BACKEND_PLAN.md`; frontend details are in `FRONTEND_PLAN.md`.

## 1. System shape

```
Phase 1 (backend days)                         Phase 2 (frontend iterations)

Browser: Dev console (plain HTML/JS)           Browser: React 19 + Three.js SPA (Vite :5173)
  served by the API at http://localhost:3000     Vite proxy: /api and /uploads -> :3000 (same origin)
            \                                          /
             \  JSON + Bearer access token            /
              \ refresh cookie ritmo_rt on /api/auth /
               v                                    v
             NestJS 11 API (:3000, prefix /api)
               ThrottlerGuard -> JwtAuthGuard -> RolesGuard -> ValidationPipe
               -> Controller -> Service (ownership, state rules) -> Prisma 6 -> PostgreSQL 16 (:5433)
               Service -> EventEmitter -> Mail listeners -> MailService -> Mailpit SMTP (:1025, UI :8025)
               Service -> StorageService -> ./uploads/{audio,images}
               Cron jobs (Asia/Jakarta): release publisher, weekly report, admin digest, token cleanup
```

Images are served statically from `/uploads/images/...`. Audio is **never** served statically; only `GET /api/tracks/:id/stream` returns audio.

## 2. Stack

| Area | Backend | Frontend (phase 2) |
| --- | --- | --- |
| Runtime | Node.js 22 LTS, pnpm 10 | Same |
| Framework | NestJS 11 (Express 5) | React 19, Vite, TypeScript |
| Data | PostgreSQL 16, Prisma 6 | TanStack Query 5 |
| Auth | Own JWT guard with `@nestjs/jwt`, `@node-rs/argon2`, `cookie-parser` | Access token in memory, refresh via cookie |
| Files | Multer memory storage, own signature check, `sharp`, `music-metadata@7.14.0` | |
| Email | `nodemailer`, templates as TypeScript functions | |
| Jobs and events | `@nestjs/schedule`, `@nestjs/event-emitter` | |
| Hardening | `helmet`, `@nestjs/throttler`, `sanitize-html` | |
| 3D | | three, `@react-three/fiber` 9, `@react-three/drei` 10, GLB models |
| UI | | Tailwind CSS 4, motion, dnd-kit, Recharts, React Router 7, Zustand 5, React Hook Form + Zod |
| Tests | Jest 29, Supertest, `@nestjs/testing`, real `ritmo_test` DB | Vitest, Testing Library, Playwright smoke |

## 3. Backend modules

| Module | Responsibility |
| --- | --- |
| `prisma` | `PrismaService` (global) |
| `common` | Guards (`JwtAuthGuard`, `RolesGuard`), decorators (`@Public`, `@Roles`, `@CurrentUser`), `AllExceptionsFilter`, `SanitizeResponseInterceptor`, pagination, dates, slugify, sanitise, file signature check |
| `auth` | Register, login, refresh rotation, logout, verify email, reset password, lockout |
| `users` | `/me` profile, avatar, artist upgrade, account deletion |
| `files` | `StorageService` (disk), `MediaService` (sharp, music-metadata), quota accounting |
| `catalog` | Albums, tracks, covers, catalogue codes, artist pages, genres, mappers |
| `releases` | State machine, status log, admin review endpoints |
| `stream` | Stream URL tokens, range streaming, play counting, rollups |
| `search` | Search and browse |
| `playlists` | Playlists, entries, reorder, collaborators, invites |
| `library` | Likes, saves, follows, history, personal top stats |
| `analytics` | Artist KPIs, series, alerts |
| `admin` | Reports, user suspension, platform stats |
| `mail` | `MailService`, templates, event listeners |
| `jobs` | Cron jobs |
| `health` | `GET /health` |

Guards are global, in this order: `ThrottlerGuard`, `JwtAuthGuard`, `RolesGuard`. Routes are authenticated by default. `@Public()` routes still attach `req.user` when a valid token is present ("optional auth"), which is how public pages show owner-only data.

## 4. Data model (summary)

20 tables. Verbatim schema: `BACKEND_PLAN.md` section 3.

| Table | Purpose | Key relations and constraints |
| --- | --- | --- |
| `User` | Account, role, verification, suspension, lockout, email prefs | 1-1 `ArtistProfile`; avatar -> `FileAsset` |
| `RefreshToken` | Hashed refresh tokens with `familyId` | N-1 User |
| `EmailToken` | Hashed verify and reset tokens | N-1 User |
| `ArtistProfile` | Artist name, slug, storage used and quota | 1-N Album, Follow |
| `Genre` | Fixed list | 1-N Album |
| `Album` | Release: type, status, release date, cover, cassette colour and style, rights confirmation, soft delete | unique (artistId, slug); index (status, releaseDate) |
| `Track` | Code, number, duration, explicit, hidden, lyrics, audio, playCount | unique code; unique (albumId, trackNumber) |
| `TrackArtist` | Featured artists | PK (trackId, artistId) |
| `ReleaseStatusLog` | Every status change | N-1 Album, actor User |
| `Playlist` | Mixtape: visibility, cassette colour, duplicates flag, cover | N-1 owner User |
| `PlaylistTrack` | Ordered entry, `addedById` | index (playlistId, position), no unique on position |
| `PlaylistCollaborator` | Role and invite status | PK (playlistId, userId) |
| `Play` | One counted play with `listenerKey` | indexes on (trackId, playedAt), (userId, playedAt), (listenerKey, trackId, playedAt) |
| `TrackDailyStat` | Rollup: plays and unique listeners per track per Jakarta day | PK (trackId, date) |
| `TrackLike`, `AlbumSave`, `Follow` | Library relations | Composite PKs |
| `Report` | Content report and resolution | N-1 reporter, resolver |
| `FileAsset` | Every stored file: kind, path, MIME, size, owner | Named 1-1 relations to album cover, track audio, playlist cover, avatar |
| `CodeCounter` | Catalogue code sequence per year | PK year |

## 5. Key flows

**Auth.** Login checks lockout and suspension, verifies argon2id, issues an access JWT (`{ sub }`, 900 s) and a random refresh token stored as SHA-256 with a `familyId`. Refresh: unknown token 401; already revoked token revokes the family then 401; expired 401; otherwise revoke it, link `replacedById`, issue a new pair in the same family. The guard loads the user from the database on every request, so role changes and suspension apply immediately.

**Upload.** Multer (memory, per-route size limit, 413 on overflow) -> signature check (400) -> sharp or music-metadata (400 on bad image or audio) -> quota pre-check (413) -> write file under a UUID name -> transaction: create `FileAsset`, conditional quota increment (413 if it no longer fits), link to entity -> on any error delete the written file.

**Streaming.** `GET /tracks/:id/stream-url` returns `/api/tracks/:id/stream?token=<JWT>` for logged-in users (2-hour token bound to track and user) or a token-less URL for guests. The stream route verifies the token, checks visibility, parses `Range`, and answers 206 / 200 / 416. Guests are capped at `floor(size * 30 / duration)` bytes.

**Play counting.** `POST /tracks/:id/plays { listenedSec }`: reject `listenedSec > durationSec + 2` (400); not counted below the threshold or within 30 s of the same listener's previous play of that track. A counted play, in one transaction, inserts `Play`, increments `Track.playCount`, upserts `TrackDailyStat` (+1 plays, +1 unique listeners if it is this listener's first play of the track that Jakarta day).

**Release state machine.** One transition table in `ReleasesService`; every change writes `ReleaseStatusLog` and emits `release.status_changed`. Visibility is `PUBLISHED && publishedAt != null && deletedAt == null`.

**Events and mail.** Services `await emitAsync(event)`. Listeners build a template and call `MailService.send`, catching and logging any error, so an SMTP failure never fails the request.

## 6. Conventions

- Prefix `/api`. JSON only, except uploads (`multipart/form-data`) and audio.
- IDs are UUIDs (genres are integers). Invalid UUID in a path: 400.
- Dates on the wire: `releaseDate` and day keys as `YYYY-MM-DD`; timestamps as ISO 8601 UTC.
- "Day" means an Asia/Jakarta calendar day (UTC+7, no DST).
- Lists: `?page=1&limit=20` (limit max 50) and `{ data, meta: { page, limit, total, totalPages } }`.
- Repeated query parameters for arrays: `?genreId=1&genreId=3`.
- Error body: `{ statusCode, error, message, path, timestamp }`; `message` is a string or an array of validation messages.

## 7. Endpoints

Access: **P** public, **P+** public with optional auth, **A** authenticated, **Ar** artist, **Ad** admin, **O** owner check in service.

### 7.1 Health, auth, me

| Method | Path | Access | Body / query | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/health` | P | | 200 `{ status: "ok" }` | |
| POST | `/auth/register` | P | `email, username, displayName, password, artistName?` | 201 `{ user: Me }` | 400, 409 |
| POST | `/auth/login` | P | `email, password` | 200 `{ accessToken, user: Me }` + cookie | 400, 401, 403 suspended, 429 locked |
| POST | `/auth/refresh` | P (cookie) | | 200 `{ accessToken, user: Me }` + new cookie | 401 |
| POST | `/auth/logout` | P (cookie) | | 204, cookie cleared | |
| GET | `/auth/me` | A | | 200 `Me` | 401 |
| POST | `/auth/verify-email` | P | `token` | 200 `{ verified: true }` | 400 |
| POST | `/auth/resend-verification` | A | | 202 | 409 already verified |
| POST | `/auth/forgot-password` | P | `email` | 202 always | 400 |
| POST | `/auth/reset-password` | P | `token, password` | 200 `{ reset: true }` | 400 |
| PATCH | `/me` | A | `displayName?, bio?, emailPrefs?` | 200 `Me` | 400 |
| POST | `/me/avatar` | A | multipart `file` | 201 `Me` | 400, 413 |
| POST | `/me/artist-profile` | A (listener) | `artistName` | 201 `Me` | 409 |
| DELETE | `/me` | A | `password` | 204 | 403 wrong password |

### 7.2 Catalogue

| Method | Path | Access | Body / query | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/genres` | P | | 200 `Genre[]` | |
| GET | `/artists/:slug` | P+ | | 200 `ArtistDetail` | 404 |
| GET | `/me/albums` | Ar | `status?, page, limit` | 200 `Paginated<AlbumSummary>` | |
| POST | `/albums` | Ar | `title, type, genreId, releaseDate, description?, cassetteColor?, cassetteStyle?` | 201 `AlbumDetail` | 400 |
| GET | `/albums/:id` | P+ | | 200 `AlbumDetail` | 404 |
| PATCH | `/albums/:id` | Ar O | any create field | 200 `AlbumDetail` | 400, 403, 404, 409 |
| DELETE | `/albums/:id` | Ar O | | 204 | 403, 404, 409 |
| POST | `/albums/:id/cover` | Ar O | multipart `file` | 201 `AlbumDetail` | 400, 409, 413 |
| POST | `/albums/:id/tracks` | Ar O | multipart `file`, `title`, `explicit?`, `lyrics?` | 201 `TrackSummary` | 400, 409, 413 |
| POST | `/albums/:id/tracks/bulk` | Ar O | multipart `files` (1-10) | 201 `TrackSummary[]` | 400, 409, 413 |
| GET | `/tracks/:id` | P+ | | 200 `TrackDetail` | 404 |
| PATCH | `/tracks/:id` | Ar O | `title?, explicit?, lyrics?, trackNumber?, featuredArtistIds?` | 200 `TrackDetail` | 400, 403, 409 |
| PUT | `/tracks/:id/audio` | Ar O | multipart `file` | 200 `TrackDetail` | 400, 409, 413 |
| PATCH | `/tracks/:id/visibility` | Ar O | `hidden` | 200 `TrackDetail` | 403, 409 |
| DELETE | `/tracks/:id` | Ar O | | 204 | 403, 409 |

### 7.3 Releases

| Method | Path | Access | Body / query | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/albums/:id/submit` | Ar O | `confirmRights: true` | 200 `AlbumDetail` | 403 unverified, 409, 422 |
| POST | `/albums/:id/reopen` | Ar O | | 200 `AlbumDetail` | 409 |
| POST | `/albums/:id/unpublish` | Ar O | | 200 `AlbumDetail` | 409 |
| GET | `/albums/:id/status-log` | Ar O or Ad | | 200 `StatusLogEntry[]` | 403, 404 |
| GET | `/admin/releases` | Ad | `status? (default PENDING_REVIEW), genreId?, from?, to?, page, limit` | 200 `Paginated<AlbumSummary>` | |
| POST | `/admin/releases/:id/approve` | Ad | | 200 `AlbumDetail` | 409 |
| POST | `/admin/releases/:id/reject` | Ad | `reason` | 200 `AlbumDetail` | 400, 409 |
| POST | `/admin/releases/:id/takedown` | Ad | `reason` | 200 `AlbumDetail` | 400, 409 |

### 7.4 Streaming

| Method | Path | Access | Body / query | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| GET | `/tracks/:id/stream-url` | P+ | | 200 `{ url, previewOnly, expiresAt }` | 404 |
| GET | `/tracks/:id/stream` | P (`?token=`) | `Range` header | 206 or 200 audio | 401 bad token, 404, 416 |
| POST | `/tracks/:id/plays` | P+ | `listenedSec` | 200 `{ counted: boolean }` | 400, 404 |

### 7.5 Search and browse

| Method | Path | Access | Query | Success |
| --- | --- | --- | --- | --- |
| GET | `/search` | P | `q?, type=all\|tracks\|albums\|artists\|playlists, genreId*, yearFrom?, yearTo?, minDuration?, maxDuration?, explicit?, albumType?, sort?, order?, page, limit` | 200 `SearchAll` or `Paginated<...>` |
| GET | `/browse/new-releases` | P | `page, limit` | 200 `Paginated<AlbumSummary>` |
| GET | `/browse/trending` | P | `limit (1-50, default 20)` | 200 `TrackSummary[]` |

Sorts per type: tracks `popularity|newest|title|duration`; albums `newest|title|popularity` (saves); artists `followers|name`; playlists `newest|title`. Default `popularity` (artists `followers`, playlists `newest`).

### 7.6 Playlists

| Method | Path | Access | Body / query | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/playlists` | A | `title, description?, visibility?, cassetteColor?, allowDuplicates?` | 201 `PlaylistDetail` | 400, 403 public while unverified |
| GET | `/me/playlists` | A | `scope=owned\|shared\|all, page, limit` | 200 `Paginated<PlaylistSummary>` | |
| GET | `/playlists/:id` | P+ | | 200 `PlaylistDetail` | 404 |
| PATCH | `/playlists/:id` | A O | create fields | 200 `PlaylistDetail` | 403, 404 |
| DELETE | `/playlists/:id` | A O | | 204 | 403, 404 |
| POST | `/playlists/:id/cover` | A O | multipart `file` | 201 `PlaylistDetail` | 400, 403, 413 |
| POST | `/playlists/:id/tracks` | A owner/editor | `trackId` | 201 `PlaylistDetail` | 403, 404, 409, 422 |
| DELETE | `/playlists/:id/tracks/:entryId` | A owner/editor | | 200 `PlaylistDetail` | 403, 404 |
| PUT | `/playlists/:id/tracks/order` | A owner/editor | `entryIds` (full order) | 200 `PlaylistDetail` | 400, 403 |
| POST | `/playlists/:id/collaborators` | A O | `username, role` | 201 `Collaborator` | 404, 409, 422 limit |
| PATCH | `/playlists/:id/collaborators/:userId` | A O | `role` | 200 `Collaborator` | 403, 404 |
| DELETE | `/playlists/:id/collaborators/:userId` | A owner or self | | 204 | 403, 404 |
| GET | `/me/invites` | A | | 200 `Invite[]` | |
| POST | `/me/invites/:playlistId/accept` | A | | 200 `PlaylistSummary` | 404 |
| POST | `/me/invites/:playlistId/decline` | A | | 204 | 404 |

### 7.7 Library

| Method | Path | Access | Query | Success |
| --- | --- | --- | --- | --- |
| PUT, DELETE | `/me/likes/tracks/:trackId` | A | | 204 (404 if not visible, PUT only) |
| PUT, DELETE | `/me/saved-albums/:albumId` | A | | 204 |
| PUT, DELETE | `/me/following/:artistId` | A | | 204 |
| GET | `/me/likes/tracks` | A | `page, limit` | 200 `Paginated<TrackSummary>` |
| GET | `/me/likes/tracks/check` | A | `ids=a,b,c` (max 100) | 200 `{ likedIds: string[] }` |
| GET | `/me/saved-albums` | A | `page, limit` | 200 `Paginated<AlbumSummary>` |
| GET | `/me/following` | A | `page, limit` | 200 `Paginated<ArtistSummary>` |
| GET | `/me/history` | A | `from?, to?, genreId?, page, limit` | 200 `Paginated<HistoryItem>` |
| GET | `/me/stats/top` | A | | 200 `TopStats` |

### 7.8 Analytics (artist own; admin must pass `?artistId=`)

| Method | Path | Query | Success |
| --- | --- | --- | --- |
| GET | `/artist/analytics/summary` | `period=day\|week\|month` (default week) | 200 `AnalyticsSummary` |
| GET | `/artist/analytics/plays` | `from?, to?` (default last 30 days, max 366) | 200 `DayValue[]` |
| GET | `/artist/analytics/top-tracks` | `from?, to?, limit (1-50, default 10)` | 200 `TopTrack[]` |
| GET | `/artist/analytics/followers` | `from?, to?` | 200 `DayValue[]` |
| GET | `/artist/analytics/status-breakdown` | | 200 `Record<ReleaseStatus, number>` |
| GET | `/artist/analytics/alerts` | | 200 `Alert[]` |

Errors: listener 403; admin without `artistId` 400; artist passing another artist's id 403; unknown artist 404.

### 7.9 Reports and admin

| Method | Path | Access | Body / query | Success | Errors |
| --- | --- | --- | --- | --- | --- |
| POST | `/reports` | A | `targetType, targetId, reason, details?` | 201 `Report` | 400, 404 target |
| GET | `/admin/reports` | Ad | `status?, reason?, page, limit` | 200 `Paginated<Report>` | |
| PATCH | `/admin/reports/:id` | Ad | `status (DISMISSED\|ACTION_TAKEN), note?` | 200 `Report` | 404, 409 already resolved |
| GET | `/admin/users` | Ad | `q?, role?, suspended?, page, limit` | 200 `Paginated<AdminUser>` | |
| PATCH | `/admin/users/:id` | Ad | `suspended: boolean` | 200 `AdminUser` | 404, 409 self |
| GET | `/admin/stats` | Ad | | 200 `PlatformStats` | |

## 8. Response shapes

The backend builds these in mapper functions (`*.mapper.ts`); the frontend copies them into `src/api/types.ts`. Optional (`?`) fields appear only where stated.

```ts
type Paginated<T> = { data: T[]; meta: { page: number; limit: number; total: number; totalPages: number } };
type Role = 'LISTENER' | 'ARTIST' | 'ADMIN';
type CassetteStyle = 'CLASSIC' | 'CHROME' | 'METAL' | 'CLEAR';
type ReleaseStatus = 'DRAFT' | 'PENDING_REVIEW' | 'PUBLISHED' | 'REJECTED' | 'TAKEN_DOWN';
type Cassette = { color: string; style: CassetteStyle };          // color '#RRGGBB'

type UserRef = { id: string; username: string; displayName: string; avatarUrl: string | null };
type ArtistRef = { id: string; artistName: string; slug: string };
type Genre = { id: number; name: string; slug: string };

type Me = UserRef & {
  email: string; role: Role; bio: string | null; emailVerified: boolean;
  emailPrefs: { newReleases: boolean; weeklyReport: boolean };
  artist: (ArtistRef & { storageUsedBytes: number; storageQuotaBytes: number }) | null;
  createdAt: string;
};

type ArtistSummary = ArtistRef & { avatarUrl: string | null; followerCount: number };
type ArtistDetail = ArtistSummary & {
  bio: string | null; following: boolean | null;                   // null when anonymous
  albums: AlbumSummary[]; topTracks: TrackSummary[];                // published only, top 5 by playCount
};

type AlbumSummary = {
  id: string; title: string; slug: string; type: 'SINGLE' | 'EP' | 'ALBUM';
  releaseDate: string; coverUrl: string | null; cassette: Cassette;
  artist: ArtistRef; genre: Genre; trackCount: number; totalDurationSec: number;
  status?: ReleaseStatus;                                           // owner/admin responses only
};
type AlbumDetail = AlbumSummary & {
  description: string | null; publishedAt: string | null;
  saved: boolean | null;                                            // null when anonymous
  tracks: TrackInAlbum[];                                           // owner/admin: all, others: visible only
  rightsConfirmedAt?: string | null; deletedAt?: string | null;     // owner/admin only
};
type TrackInAlbum = {
  id: string; code: string; title: string; trackNumber: number; durationSec: number;
  explicit: boolean; playCount: number; featuredArtists: ArtistRef[];
  hidden?: boolean; hasAudio?: boolean;                             // owner/admin only
};
type TrackSummary = {
  id: string; code: string; title: string; trackNumber: number; durationSec: number;
  explicit: boolean; playCount: number; featuredArtists: ArtistRef[];
  artist: ArtistRef;
  album: { id: string; title: string; coverUrl: string | null; cassette: Cassette; releaseDate: string };
};
type TrackDetail = TrackSummary & { lyrics: string | null; hidden?: boolean };
type StatusLogEntry = { id: string; from: ReleaseStatus | null; to: ReleaseStatus; reason: string | null; actor: UserRef | null; createdAt: string };

type PlaylistSummary = {
  id: string; title: string; visibility: 'PUBLIC' | 'PRIVATE' | 'UNLISTED';
  coverUrl: string | null; cassetteColor: string; owner: UserRef;
  trackCount: number; totalDurationSec: number; updatedAt: string;
};
type PlaylistEntry = { entryId: string; position: number; addedAt: string; addedBy: UserRef | null; available: boolean; track: TrackSummary };
type Collaborator = { user: UserRef; role: 'EDITOR' | 'VIEWER'; status: 'PENDING' | 'ACCEPTED' | 'DECLINED'; invitedAt: string };
type PlaylistDetail = PlaylistSummary & {
  description: string | null; allowDuplicates: boolean;
  myRole: 'OWNER' | 'EDITOR' | 'VIEWER' | null;
  collaborators: Collaborator[];                                    // owner: all; accepted collaborators: accepted only; others: []
  entries: PlaylistEntry[];                                         // ordered by position
};
type Invite = { playlist: PlaylistSummary; role: 'EDITOR' | 'VIEWER'; invitedBy: UserRef; invitedAt: string };

type SearchAll = { tracks: TrackSummary[]; albums: AlbumSummary[]; artists: ArtistSummary[]; playlists: PlaylistSummary[] };
type HistoryItem = { playId: string; playedAt: string; listenedSec: number; track: TrackSummary };
type TopStats = { tracks: { track: TrackSummary; plays: number }[]; artists: { artist: ArtistSummary; plays: number }[] };

type Kpi = { value: number; previous: number; changePct: number | null }; // null when previous is 0
type AnalyticsSummary = {
  period: 'day' | 'week' | 'month'; from: string; to: string;
  plays: Kpi; uniqueListeners: Kpi; newFollowers: Kpi; newLikes: Kpi;
  totals: { followers: number; allTimePlays: number; publishedAlbums: number };
  storage: { usedBytes: number; quotaBytes: number; usedPct: number };
};
type DayValue = { date: string; value: number };                     // every day in range, zeros filled
type TopTrack = { track: TrackSummary; plays: number };
type Alert = { type: 'STORAGE' | 'PLAY_DROP' | 'REJECTED'; severity: 'warning' | 'critical'; message: string; trackId?: string; albumId?: string };

type Report = { id: string; targetType: 'TRACK' | 'ALBUM' | 'PLAYLIST'; targetId: string; reason: 'COPYRIGHT' | 'OFFENSIVE' | 'SPAM' | 'OTHER'; details: string | null; status: 'OPEN' | 'DISMISSED' | 'ACTION_TAKEN'; reporter: UserRef; resolver: UserRef | null; resolutionNote: string | null; createdAt: string; resolvedAt: string | null };
type AdminUser = UserRef & { email: string; role: Role; emailVerified: boolean; suspended: boolean; createdAt: string };
type PlatformStats = { usersByRole: Record<Role, number>; albumsByStatus: Record<ReleaseStatus, number>; openReports: number; playsToday: number };
```

Image URLs are root-relative (`/uploads/images/<uuid>.webp`). Never returned: password hashes, token hashes, lockout fields, `listenerKey`, file system paths.

## 9. Scheduled jobs (timezone Asia/Jakarta)

| Job | Cron | Action |
| --- | --- | --- |
| `ReleasePublisherJob` | `0 0 * * *` | Set `publishedAt` on approved albums whose release date has arrived; emit `release.published` |
| `WeeklyReportJob` | `0 8 * * 1` | E8 to every artist with `weeklyReport` on |
| `AdminDigestJob` | `0 7 * * *` | E9 to admins |
| `CleanupJob` | `0 3 * * *` | Delete expired refresh and email tokens |

Jobs are not scheduled in tests; tests call each job's `run()` directly.

## 10. Frontend architecture (summary)

- One persistent `<Canvas>` behind the DOM; 3D appears in DOM-anchored regions through drei `<View>`. `frameloop="demand"` except while audio plays or the user drags a model.
- Models: `cassette.glb`, `deck.glb`, `shelf.glb` with a fixed node-naming contract (`FRONTEND_PLAN.md` section 4).
- Audio: one `HTMLAudioElement` owned by a Zustand player store, outside React rendering. 3D reads player state in `useFrame` without re-rendering.
- Server state: TanStack Query. Auth: access token in memory, refresh on startup and on 401.
- Lite mode (no WebGL, `prefers-reduced-motion`, or user toggle): identical features with 2D cassette illustrations.

## 11. Repository layout

```
finale/                        git repo root (ADR-039)
  CLAUDE.md
  README.md
  docker-compose.yml           PostgreSQL 16 (:5433) + Mailpit (:1025/:8025)
  docker/postgres-init.sql     creates ritmo_test
  backend/                     NestJS API, prisma/, test/, public/ (dev console), uploads/ (ignored)
  frontend/                    React app (phase 2)
  docs/*.md                    these documents
```
