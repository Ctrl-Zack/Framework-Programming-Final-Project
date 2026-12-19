# Ritmo: Progress

Status of every step in `BACKEND_PLAN.md` and `FRONTEND_PLAN.md`. Update this file whenever a step's status changes. Statuses: `Not started`, `In progress`, `Done` (gate green and verified), `Blocked`.

The repo is `finale/`: code in `backend/` (later `frontend/`), docs in `docs/` (ADR-039).

## Current step

**R3. Page restyles and hero headers** — not started; R0 to R2 done (refinement plan `FRONTEND_ITERATIVE.md`, ADR-074). F8 follows R7. (Backend B0-B12 and F0-F7 are done.)

## Phase 1: backend

| Step | Content | Status | Date | Gate result |
| --- | --- | --- | --- | --- |
| B0 | Scaffold, Docker, env, Prisma schema, shared code, health | Done | 2026-12-16 | build ok, lint 0 errors, `test:e2e` 5/5, dev server checked |
| B1 | Guards, decorators, file services | Done | 2026-12-16 | build ok, lint 0 errors, E2E 24/24, dev server checked |
| B2 | Auth (US-01) | Done | 2026-12-16 | build ok, lint 0 errors, E2E 59/59, real flow checked |
| B3 | Catalogue and uploads (US-02, US-11, profile) | Done | 2026-12-16 | build ok, lint 0 errors, E2E 103/103, real flow checked |
| B4 | Release workflow and review (US-07, US-08) | Done | 2026-12-16 | build ok, lint 0 errors, E2E 121/121, real flow checked |
| B5 | Streaming and play counting (US-04) | Done | 2026-12-16 | build ok, lint 0 errors, E2E 142/142, real flow checked |
| B6 | Search and browse (US-03) | Done | 2026-12-16 | build ok, lint 0 errors, E2E 159/159, real flow checked |
| B7 | Playlists and collaboration (US-05, US-06) | Done | 2026-12-16 | build ok, lint 0 errors, E2E 184/184, real flow checked |
| B8 | Library, account deletion, reports, user admin (US-08, US-09, US-12) | Done | 2026-12-16 | build ok, lint 0 errors, E2E 205/205, real flow checked |
| B9 | Analytics (US-10) | Done | 2026-12-16 | build ok, lint 0 errors, E2E 219/219, real flow checked |
| B10 | Email and jobs | Done | 2026-12-16 | build ok, lint 0 errors, E2E 233/233, Mailpit checked |
| B11 | HTML developer console | Done | 2026-12-16 | build ok, lint 0 errors, E2E 238/238, browser gate passed |
| B12 | Seed, end-to-end flows, coverage, hardening | Done | 2026-12-16 | build ok, lint 0 errors, test:cov 240/240, lines 98.12%; seed demo ok |

## Phase 2: frontend

| Step | Content | Status | Date | Gate result |
| --- | --- | --- | --- | --- |
| F0 | Setup and foundations | Done | 2026-12-17 | build ok, lint 0 problems, Vitest 29/29, browser acceptance passed |
| F1 | All screens in 2D | Done | 2026-12-18 | Build ok, lint clean, Vitest 83/83, Playwright smoke 2/2, US-01..US-12 walkthrough passed |
| F2 | 3D foundation | Done | 2026-12-18 | Build ok, lint clean, Vitest 92/92, Playwright smoke 2/2 (Lite), browser check passed |
| F3 | The deck player | Done | 2026-12-18 | Build ok, lint clean, Vitest 97/97, Playwright smoke 2/2, browser check passed |
| F4 | Home and library shelves | Done | 2026-12-18 | Build ok, lint clean, Vitest 104/104, Playwright smoke 2/2, browser check passed |
| F5 | Mixtape editor polish | Done | 2026-12-19 | Build ok, lint clean, Vitest 113/113, Playwright smoke 2/2, browser check passed |
| F6 | Studio cassette designer and dashboard polish | Done | 2026-12-19 | Build ok, lint clean, Vitest 123/123, Playwright smoke 2/2, browser check passed |
| F7 | Accessibility, performance, quality pass | Done | 2026-12-19 | Build ok, lint clean, Vitest 133/133, Playwright smoke 2/2, Lighthouse accessibility 100 on Home, Album and Studio, no context loss |
| R0 | Refinement: decisions, phone deck fix, baseline, liquid glass spike | Done | 2026-12-19 | Build ok, lint clean, Vitest 133/133, Playwright 3/3, Lighthouse accessibility 100 on Home, Album and Studio, spike passed in Chromium, Edge and Firefox (keep the library) |
| R1 | Liquid glass foundation | Done | 2026-12-19 | Build ok, lint clean, Vitest 147/147, Playwright 3/3, Lighthouse accessibility 100 on Home, Album and Studio, glass controls by keyboard in Chromium and Firefox |
| R2 | Three-panel shell | Done | 2026-12-19 | Build ok, lint clean, Vitest 163/163, Playwright 5/5, Lighthouse accessibility 100 on Home, Album and Studio, 3D clipped to its panel, keyboard order checked in Chromium and Firefox |
| R3 | Page restyles and hero headers | Not started | | |
| R4 | Realistic lighting | Not started | | |
| R5 | The cassette rack | Not started | | |
| R6 | Phones and tablets | Not started | | |
| R7 | Quality pass | Not started | | |
| F8 | Demo readiness | Not started | | |

## Step log

### B0. Scaffold and infrastructure — Done (2026-12-16)

Verified:
- `docker compose ps`: postgres healthy (5433), mailpit healthy (1025, UI 8025); databases `ritmo` and `ritmo_test` exist.
- Migration `init` applied to `ritmo`.
- `pnpm build` ok (`dist/main.js`), `pnpm lint` 0 errors.
- `pnpm test:e2e`: `health.e2e-spec.ts` 5/5 (health 200 body, 404 error shape, helmet `x-content-type-options`, CORS allowed origin, CORS unknown origin rejected).
- `pnpm start:dev`: `GET /api/health` → 200 `{"status":"ok"}` with CSP and nosniff headers; `/api/docs` → 200 Swagger UI without CSP; `/api/docs-json` lists `/api/health`.

Not verified: Swagger UI rendering in a real browser (checked with `curl` only).

Deviations from the plan:
- `DATABASE_URL` uses `127.0.0.1` (ADR-036).
- `dotenv` pinned to 16 (ADR-037).
- `test/utils/app.ts` got `createUser` in B2 and the `MailService` mock override in B10.
- Health is not `@Public()` yet; B1 adds it with the decorator.

Repo restructure (2026-12-16, ADR-039): `ritmo/` contents moved to the `finale/` root; `CLAUDE.md` moved to the root. Re-verified after the move: fresh `pnpm install`, `prisma migrate deploy` on the new Docker volume, build ok, lint 0 errors, dev server `/api/health` 200 and `/api/docs` 200. `pnpm test:e2e` not re-run yet (needs consent for `prisma migrate reset`).

### B1. Common building blocks — Done (2026-12-16)

Built: `@Public()`, `@Roles()`, `@CurrentUser()`; `JwtAuthGuard` (plan 2.6) and `RolesGuard`, registered as `APP_GUARD`s in the order throttler → JWT → roles; health marked `@Public()`; `detect-file-type.ts` (2.7); `FilesModule` with `StorageService`, `MediaService`, `QuotaService`; `imageUrl()`; `src/common/events.ts` with `storage.threshold_crossed`.

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 24/24 (`health` 6, `files` 18): file signatures; image re-encode to square WebP, unsupported type, disguised file, too small, not square, corrupt → 400; audio probe ok, fake mp3, disguised image, too short → 400; storage write/remove with UUID names, missing file ignored; quota reserve up to the limit, 413 with remaining bytes and no change, release never below 0; 90% warning once per crossing and re-armed below 90%; public route with an invalid token → 200.
- Dev server: `uploads/audio` and `uploads/images` created on start; `/api/health` 200 with and without a bad token; `/api/docs` 200.

Not verified: `JwtAuthGuard` / `RolesGuard` rejection paths (401, 403 suspended, 403 role) — no protected route exists yet; they are covered by B2's auth tests. Tests ran with `prisma migrate deploy` + `jest` directly instead of `pnpm test:e2e` (the reset step needs user consent); same specs, same `ritmo_test` database.

Deviations from the plan:
- The plan lists no new B1 tests; `test/files.e2e-spec.ts` and one health test were added because the project rules require tests for every feature.
- `storage.threshold_crossed` payload, not specified by the plan: `{ artistId, usedBytes, quotaBytes }` (B10's E7 listener loads the artist user from `artistId`).
- `QuotaService.reserve` throws 404 `Artist not found` for an unknown artist id (not specified; cannot happen from authenticated routes).

### B2. Auth and account basics (US-01) — Done (2026-12-16)

Built: `AuthModule` (`/auth/register`, `login`, `refresh`, `logout`, `me`, `verify-email`, `resend-verification`, `forgot-password`, `reset-password`); argon2id hashing; SHA-256 hashed refresh and email tokens; refresh rotation with family revocation; per-account lockout; `ritmo_rt` cookie; `users.mapper.ts` (`toMe`, `toUserRef`); `auth.verify_email` and `auth.password_reset` events; `createUser` in `test/utils/app.ts`; helpers `uniqueSlug`, `@Lowercase()`, `@CleanText()`.

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 59/59 (`auth` 35): every case listed in the plan, plus: HTML stripped from display name; email login case-insensitive; same message for wrong password and unknown email; lock count restarts after 15 min; expired lock lets the user in and resets counters; deleted user's token 401; expired / suspended refresh 401; logout without cookie 204; expired verify and reset tokens 400; a reset token cannot verify an email; resend without token 401; weak new password 400; used reset token 400; duplicate artist name (any case) 409 and numbered slugs.
- Real run on the dev server: register 201; login sets `ritmo_rt` with `Max-Age=604800; Path=/api/auth; HttpOnly; SameSite=Strict`; `/auth/me` without `passwordHash`; refresh 200; reusing the old cookie 401 `Refresh token reuse detected`, then the new cookie 401; logout 204; Swagger lists all 9 auth routes; `forgot-password` 10x 202 then 429 (throttle, which is off in tests).

Not verified: emails (listeners and Mailpit arrive in B10; tests capture the events instead); access token expiry after 15 minutes (not time-travelled). The dev database `ritmo` now holds one synthetic user `demo_<n>@example.com` from the real run.

Deviations and choices the plan did not specify:
- `sanitize-html` pinned to 2.17.5 (ADR-040).
- `createUser` (plan 2.14) reads `accessToken` through a typed cast; the verbatim code failed lint.
- Artist name conflicts are checked case-insensitively (`Kaset Biru` = `KASET BIRU`); the slug gets `-2`, `-3` when only the slug collides.
- Conflict messages name the field: `email is already registered`, `username is already taken`, `artistName is already taken`.
- `resend-verification` creates a new token; earlier unused tokens stay valid until they expire.
- Refresh for a suspended or deleted user answers 401 `Invalid refresh token` without revoking the family.
- Concurrent use of one refresh token or email token: only one request wins (conditional update); the other gets reuse-detected 401 / 400.
- Raw tokens are 32 random bytes (base64url) for refresh, verify and reset.

### B3. Catalogue and uploads (US-02, US-11, profile) — Done (2026-12-16)

Built: `CatalogModule` (`/albums` CRUD with the US-07 edit rules, cover upload, single and bulk track upload, `/tracks/:id` read / edit / replace audio / hide / delete, `/me/albums`, `/genres`, `/artists/:slug`); `UsersModule` (`PATCH /me`, `POST /me/avatar`, `POST /me/artist-profile`); mappers with Prisma include constants; visibility helpers; catalogue codes; the upload pattern (`StorageService.writeThen`) and a read-only quota pre-check (`QuotaService.assertFits`); Swagger multipart docs for every upload route.

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 103/103 (`catalog` 29, `uploads` 15): every case listed in the plan, plus: colour defaults for all three types and uppercase storage; invalid calendar date 400; admin 403 on artist routes; published album public view without owner fields and without hidden tracks; full edit-rules matrix for PENDING_REVIEW / PUBLISHED / REJECTED / TAKEN_DOWN; REJECTED hard delete, PUBLISHED delete 409, TAKEN_DOWN soft delete; `/me/albums` filter and order; featured artists (replace, own artist 400, unknown 400, more than 5 400, clear); track number 409 and DRAFT only; hidden track 404 for others; artist page (published only, top tracks by plays, `following` null / true / false); `PATCH /me` merge and validation; artist upgrade 409 / 403; cover replacement deletes the old file; bulk partial failure keeps earlier tracks; delete keeps number gaps; avatar replace and not counted in storage.
- Real run on the dev server: artist album `demo-tape` (DRAFT, `#E4572E`), cover served as `image/webp`, track `RTM-2026-000001` (6 s), owner view without `storedPath`, anonymous 404, `/me/albums`, storage 96,860 bytes, delete 204 → cover 404 and storage 0; audio not served statically; Swagger shows multipart bodies.

Not verified: the 90% storage warning through a real upload (covered at service level in `files.e2e-spec.ts`); non-ASCII file names in uploads.

Deviations and choices:
- ADR-041 (user decisions): track number DRAFT only; gaps kept after delete; soft-deleted albums hidden from `/me/albums`.
- Bug found and fixed: DTO fields not sent are `undefined` class fields (ES2022), so the `emailPrefs` merge filters them out. Keep this in mind for any `{ ...dto }` spread.
- Replacing a cover or audio releases the old size before reserving the new one, so a replacement only needs the size difference in free quota.
- Album and track ownership checks come before status checks (another artist gets 403, not 409).
- The artist page (`/artists/:slug`) shows the public view to everyone, including the artist.
- Featured artists are sorted by name; `PATCH` with `featuredArtistIds: []` clears them.
- Upload `originalName` is decoded from latin1 to UTF-8, HTML-stripped and cut to 255 characters; it is stored only in the database.
- `ApiFile` decorator documents multipart bodies in Swagger.

### B4. Release workflow and review (US-07, US-08) — Done (2026-12-16)

Built: `ReleasesModule` with one transition function over the plan's state-machine table (submit, reopen, unpublish; admin approve, reject, takedown), status log, admin review queue with genre / submission-day / status filters; events `release.submitted`, `release.status_changed`, `release.published`; `JobsModule` with `ReleasePublisherJob` (00:00 Asia/Jakarta); `test/utils/factories.ts` with `createPublishedAlbum`.

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 121/121 (`releases` 18): every case listed in the plan, plus: events and payloads for submit, approve and reject; `confirmRights: false` 400; another artist 403; track without audio named in the 422; queue ordering and every filter, invalid date 400; short reason 400; unpublish of a DRAFT 409; takedown of a REJECTED 409; unknown album 404, non-UUID 400; the publisher job does nothing before the date, publishes once on the day and never twice; status log 403 for another artist and a listener, 404 for an unknown album; factory output.
- Real run on the dev server: submit empty album 422 with both problems; submit → queue → reject → reopen → resubmit → approve (publishedAt set) → anonymous 200 → status log with all 6 entries and actors → unpublish → anonymous 404.

Not verified: the cron trigger firing at 00:00 Jakarta in a running server (the job logic is tested through `run(now)`).

Choices the plan did not specify:
- Every transition, including submit and the owner's unpublish, emits `release.status_changed`; B10 decides which ones send E4.
- `reopen` keeps the old `rightsConfirmedAt` and `submittedAt`; the next submit requires `confirmRights: true` again and overwrites both.
- Submit checks in this order: ownership (404 / 403), state machine (409), verified email (403), missing items (422).
- A transition updates the album only if its status is still the one read (conditional update), so two parallel requests cannot both succeed; the loser gets 409.
- Admin actions and the status log treat soft-deleted albums as missing (404).
- For the real run, one dev user was promoted to ADMIN and one artist marked verified directly in the dev database (`rel_admin_<n>`, `rel_artist_<n>`), because admins come from the B12 seed and verification emails from B10.

### B5. Streaming and play counting (US-04) — Done (2026-12-16)

Built: `StreamModule`: `GET /tracks/:id/stream-url` (signed 2-hour token bound to user and track with `JWT_STREAM_SECRET`, or a token-less guest preview URL), `GET /tracks/:id/stream` (Range 206 / 200 / 416, guest cap `floor(size * 30 / duration)`, `Accept-Ranges`, `Cache-Control: private, no-store`), `POST /tracks/:id/plays` (threshold, 30 s repeat window, daily-salted guest hash, transaction for `Play`, `playCount` and `TrackDailyStat`); `parseRange` (plan 2.12).

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 142/142 (`stream` 21): every case listed in the plan, plus: streamed bytes compared with the file on disk (start, middle, suffix range, full file, guest cap); headers; malformed Range 416; invalid token 401 without echoing it; token of a since-suspended user 401; tracks of 30 s or less not capped for guests; hidden and draft tracks for guest / listener / owner / admin; future-dated approved album not streamable; guest plays keyed by hash (no raw IP); short tracks count only when complete; listenedSec tolerance, negative and string 400; non-public plays (owner `counted: false`, others 404) and nothing written.
- Real run on the dev server (40 s WAV, 640,044 bytes): guest URL `previewOnly: true`; listener token URL; `Range: bytes=0-99` → 206 `bytes 0-99/640044`, length 100; full download byte-identical to the upload; guest download 480,033 bytes; past-end range 416; plays 10 s false, 31 s true, repeat false, guest true, `playCount` 2; the server log contains no `token=`.

Not verified: seeking in a real browser `<audio>` element (checked with `curl` and tests only).

Choices the plan did not specify:
- Owners and admins can stream non-public tracks with their token (owners always get the full file, never the preview cap).
- A deleted (soft-deleted) album's tracks are 404 for everyone, owners included.
- `stream-url` for a track without audio is 404 for everyone.
- A missing file on disk answers 404 instead of 500.

### B6. Search and browse (US-03) — Done (2026-12-16)

Built: `SearchModule`: `GET /search` (types all / tracks / albums / artists / playlists; filters q, genreId (repeatable), yearFrom/yearTo, minDuration/maxDuration, explicit, albumType; per-type sort tables with `id` as tie-breaker; `type=all` returns the top 5 of each without `meta`), `GET /browse/new-releases`, `GET /browse/trending` (7-day rollup, public tracks only); `src/playlists/playlists.mapper.ts` with `toPlaylistSummary` (needed for playlist search results; B7 reuses it).

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 159/159 (`search` 17, data seeded directly through Prisma): every case listed in the plan, plus: scheduled (future) albums excluded; year outside 1900..current 400; `explicit=true` and an invalid value 400; every sort in both orders for tracks, plus album, artist and playlist sorts; a sort that does not apply to the type 400; bad `order` and bad `type` 400; result shapes (TrackSummary, AlbumSummary without status, ArtistSummary followerCount, PlaylistSummary counts and owner); unlisted playlists excluded; trending excludes rows older than 7 days and hidden tracks, `limit` 1..50.
- Real run on the dev server against data from earlier runs: `type=all`, case-insensitive track search, album year + genre filter, artist name sort, 400 messages for a bad sort and an inverted year range, new releases, trending from the B5 plays (unpublished album correctly absent).

Not verified: search performance on a large catalogue (only small data sets).

Choices the plan did not specify:
- `type=all` ignores `sort`, `order`, `page` and `limit` (default sorts, top 5 each); the filters still apply to tracks and albums.
- An empty or whitespace-only `q` means "no text filter" instead of 400.
- `yearTo`/`yearFrom` above the current Jakarta year is 400 (from the plan's "1900 to current year"), checked in the service.
- Playlist search returns PUBLIC playlists only; UNLISTED ones stay out of search (the plan says `visibility: 'PUBLIC'`).
- Trending breaks ties in plays by track id, so the order is stable.

### B7. Playlists and collaboration (US-05, US-06) — Done (2026-12-16)

Built: `PlaylistsModule`: access resolver (`OWNER` / accepted `EDITOR` / `VIEWER` / null; private without a role is 404), create / get / patch / delete, 640x640 WebP cover (no quota), add / remove / reorder entries (positions rewritten 0..n-1 in one transaction, ADR-017), collaborators (invite by username, change role, remove or leave), `GET /me/invites`, accept / decline, `GET /me/playlists?scope=`; event `playlist.invited`; `PlaylistDetail`, entry, collaborator and invite mappers.

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 184/184 (`playlists` 25): every case listed in the plan, plus: create defaults and text cleaning; validation 400s; anonymous 401; unverified PUBLIC 403 on PATCH, UNLISTED allowed; partial PATCH keeps fields; anonymous on private 404, on public 200; delete cascades entries and collaborators; cover upload, replacement and delete remove the files on disk; editor cover 403; hidden / unknown track 404; 500-entry limit 422; reorder with extra, duplicate or foreign ids 400; removing another playlist's entry 404; invite errors (self 409, pending / accepted 409, non-owner 403, bad role 400); 20-collaborator limit 422 and declined seat freed; declined re-invite; invites list and accept / decline 404 when nothing is pending; editor reorder and remove; collaborator list filtering for owner / accepted viewer / stranger / anonymous; role change; editor removing someone else 403; `/me/playlists` scopes, ordering, pending invites excluded.
- Real run on the dev server: unverified PUBLIC 403; create, add (40 s), duplicate 409, cover served as WebP; invitee 404 before accepting; invite → `/me/invites` → accept → editor sees `myRole: EDITOR`; editor rename 403; shared list; delete 204 removes the cover file (served URL 404 afterwards).

Not verified: the invite email (E6); it is sent in B10 from the `playlist.invited` event.

Decisions: ADR-042 (declined invitees may be re-invited; pending + accepted count towards 20).

Choices the plan did not specify:
- Adding, removing and reordering entries bumps the playlist's `updatedAt`, so changed playlists rise in `/me/playlists`.
- `invitedBy` in an invite is the playlist owner (only owners can invite).
- PATCH, cover and collaborator endpoints on a private playlist return 404 to strangers (not 403), so its existence is not revealed; on a public or unlisted playlist they get 403.
- A pending invitee may remove their own row with `DELETE /playlists/:id/collaborators/:me` (same as declining, but the row is gone).
- Sending `description: ""` in PATCH clears the description.

### B8. Library, account deletion, reports, user admin (US-08, US-09, US-12) — Done (2026-12-16)

Built: `LibraryModule` (idempotent likes / saves / follows, liked / saved / following lists, liked check, history with Jakarta day range and genre, top 5 tracks and artists over 30 days); `DELETE /me` in `UsersService` (password check, plays anonymised with one random `deleted:<uuid>` key, artist albums and all owned files deleted, files removed after commit, refresh cookie cleared); `AdminModule` (`POST /reports`, report list and resolve, user list with q / role / suspended, suspend / unsuspend with refresh-token revocation, platform stats zero-filled). `PlaylistsModule` now exports `PlaylistsService` for report visibility.

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 205/205 (`library` 11, `admin` 10): every case listed in the plan, plus: hidden / unknown track like 404, anonymous 401, non-UUID 400; liked list ordering and pagination; hidden track leaves the liked list but the row stays; check endpoint with empty / non-UUID / 101 ids 400; taken-down album leaves the saved list and can still be unsaved; follow unknown 404; history inclusive range at 23:00 Jakarta, inverted range and bad date 400, hidden track kept; top stats ignore plays older than 30 days, other users and hidden tracks; deletion of an artist removes albums, tracks, file rows and files on disk without touching another artist; reports of drafts / private playlists 404 while the owner may report their own draft; report validation; filters; resolve by a listener 403; user list fields (no secrets); suspended login 403; non-boolean 400.
- Real run on the dev server: like / save / follow 204 and the three lists; a play shows in history and top 5; report → admin stats (open reports 1) → dismiss; suspend → `/auth/me` 403 → unsuspend; account deletion 204, login 401, track `playCount` unchanged (3 → 3).

Not verified: nothing beyond the gate items; deletion of an admin account was not tried (admins come from the seed in B12).

Decisions: ADR-043 (library lists show only public items, history keeps all plays; report targets must be visible to the reporter).

Choices the plan did not specify:
- Suspending an already suspended user keeps the original `suspendedAt`; admins may suspend other admins (only self is 409).
- `albumsByStatus` leaves out soft-deleted albums.
- `/me/history` with `from` after `to` is 400.
- Top 5 ties are broken by title (tracks) and artist name (artists); "last 30 days" is a rolling 30 x 24 hours.
- An artist's tracks deleted with the account disappear from other users' playlists (entries cascade); the remaining positions keep their order with gaps until the next reorder.
- A resolution note is optional, 1-500 characters when sent.

### B9. Analytics (US-10) — Done (2026-12-16)

Built: `AnalyticsModule` (`@Roles('ARTIST', 'ADMIN')`): artist resolution (own profile; admin needs `artistId`), `summary` (day / week / month KPIs against the previous window, totals, storage), `plays` and `followers` series (zero-filled Jakarta days, default 30, max 366), `top-tracks`, `status-breakdown` (zero-filled), `alerts` (STORAGE, PLAY_DROP, REJECTED). Exports `AnalyticsService` for the weekly report in B10.

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 219/219 (`analytics` 14): every case listed in the plan, plus: window edges (00:00 Jakarta on the first day counts, data just before the windows does not); unique listeners counted once per window; drafts not counted as published; storage block; day and month periods and 33.3 rounding; `period=year` 400; custom range values; exactly 366 days ok; invalid date 400; followers bucketed at 23:00 / 01:00 Jakarta; top tracks include hidden tracks and respect `limit` (51 400); soft-deleted albums skipped in the breakdown; no alerts for a healthy artist; storage critical at 100%; play drop threshold (9 plays ignored, exactly half not a drop); rejected alerts skip rejections older than 30 days and reopened albums; anonymous 401; artist with own id 200; admin unknown artist 404, non-UUID 400.
- Real run on the dev server (Stream Band artist from B5): week summary (3 plays, 3 unique listeners: a user, a guest and the anonymised deleted account), 30-day series, followers series, top tracks, status breakdown, no alerts; admin without `artistId` 400 and with it 200; a 3-year range 400.

Not verified: nothing beyond the gate items.

Choices the plan did not specify:
- Alert messages: `Storage is <pct>% full`, `"<title>" fell from <a> to <b> plays week over week`, `"<title>" was rejected; see the status log for the reason`.
- Ranges: only `from` given -> `to` is today; only `to` given -> `from` is 29 days earlier. The same defaults apply to `top-tracks` and `followers`.
- The play-drop windows are the last 7 Jakarta days (today included) and the 7 days before; "fell below half" is strictly less than half.
- `totals.allTimePlays` sums `playCount` over all of the artist's tracks, hidden ones included.

### B10. Email and scheduled jobs — Done (2026-12-16)

Built: `MailModule` (global; `MailService` over nodemailer to `SMTP_HOST:SMTP_PORT`, logs only subjects), `templates.ts` (E1-E9 with `esc()`, inline-styled HTML plus a text part, links on `APP_URL`), `MailListeners` (`@OnEvent` per event, each wrapped so a mail failure is only logged); jobs `WeeklyReportJob` (Mon 08:00), `AdminDigestJob` (07:00), `CleanupJob` (03:00), all Asia/Jakarta, each with `run()`; the test app now overrides `MailService` with the mock. `AnalyticsService.summary` takes an optional `today` so the weekly report can run for a chosen week. `cleanText` now decodes the entities sanitize-html adds (ADR-045).

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors.
- E2E 233/233 (`mail-jobs` 13, `auth` +1 for plain-text storage): every case listed in the plan, plus: E1 HTML escaping of the display name; unknown email on forgot-password sends nothing; the emailed reset token works; E5 skips followers with `newReleases: false` and suspended ones and includes followers with empty prefs; a future-dated release sends E5 only when the publisher job releases it; reopen sends nothing; unpublish sends E4 "taken down"; E6 names inviter, playlist and role; E7 not repeated while still above 90%; weekly report numbers, top tracks and the "no plays" case, opted-out and suspended artists skipped; admin digest skipped when empty and not sent to suspended admins; cleanup keeps valid and recently revoked tokens; `esc()` escapes all five characters.
- Real run (dev server + Mailpit at :8025): register -> E1 in Mailpit from `no-reply@ritmo.local`, text part plain `Tom & "Jerry"`, HTML part escaped once, the emailed token verifies the account; forgot password -> E2; submit -> E3; approve -> E4 to the artist and E5 to a follower; invite -> E6; the three jobs run once through `run()` from a script (5 weekly reports, 3 admin digests, cleanup) and the emails arrive.

Not verified: E7 in Mailpit (tested with the mock only; filling a 500 MB quota by hand was skipped); the cron triggers firing at their times in a running server (logic tested through `run()`); rendering in real mail clients (only Mailpit).

Decisions: ADR-044 (empty digests skipped; suspended accounts get no E5/E8/E9), ADR-045 (`cleanText` stores plain text; `BACKEND_PLAN.md` section 2.9 updated).

Choices the plan did not specify:
- Email wording and links: E4 -> `/studio/albums/:id`, E5 -> `/album/:id`, E6 -> `/library`, E8 -> `/studio`, E9 -> `/admin` (routes from `FRONTEND_PLAN.md`).
- E4 is sent for PUBLISHED even when the album is scheduled (approved with a future date); E5 waits for the actual release.
- The weekly report counts the 7 Jakarta days ending on the run day, like the `week` summary.
- One failing recipient in a job does not stop the others.

### B11. Developer console — Done (2026-12-16)

Built: `backend/public/` served at `/` (static serving was already set up in B1): `index.html`, `console.css`, `console.js` (in-memory token, refresh on load and once on 401, a small form builder, tabs Auth / Studio / Admin / Browse / Player / Playlists / Library / Analytics / Raw, track tables with Play buttons, a player that counts only real playback and reports once after min(30 s, duration), playlist up / down / remove, admin approve / reject / take down and suspend buttons, an SVG bar chart), `verify-email.html` and `reset-password.html` (targets of the email links) with `email-links.js`. `test/console.e2e-spec.ts` checks serving, the CSP, and that no HTML file has inline scripts or handlers and no script writes HTML from strings or uses browser storage.

Verified:
- `pnpm build` ok, `pnpm lint` 0 errors, E2E 238/238 (`console` 5).
- Browser gate, run as a script in a real headless Microsoft Edge (puppeteer-core in the scratchpad, not a project dependency) against the dev server, Mailpit and dev database: register an artist and a listener in the console; open the verification links from Mailpit -> "Your email is verified"; artist: create album (colour and style kept), upload cover and a 40 s track, submit with the rights checkbox -> PENDING_REVIEW; admin: review queue -> Approve -> PUBLISHED; listener: search, Play, seek forward 5 s (seek works), "Play counted" at 35.3 s (the skipped seconds were not counted), stream answered 206 ranges; artist analytics: 1 play today, 30-bar chart; reset-password page from the emailed link changes the password.
- Browser console: no CSP violations and no script errors. The only messages are the expected 401 from the session-restoring refresh when nobody is logged in.

Not verified: interactive use by a person (clicks were scripted, the prompt dialogs for reject / take down / report notes were not opened); browsers other than Edge (Chromium); Claude in Chrome was not available in this session.

Deviations from the plan: a sixth file, `email-links.js`, holds the script of the two email-link pages (the CSP forbids inline scripts); an empty `data:` favicon avoids a 404 on every page load.

Choices the plan did not specify:
- Reject, take down and report-resolution notes are asked with the browser's `prompt()`; approve needs no input.
- The player reports `listenedSec` as the whole seconds of real playback at the moment the threshold is reached.

### B12. Seed, flows, coverage and hardening — Done (2026-12-16)

Built: `prisma/seed.ts` (4 verified accounts, 10 genres, 4 published albums of 5 tracks plus a DRAFT, a PENDING_REVIEW and a REJECTED album with status logs, 640x640 WebP covers with the title drawn by SVG, 45-90 s sine-tone WAVs, `FileAsset` rows, catalogue codes and the code counter, storage usage, a public 6-track mixtape with Reel Neighbours as accepted editor, follows / likes / saves with spread dates, about 600 plays over 30 days from `mulberry32(42)` with `TrackDailyStat` and `playCount` computed from the same plays); `test/flows.e2e-spec.ts` (flow 1 and flow 2 as in the plan); `backend/README.md` (replaces the Nest template); `sharp` ^0.35.5.

Verified:
- `pnpm db:reset` (user consented) migrates and seeds: "4 users, 7 albums, 25 tracks, 1 mixtape, 585 plays" (600 generated, the ones later than now today are dropped); a second `pnpm db:seed` prints "Seed skipped"; `uploads/` holds exactly the 25 audio and 8 image files of the seed.
- `pnpm build` ok, `pnpm lint` 0 errors, `pnpm test:cov` 240/240 (`flows` 2), coverage lines 98.12%, statements 97.47%, branches 87.1%, functions 98.17%.
- Console demo with the seed accounts in headless Edge against the dev server: listener sees 5 liked tracks, 2 saved albums, 2 follows, "Late Night Mixtape (6 tracks)", trending, plays a seeded track to "Play counted"; artist sees 305 plays and 41 unique listeners for the month and a 30-bar chart; admin's review queue shows "Waiting Room". Only console message: the expected 401 of the session-restoring refresh.
- `SECURITY_COMPLIANCE.md` section 7 walk:
  - Secrets: only `.env.example` and `.env.test` (development values) were ever committed; no `.env`.
  - Routes: 82 routes; 19 `@Public()`, the rest authenticated by default, admin and artist routes `@Roles(...)`.
  - DTOs with `forbidNonWhitelisted` (unknown fields 400, tested since B1).
  - CORS: `http://localhost:3000,http://localhost:5173` (dev), `http://localhost:3000` (test).
  - Refresh cookie from a real login: `HttpOnly; SameSite=Strict; Path=/api/auth; Max-Age=604800`.
  - 401/403/404, upload rejections (wrong type, disguised, too small, 413 size and quota, 401), lockout 429 and suspension 403 are covered by the specs.
  - 26 sampled responses (listener, artist, admin) contain no `passwordHash`, `tokenHash`, `storedPath`, `listenerKey`, lockout fields or file system paths.
  - helmet headers on `/` (CSP, HSTS, nosniff, frame options, referrer policy); console without CSP errors (B11 and this run).
  - `pnpm audit`: 3 high left, accepted in ADR-048 (sharp upgraded).
  - Dev server log of the demo run: no passwords, JWTs, cookies or token query strings.
  - Static: an image under `/uploads/images/` is 200; an audio file path under `/uploads/audio/` and `/uploads/` are 404.
  - Model and font credits: not applicable until the frontend; demo audio is generated sine tones.

Not verified: Swagger UI in a browser for CSP errors (it has no CSP by design, ADR in B1; only its JSON was loaded); refresh cookie in real browser devtools (checked on the `Set-Cookie` header instead); the delivery checklist in `IMPLEMENTATION_PLAN.md` section 4 (it is for final submission, after the frontend).

Deviations from the plan: `SEED_ADMIN_PASSWORD` is quoted in the env files and the seed checks its strength (ADR-047); the seed clears old uploads on an empty database (ADR-046); `sharp` ^0.35.5 instead of ^0.34 (ADR-048). The seed's track audio is WAV, so its `FileAsset` rows are `audio/wav`.

Choices the plan did not specify: seed usernames `admin`, `pitakaset`, `reelneighbours`, `listener`; album titles, colours and styles; a third of the plays come from the listener, the rest from 40 generated guest keys, earlier tracks of an album played more often.

### F0. Setup and foundations — Done (2026-12-17)

Built in `frontend/`:
- Vite 8 + React 19.3 + TypeScript 6.0 (strict), Tailwind 4, ESLint 9 + Prettier, `@/` alias, Vitest + Testing Library (ADR-052 for the version pins).
- Vite proxy for `/api` and `/uploads` to `:3000` (`xfwd`).
- Design tokens (`@theme` in `src/index.css`) and the self-hosted Oswald / Inter / Caveat fonts with licences and `public/fonts/CREDITS.md` (ADR-050). A generic cassette favicon replaces the Vite logo.
- Layouts: `AppLayout` (sidebar, top search, bottom player slot) and `AuthLayout`.
- `api/types.ts` generated from `ARCHITECTURE.md` section 8, plus `ApiErrorBody` and `AuthResponse`.
- `api/client.ts`: bearer token, one shared refresh for parallel 401s, one retry, session-expired handler -> `/login?next=`; `ApiError` with message list.
- Auth store (Zustand, token in memory only) with refresh on start-up behind a splash; `RequireAuth` / `RequireRole`.
- Login, register (then "Check your email", ADR-049), verify-email, forgot-password and reset-password pages; Zod schemas mirroring the backend DTO rules (same password symbol set as class-validator); `safeNext` against open redirects.
- Placeholder routes for the F1 screens, so guards and email links resolve.
- Backend: `APP_URL=http://localhost:5173` in `.env.example` and local `.env` (ADR-051).

Verified:
- `pnpm build` ok; `pnpm lint` (ESLint + Prettier check) clean; `pnpm test` 29/29: client refresh logic (one refresh for 3 parallel 401s, retry, second 401 ends the session, auth endpoints never refresh, validation messages, 204, network error), schemas, `safeNext`, logout from a guarded page.
- Acceptance in a real headless Microsoft Edge against both dev servers, Mailpit and the dev database:
  - Guarded `/library` -> `/login?next=%2Flibrary`.
  - Client-side field errors; 409 duplicate email message.
  - Register -> "Check your email" -> the Mailpit link is on `localhost:5173` and `/verify-email` says "Your email is verified".
  - Wrong password shows 401 "Invalid email or password"; login lands on `next`.
  - Refresh cookie `HttpOnly`, `SameSite=Strict`, `Path=/api/auth`; nothing in local or session storage.
  - Reload keeps the session (`POST /api/auth/refresh 200`).
  - With `JWT_ACCESS_TTL_SEC=30` (set in the local `.env` for the run, then restored to 900): after 35 s `GET /auth/me 401 -> POST /auth/refresh 200 -> GET /auth/me 200`.
  - Logout clears the cookie and lands on Home; a reload stays anonymous.
  - Forgot password -> emailed link on `:5173` -> new password -> login with it.
  - Expired token without a refresh cookie -> `/login?next=%2Fsettings`.
  - No console errors apart from the expected 4xx responses; screenshots checked (fonts loaded, layout).

Fixed during the gate: logging out on a guarded page redirected to `/login?next=...` instead of Home (the guard ran before the navigation rendered); logout now navigates with `flushSync` (needs `RouterProvider` from `react-router/dom`) before clearing the session, and a test covers it.

Not verified: a person clicking through by hand (the flows were scripted); browsers other than Edge (Chromium); keyboard-only and screen-reader use (F7); Playwright smoke tests (planned for F1 onward, section 9).

Deviations from the plan: TypeScript 6.0 instead of the scaffold's 7, jsdom 29, React pinned `~19.3` (ADR-052). `BACKEND_PLAN.md` still shows `APP_URL=http://localhost:3000` in the B0 env block, with its note that it changes to `:5173` for the React app.

### F1a. Listening screens and player — Done (2026-12-17)

Part of F1 (ADR-053). Built in `frontend/src`:
- Player engine `features/player/engine.ts`: one audio element outside React, a Zustand store with the queue, shuffle, repeat, volume (saved in `localStorage` as a UI preference), guest preview cut at 30 s with "Log in to hear the full track", a new stream URL once after an audio error (expired token), and stale-answer protection when the user skips quickly. Queue rules per ADR-054.
- `PlayReporter` (`features/player/playReporter.ts`): counts only small forward steps between time updates (seeks never count), reports once at min(30 s, duration) in whole seconds rounded up.
- `PlayerBar` in the app layout (now playing, controls, seek and volume sliders, preview badge, queue drawer with jump and remove), Media Session metadata and actions, keyboard shortcuts (Space, arrows, Shift+arrows, M; ignored in fields).
- Pages:
  - Home: new releases as tapes with "Show more", trending top 20, genre chips.
  - Search: URL-synced query, tabs, track filters, sort with the API's default direction, pagination; "all" shows the top 5 of each kind with "See all".
  - Album: tape, play all, save, report, track list with hidden or no-audio tracks dimmed for owners.
  - Artist: follow with live count, top tracks, discography.
- Shared:
  - `TrackList` with play / pause, like, and a "More" menu (play next, add to queue, report).
  - `CassetteCard2D` (SVG tape per colour and style, reels spin while playing, still with reduced motion) and album / artist / mixtape cards.
  - `Dialog` (native `<dialog>`), `ReportDialog`, toasts, `QueryState` (404 shows "Not found"), `Pagination`, `useRequireLogin` (ADR-055).
- API: catalog, browse, stream, library and report endpoint modules; query keys.

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 54/54: engine (list start, next / previous with the 3 s rule, repeat off / all / one, shuffle and unshuffle, play next / add / remove, play reporting with a seek, guest preview cut and replay, short tracks not cut, error retry with resume, stale answers, volume), reporter, search URL state, formatting, pagination, plus the F0 tests.
- In headless Edge against both dev servers and the seeded dev database:
  - Home shows 4 tapes, 20 trending tracks and 10 genres.
  - Guest plays a trending track: PREVIEW badge, stops at 30 s with the login link; the guest play was posted (200).
  - Guest like goes to `/login?next=%2F`; after login, back on Home.
  - Jazz chip -> 5 tracks with the genre box checked; sort by title gives A-Z with the order menu on "Ascending".
  - "tape" search shows the Mixtapes section; hide explicit + EP -> 6 results.
  - Album: play all (no preview badge), "Play next" puts track 4 after the current one, shuffle reorders only upcoming items, repeat cycles to "one", Next, Space pauses, ArrowRight seeks +5 s.
  - Save (PUT 204), report (POST 201), like and unlike (PUT / DELETE 204, liked ids refreshed).
  - Navigating to the artist page keeps playback going; follow / unfollow updates the count (2 -> 1 -> 2).
  - A logged-in play is posted after 30 s, streamed with a 206 range; the dev database has the listener's plays (30-31 s) and the guests' anonymous plays.
  - An unknown album id shows "Not found". No console errors besides the expected 401 (session check) and that 404.

Not verified: pagination in the browser (the seed has exactly 20 public tracks, one page at the default limit 20; covered by a component test); Media Session controls (headless browser has no system media UI); a person using it by hand, keyboard-only navigation and screen readers (F7); other browsers.

Deviations from the plan: the play reporter is a class used by the player engine rather than a `usePlayReporter` hook, so it counts without React re-renders; `PlayerBar` and the queue are in `features/player` as planned. The production bundle is 533 kB (Vite warns above 500 kB); route-level code splitting is left for F7 (performance).

Dev data changed by the checks: the seed listener now also saves "Side A Stories", there is one synthetic SPAM report on that album (useful for the admin pages in F1d), and extra plays from the runs.

### F1b. Mixtapes, collaborators, invites, library, history, settings — Done (2026-12-17)

Part of F1 (ADR-053). Decisions: ADR-056 (add from the track menu), ADR-057 (`/invites` with a badge), ADR-058 (Lite mode toggle in F2). Built in `frontend/src`:
- API: `endpoints/playlists.ts` (mixtapes, entries, order, collaborators, invites), `endpoints/me.ts` (profile, avatar, artist profile, delete account, library lists, history, top 5), `upload.ts` (multipart over `XMLHttpRequest` for progress; the same refresh-once rule as `request`, now shared as `withRefresh` in `client.ts`).
- Mixtape page `/mixtape/:id`: handwritten title on the tape, play, details dialog (title, description, visibility with "public" disabled until verified, colour, duplicates), cover upload with progress, delete. Entries reorder by drag with mouse, touch or keyboard (dnd-kit), shown at once and reloaded if the server refuses; remove; unavailable entries dimmed and skipped by play; "added by" on each entry. Owners and editors edit; viewers and guests only listen.
- "Add to mixtape…" in every track menu (dialog with own and shared mixtapes, or a new one).
- Collaborators dialog: the owner invites by username as editor or viewer, changes roles, removes; a collaborator sees the list and can leave.
- `/invites`: accept (opens the mixtape) or decline; sidebar link with the pending count.
- `/library`: liked tracks, saved albums, following, my mixtapes (with "New mixtape"), shared with me; tab and page in the URL. Lists refresh after like, save, follow and mixtape changes.
- `/history`: plays with date range and genre filters in the URL, pagination, play from a row; "My top 5" tracks and artists for the last 30 days.
- `/settings`: verification notice with resend, profile (display name, bio), avatar upload with progress, email preferences (save on change), become an artist (listeners), delete account with password.
- Shared: `FilePicker` and `ProgressBar` (type and size checked before upload, limits in `lib/uploadLimits.ts`), dialog titles now have unique ids (several dialogs on one page).

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 68/68. New: upload (token, progress, refresh after 401 and resend, server error message, field order), reorder (`moveEntry`), upload limits, file picker (accepts, refuses with a toast), mixtape and profile schemas.
- In headless Edge against both dev servers and the seeded dev database, with three separate sessions (owner = seed listener, invitee = second seed artist, a new account) and a guest:
  - Library tabs load (liked 6, saved albums 3, following 2, mixtapes 1, shared 0 with its empty text).
  - Create "Night Bus Tape" from the library, edit to unlisted with a new colour (tape colour updates).
  - Add three tracks from an album menu (201 each); adding one again shows "Track is already in this playlist" (409).
  - Keyboard move (Space, ArrowDown twice, Space) and mouse drag each save the order (PUT 200); the order is the same after reload. Remove an entry (count and length update).
  - Cover upload (stored as WebP, shown on the tape).
  - Invite an unknown username shows "User not found"; invite the second artist as editor -> pending; Mailpit has "Mixtape invite: Night Bus Tape" for them.
  - Invitee: sidebar badge "1 pending", invite row, Accept -> mixtape as editor with drag handles, badge gone; adds a track from their album; the owner sees "added by Reel Neighbours".
  - The owner changes the role to viewer (PATCH 200); the invitee then has no drag handles or remove buttons, and leaves -> Library > Shared.
  - A guest with the link sees the unlisted mixtape; after the owner makes it private, the guest gets "Not found".
  - History: 20 rows per page, top 5 tracks and 2 artists; genre filter in the URL (API total 46 of 203 for Pop); a future date shows "No plays for these filters."
  - Settings: profile save updates the top bar; avatar upload; email preference toggled and restored.
  - Delete the mixtape -> Library > My mixtapes, gone.
  - New account: verification notice, resend ("Sent. Check your inbox."), become an artist while unverified -> `/studio` with the Studio link; verify by the Mailpit link -> notice gone; delete with a wrong password shows "Wrong password", with the right one -> Home, logged out, and logging in again gives 401.
  - No console errors besides the expected 401 / 403 / 404 / 409 responses.

Not verified: drag on a touch screen (only mouse and keyboard); a mixtape at the 500-track or 20-collaborator limit (API messages are shown as returned, covered by backend E2E); the 422 "full" message in the dialog; decline in the browser (accept was used; decline is the same code path with another endpoint); keyboard-only use of the whole app and screen readers (F7); other browsers.

Deviations from the plan:
- The plan names a `MixtapeEditor`; editing lives in `MixtapePage` with `MixtapeEntries` (list and drag) and `MixtapeFormDialog` (details), so there is no separate editor screen.
- Settings has no Lite mode toggle yet (ADR-058).
- The spec allows unverified users to become artists (only submitting a release needs verification); the first draft of the settings text said otherwise and was corrected after the browser check.
- The bundle is 612 kB (dnd-kit and the new pages); route-level code splitting stays planned for F7.

Dev data changed by the checks: the seed listener now has an avatar (a 1x1 test image scaled to 256x256); the test mixtape and the temporary accounts were deleted; Mailpit holds the invite and verification emails.

### F1c. Studio and analytics — Done (2026-12-17)

Part of F1 (ADR-053). Decisions: ADR-059 (track order by up / down), ADR-060 (featured artist picker). Dependencies added: `recharts` (the plan's chart library) and `react-is` matching React 19 (Recharts' peer; it otherwise resolved version 17). Built in `frontend/src`:
- API: `endpoints/studio.ts` (my albums, album CRUD, cover, single and bulk track upload, track edit, replace audio, hide, delete, submit / reopen / unpublish, status log) and `endpoints/analytics.ts`.
- `/studio` (artists only; others see "Not allowed") with Dashboard and Releases tabs.
- Dashboard (US-10): KPI cards for today / 7 / 30 days with change against the previous period ("new" when it was 0), totals, storage meter, alerts with a link to the release, plays and new followers per day and top 10 tracks (Recharts) for 7 / 30 / 90 days, releases by status. Each chart has a "Show data" table. The last figures stay on screen while the next period loads.
- Releases list: status filter in the URL, pagination, "New album" dialog with a live tape preview (colour, style).
- Album editor (US-07, US-11):
  - status badge and the one action each status allows (submit with the rights checkbox, reopen, unpublish), delete when allowed;
  - banners for in review, rejected (with the admin's reason) and taken down;
  - details form that disables what the status locks and sends only changed fields;
  - cover upload; single upload (title suggested from the file name) and bulk upload of up to 10 files by drop or button, with progress;
  - per track: move up / down, edit (title, explicit, lyrics, featured artists), hide / unhide, replace audio, delete;
  - status timeline.
- Shared: `features/studio/editRules.ts` (the spec's edit-rules table), `lib/dates.ts` (Asia/Jakarta day keys), `FilePicker` now takes several files and an accessible name for icon-only buttons, `lib/pickFiles.ts`, upload checks accept audio by extension when the browser gives no MIME type, `Dialog` has a wide variant.

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 81/81. New: the edit-rules table cell by cell, owner actions, the three-step swap (order of calls, stops on failure), Jakarta day keys across midnight UTC+7 and month or year ends, file-count cap and audio by extension, short album lengths.
- In headless Edge against both dev servers and the seeded dev database (admin actions by API, since the admin pages come in F1d):
  - The seed listener opening `/studio` sees "Not allowed".
  - Dashboard for the seed artist: 4 KPIs with change, totals, storage 14.3 MB of 500 MB, 1 alert ("Pencil Fix" play drop), 3 charts, releases by status. Switching to 30 days updates the KPIs; the chart range gives 7 and 90 daily rows.
  - Releases: 5 albums, the Published filter gives 2.
  - New EP with Chrome style (preview updates, default date today) -> editor as Draft.
  - Submit too early: button disabled until the rights box is ticked, then 422 "Cover image is missing / Album has no tracks".
  - A 900x400 cover is refused by the server ("Image must be at least 500x500 pixels"); a 600x600 one is accepted.
  - Single upload with the title from the file name; a .txt is refused before any request; bulk upload of two WAVs; 3 tracks.
  - Move up saves (three PATCH 200) and survives a reload. Edit: new title, explicit, lyrics, featured "Reel Neighbours" (the album's own artist is not offered). Hide / unhide; replace audio (0:12 -> 0:20); delete a track.
  - Save details sends only the title (PATCH 200).
  - Submit -> In review: uploads, track buttons and fields locked.
  - Admin rejects -> banner with the reason; reopen -> Draft; timeline shows all four entries.
  - Submit again, admin approves -> Published with a public page link: type, genre and date locked, title still editable, no move buttons, edit buttons kept, no delete.
  - Unpublish -> Taken down, everything locked; delete -> back to Releases, gone.
  - No console errors besides the expected 4xx responses.
- After the run, two bugs were fixed and rechecked: the genre select showed "Choose…" on a fresh load (now waits for the genre list; recheck shows "Electronic"), and short albums read "0 min" (now "29 s"; unit test).

Not verified: the 413 storage quota message (needs 500 MB of uploads; backend E2E covers it); a release date in the future (approval keeps it hidden until the midnight job; backend E2E covers it); dragging files from the desktop onto the drop zone (the script used the file button, which runs the same checks and upload); keyboard-only use and screen readers (F7); other browsers.

Deviations from the plan:
- The plan lists `CassetteDesigner` and `StatusTimeline` as studio components: the designer is the colour and style fields with a 2D preview inside `AlbumForm` (the full designer is F6); `StatusTimeline` is as planned.
- The production bundle is now 1.1 MB (324 kB gzipped), mostly Recharts. Only artists need it; loading the studio routes on demand is the first item for F7 (performance).

Dev data changed by the checks: two soft-deleted "Gate Tape EP Final" albums (taken down, then deleted) remain in the dev database as the spec requires, and their files still count towards Pita Kaset's storage (about 0.5 MB each); `pnpm db:reset` restores the seed. Mailpit holds the review emails.

### F1d. Admin pages, smoke tests, user story walkthrough — Done (2026-12-18)

Part of F1 (ADR-053); this completes F1. Decisions: ADR-061 (reports record only; moderation on the album page), ADR-062 (Playwright with the bundled Chromium). Dependency added: `@playwright/test` (dev). Built in `frontend/`:
- API: `endpoints/admin.ts` (stats, review queue with approve / reject / take down, reports with resolve, users with suspend).
- `/admin` (admins only; others see "Not allowed") with Overview, Review queue, Reports and Users tabs:
  - Overview: plays today, open reports, waiting for review, users; users by role, albums by status.
  - Review queue: status tabs (pending is the API default, oldest submission first), genre and submission-date filters in the URL, approve, reject with a reason (10-500), take down published ones.
  - Reports: open / dismissed / action taken tabs, reason filter, link to the target (a track report shows the track and links to its album), resolve with outcome and an optional note; resolved ones show who, when and the note.
  - Users: search, role and state filters, suspend / unsuspend with a confirmation (your own row shows "you", no button).
- Album page: admins get Approve / Reject (in review) and Take down (published); the reason dialog is shared with the queue.
- Smoke tests: `playwright.config.ts`, `tests/smoke.spec.ts` (listener: search, play 3 s, new mixtape from the track menu, check, delete, log out; artist: studio KPIs), `tests/helpers.ts`. `tsconfig.node.json` now type-checks them.
- Removed the unused `Placeholder` component.

Bug found by the smoke test and fixed: "Add to mixtape…" -> "New mixtape" closed both dialogs, because closing a native `<dialog>` from code also fires its `close` event, which was reported as a user close. `Dialog` now reports only closes the user makes; `Dialog.test.tsx` covers both cases and fails without the fix. (The F1b check had created mixtapes from the Library button only.)

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 83/83 (new: the two `Dialog` close cases), `pnpm exec playwright test` 2/2 against the dev servers with the seed.
- Admin flow in headless Edge (test release created through the API, so the seed's "Waiting Room" stays pending for demos):
  - An artist opening `/admin` sees "Not allowed"; the admin has the Admin link and the overview figures.
  - Queue lists "Waiting Room" first (oldest), then the test release; genre + date filter leaves only the test release.
  - Reject with "too short" shows "At least 10 characters…"; a proper reason rejects it (Rejected tab, Mailpit "Release rejected: …").
  - The artist reopens and resubmits (API); the admin opens the album page, plays the pending track (stream URL 200) and approves there.
  - A listener's album report appears; "Open album" -> Take down with a reason -> Taken down; the report is resolved as action taken with a note and shows under that tab.
  - A track report shows "“Paper Sleeve” on Side A Stories" linking to the album; dismissed with a note.
  - Users: search "admin" shows the own row with "you"; suspending a temporary account signed in elsewhere: its next page load goes to `/login?next=%2Flibrary`, logging in shows "Account suspended"; after unsuspend it logs in again.

User story walkthrough on the final F1 code (every phase's browser script rerun, plus the Playwright smoke tests):

| Story | Shown by | Result |
| --- | --- | --- |
| US-01 Register, log in, stay logged in | F0 script (backend with `JWT_ACCESS_TTL_SEC=30` for the expiry steps) | Pass: validation messages, check-email screen, 409 duplicate, verify link, wrong password, httpOnly SameSite=Strict cookie, nothing in web storage, reload keeps the session, 401 -> refresh -> retry, logout, forgot / reset, expired session -> `/login?next=` |
| US-02 Artist manages albums and tracks | F1c script | Pass: create, cover rules, single and bulk upload, featured artists |
| US-03 Browse, search, filter | F1a script | Pass: home sections, genre chip, sorts with the right order, filters, "all" sections |
| US-04 Persistent player | F1a script, smoke test | Pass: guest 30 s preview, queue, shuffle, repeat, keys, range 206, plays counted, playback across pages |
| US-05 Mixtapes | F1b script, smoke test | Pass |
| US-06 Collaborate on mixtapes | F1b script | Pass: invite, email, badge, accept, roles, leave |
| US-07 Release lifecycle | F1c script, F1d script | Pass: submit 422 list, review lock, reject reason, reopen, approve, unpublish, delete, timeline |
| US-08 Admin moderation | F1d script | Pass |
| US-09 Library and history | F1a and F1b scripts | Pass |
| US-10 Artist analytics | F1c script, smoke test | Pass |
| US-11 Catalogue and storage | F1c script | Pass: hide, replace audio, storage meter |
| US-12 Edit or delete content and account | F1b and F1c scripts | Pass: profile, avatar, album edit rules, delete account |

Not verified: the over-quota upload message, a future release date and the 90% storage email (backend E2E covers them); the suspended user's open tab before it reloads (its next API call gets 403 and shows the error message; no automatic logout); keyboard-only use of every screen and screen readers, and Lighthouse (F7); "works in full mode" (there is no 3D mode until F2); browsers other than Edge and Playwright's Chromium.

Deviations from the plan: Lite mode cannot be forced in the smoke tests until it exists (F2); the bundle is 1.1 MB (route splitting planned first in F7).

Dev data: the F1d runs leave one soft-deleted test album per run (taken down, then deleted, as the spec requires) and extra plays and reports (the F1a script files one SPAM report per run). Albums and accounts left by failed attempts were removed, and six old `f0_fan_*` accounts from earlier F0 runs were deleted. `pnpm db:reset` restores the seed exactly.

### F2. 3D foundation — Done (2026-12-18)

Decisions: ADR-063 (scripted blockout model, resolves Q8), ADR-064 (Lite mode rules), ADR-065 (album tape: hover tilt and drag rotate; "Open case" is nice-to-have), ADR-066 (three pinned to 0.182). Dependencies added: `three` ~0.182, `@react-three/fiber` 9, `@react-three/drei` 10; dev: `@types/three`, `@gltf-transform/*`, `draco3dgltf` (model script), `r3f-perf` (dev panel). Built in `frontend/`:
- Assets: `scripts/make-cassette.mjs` (`pnpm models`) writes `public/models/cassette.glb` with the 4.1 node names (1,596 triangles, 12.6 KB, Draco); the Draco decoder is self-hosted in `public/draco/`; `public/models/CREDITS.md`.
- `three/` (a lazy chunk, never loaded in Lite mode): `SceneRoot` (the one canvas, fixed behind the page, demand frameloop, DPR up to 1.75, redraw on scroll and resize, Lite on a lost context, Perf panel with `?perf` in dev only), `TapeView` (a drei View with camera, lights, light-panel environment), `Cassette3D` (style materials, drawn label, reels spin while playing, tape packs follow `progress`, hover tilt, drag rotate with spring back, sway), `useLabelTexture` (1024 x 640 canvas: cover, handwritten title, artist, side letter, stripe; LRU cache of 48), `materials.ts` (CLASSIC matte, CHROME glossy with clearcoat, METAL dark smoked with a metal strip, CLEAR see-through), `models/cassette.ts`.
- Outside the chunk: `lib/webgl.ts`, `stores/lite.ts` (`resolveLite`), `components/Tape.tsx` (3D or 2D, 2D while loading, hidden from screen readers), `components/ThreeBoundary.tsx` (error -> 2D + Lite for the visit + toast), `lib/lru.ts`.
- Album page uses the tape (3D with hover tilt and drag rotate); auth pages show a swaying tape beside the form on wide screens; Settings has a Display section with the Lite mode switch; the top bar is opaque now. Playwright smoke tests force Lite mode.

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 92/92 (new: Lite rule and store, LRU cache, and that a Lite-mode tape never renders the 3D view, with a full-mode control case; the test was checked to fail when Lite is off), `pnpm exec playwright test` 2/2.
- Bundle: three.js and drei are in lazy chunks (236 KB + 42 KB gzip); the main chunk grew by 5 KB; `r3f-perf` is not in the production build.
- Headless Edge against the dev servers (SwiftShader WebGL unless noted):
  - Album page in all four seed styles (CLASSIC, CHROME, METAL, CLEAR): right colour and material, label readable (handwritten title, artist, cover); screenshots checked by eye.
  - Render on demand: 0 frames requested in 2 s idle; hover tilt changes the picture and settles back to the same image after leaving; drag rotates and springs back; 0 frames again after settling; reels turn while the album plays and frames stop after pause.
  - Scrolling: the tape moves with the page and is hidden under the top bar.
  - Draw calls: 8 per frame on the album page (budget 150), counted by wrapping WebGL's draw calls. On this laptop's integrated GPU (AMD Radeon, D3D11) at DPR 1.75 the drag runs at about 148 frames per second (headless, not vsync-limited).
  - Login page: the tape sways (label stays in view).
  - Settings: Lite on removes the canvas and shows 2D tapes, Lite off brings 3D back, both without a reload; stored as `ritmo.lite`.
  - Lite mode: no request for three.js, drei, the 3D modules, the model or the decoder on four album pages and the login page.
  - Blocked model download: toast "3D stopped working, so Lite mode is on for this visit.", 2D tape, nothing stored.
  - Reduced motion, toggle untouched: 2D. No WebGL (`--disable-3d-apis`): 2D, switch checked and disabled with "This browser cannot show 3D, so Lite mode is always on."
  - No console errors other than the guests' expected 401 session check. The F1a listening check (play, queue, keys, save, like, follow, plays counted) passes again with the 3D album page.
  - Production build (`vite preview`) on the GPU: console clean. In dev on Windows, three.js passes on the D3D shader compiler's notes as warnings (X4122, X4008); the production build turns shader checks off (`checkShaderErrors`), so they do not appear there.

Bug found and fixed during the check: switching to Lite unmounts the canvas, three.js then drops the WebGL context on purpose, and the context-loss handler took that as a failure (toast, Lite locked for the visit). A lost context now counts only while the app still wants 3D.

Not verified: the r3f Perf panel shows FPS but its call and triangle counters read 0 with Views (draw calls were counted directly instead); real-world frame pacing on other laptops; Firefox and Safari; how the tape looks on a high-DPI screen to a person (screenshots were at DPR 1).

Deviations from the plan: WebGL detection lives in `lib/webgl.ts` (not `three/useWebGLSupport.ts`) so it stays out of the 3D chunk; the cassette meshes are read by a hook instead of a gltfjsx component (ADR-063); the label cache key is the drawn inputs instead of album id + updatedAt; light panels instead of an HDR file in `/textures`; the auth tape sways instead of turning fully, so its blank back never shows; spinning reels and tape packs exist in `Cassette3D` now, and their deck behaviour (eased speed, packs following progress) is F3.

Dev data: none changed (the F1a recheck left the seed as it was: save, like and follow restored; one more play and one SPAM report, as on every F1a run).

### F3. The deck player — Done (2026-12-18)

Decisions: ADR-067 (scripted deck model, deck panel over the page, Stop rewinds and ejects), ADR-068 (VU meters from a Web Audio analyser, resolves Q12). No new dependencies. Built in `frontend/`:
- Model: `scripts/make-deck.mjs` writes `public/models/deck.glb` (722 triangles, 14.8 KB, Draco; budget 25k / 800 KB); the GLB helpers moved to `scripts/gltf.mjs` (`cassette.glb` comes out byte-identical); `pnpm models` builds both; credits updated.
- Player: `stop()` in the engine (pause, rewind, keep the queue, cancel a load in flight); media session stop handler.
- `three/`: `Deck3D` (door and tape insert / eject in two stages, latched Play key, FF / REW / Stop dips on track changes and stop, clickable keys, VU needles and a meter glow while playing), `DeckView`, `models/deck.ts`, `models/useModelNodes.ts` (shared, checks every named node), `StudioLights` (shared by all Views). `Cassette3D` reels now ease up and down (stopped within about 0.4 s) and turn faster on the emptier side.
- Player bar: tape deck button. `DeckPanel` (the page underneath stays mounted, hidden and inert; Esc and the close button return focus to the deck button; following a link closes it), `Deck2D` for Lite mode, `vuMeter.ts`. Page tapes stop drawing while the deck covers them (`View visible`).

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 97/97 (new: stop rewinds and keeps the queue, stop during loading, and the deck panel in Lite mode: 2D deck, Stop, ejected state, Esc and focus), `pnpm exec playwright test` 2/2.
- Headless Edge on this laptop's integrated GPU (AMD Radeon, D3D11) against the dev servers, logged in as the seed listener:
  - Deck opens with the tape in, door closed, needles deflected and the faces lit; the page underneath is hidden and inert; focus on the close button.
  - Playing: frames every vsync (about 144 per second headless). Pause: the door area is identical 0.5 s and 0.9 s after pausing (reels already still), then 0 frames in 2 s while paused.
  - Seek +40 s while paused: the tape packs swap sides at once (screenshots compared).
  - Stop (DOM button): door opens, tape rises, "Tape ejected. Press Play to put it back in.", Stop disabled, bar at 0:00; then 0 frames. The 3D Play key plays again (tape in, door closed); the 3D FF key skips to the next track.
  - VU: needles deflected while playing versus resting after Stop (screenshots differ). With the seed's steady sine tones the needles hold still.
  - Esc closes and focuses the deck button; the album page is as it was. A sidebar link with the deck open closes it and navigates.
  - Lite mode: the 2D deck with turning reels, no canvas.
  - Draw calls with the deck open and playing: about 25 per frame at DPR 1.75 (budget 150).
  - No console errors (only the 401 session check of the login page).
- The F2 browser check passes again with the changed tape. In SwiftShader one frame falls just after the 0.5 s mark after pause, because software rendering draws only 18 frames a second.

Not verified: that the sound is actually audible after the Web Audio routing (headless has no speakers; the analysers receive the signal, the bar's time advances, and the element is connected to the output); VU needles on real music (the seed has only steady tones); other browsers; keyboard-only use of the panel beyond Esc and focus (F7).

Deviations from the plan: the deck opens as a panel, not a separate view (ADR-067); frames are requested from `useFrame` while things move instead of switching to `frameloop="always"`; the 3D Play key pauses too (play/pause), as the player bar does.

Dev data: plays from the listener and a guest preview; no other changes.

### F4. Home and library shelves — Done (2026-12-18)

Decision: ADR-069 (two rows of six, label links on the rails as the keyboard list, New releases page 1 on the shelf). No new dependencies, no backend change. Built in `frontend/`:
- Model: `scripts/make-shelf.mjs` writes `public/models/shelf.glb` (96 triangles, 2.8 KB; budget 300 KB); `pnpm models` builds all three models; credits updated.
- `lib/shelfLayout.ts`: slot and camera numbers shared by the 3D view and the DOM labels (the camera looks straight at the rails, so labels are plain percentages).
- `three/`: `Shelf3D` (a tape in each `SlotAnchor_NN`; the active tape slides forward and stands upright; frames only while moving; reduced motion jumps), `ShelfView`, `models/shelf.ts`.
- `components/TapeShelf.tsx`: the shelf plus a label link per tape; hover or focus on a label, or the pointer on a tape, pulls it out; clicking either opens the album. Lite mode and loading show the card grid; it stops drawing while the deck panel covers the page.
- Home: New releases page 1 on the shelf, later pages ("Show more") as cards below. Library: Saved albums on the shelf, paged by 12 (was 20).

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 104/104 (new: label positions and camera fit; shelf with at most 12 tapes and links in order, focus and hover pull the matching tape, a 3D click opens the album, Lite shows the grid), `pnpm exec playwright test` 2/2.
- Headless Edge on the integrated GPU (AMD Radeon, D3D11), dev servers plus the seed:
  - Home shelf with the seed's 4 new releases: 0 frames in 2 s idle; hover pulls the tape out with a pointer cursor, leaving puts it back (identical to the start) and then 0 frames.
  - Keyboard alone: Tab from the top reaches every shelf label in slot order, with a visible 2 px focus ring; the focused tape pulls out; Enter opens the album. A click on a 3D tape opens its album.
  - Full shelf (12 tapes, the 4 seed albums repeated by an intercepted New releases response, 14 in all): all 12 on the shelf, 12/12 labels reached by Tab in order, "Show more" puts page 2 below as cards; about 99 draw calls a frame (budget 150).
  - 60 fps: production build (`vite preview`), 12 tapes, pulls driven by focus and by the pointer for 3 s each: the slowest frame took 14.2 ms (mean 7.0 ms at the 144 Hz refresh). In the dev server, pointer hover has a p95 of 21 ms (React development mode).
  - Library: the listener's 2 saved albums on the shelf. Lite mode: card grid, no canvas.
  - Deck panel opened over the home page hides the shelf; after Esc it is back.
  - No console errors (only the expected 400 for an intercepted fake album id).

Not verified: a real shelf of 12 different albums (the seed has 4; the 12-tape runs used copies); small screens (labels shrink and truncate; responsive work is F7); screen readers beyond the named list of links.

Deviations from the plan: the twin list is the visible label links on the rails (ADR-069), not a separate list; the library shelf covers the Saved albums tab only (mixtapes and the other tabs keep their lists).

Dev data: no changes.

### F5. Mixtape editor polish — Done (2026-12-19)

Decision: ADR-070 (edit in place beside the 3D tape, because a 3D tape cannot show inside a modal dialog; New mixtape dialog with a 2D preview; eight colour swatches plus custom; adder avatars on collaborative mixtapes only). No new dependencies, no backend change. Built in `frontend/`:
- Mixtape page: the header tape is now `Tape` (3D, hover tilt, drag rotate; 2D in Lite with the handwritten title). Edit shows the form beside it; the label follows the title (150 ms after typing pauses) and the colour at once; Cancel restores, Save stores. The page is keyed by mixtape id.
- `MixtapeFormDialog.tsx`: `MixtapeForm` (reports the draft title and colour, optional Cancel) and the New mixtape dialog with a live 2D preview. `components/TapeColorPicker.tsx`: radio group of eight swatches plus a custom colour. `lib/useDebouncedValue.ts`. `Tape` gained `handwritten`.
- `three/useLabelTexture.ts`: a changed label keeps the previous texture on screen until the new one is drawn (no blank tape while typing); drawn label promises are marked fulfilled so `use()` returns them at once.
- Entries: `useReorderEntries` (optimistic order; on failure the previous order comes back at once, a toast, then a reload; an older answer never overwrites a newer drag); rows split into a sortable wrapper and memoised cells; stable props for the drag context; drags locked to the vertical axis; screen reader announcements name the track and position (they read raw ids before); adder avatar and name only on collaborative mixtapes.

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 113/113 (new: reorder shows at once and keeps the saved order; a failed save restores the old order, toasts and marks the mixtape for reload, and fails if the rollback line is removed; collaborative detection; colour picker; the form reports drafts and cancels), `pnpm exec playwright test` 2/2.
- Headless Edge on the integrated GPU, dev servers plus the seed, as the listener; a temporary 50-entry mixtape was created through the API and deleted afterwards:
  - Late Night Mixtape (collaborative): every entry shows who added it with an avatar (4 by Demo Listener, 2 by Reel Neighbours). The 50-entry solo mixtape shows none.
  - Inline edit: typing a title redraws the 3D label (screenshot shows the new handwriting), picking Purple recolours the shell, then 0 frames; Cancel gives back the saved tape exactly; Save stores the new title and colour (checked through the API).
  - Drag reorder, 50 entries, production build: during the drag mean 10.1 ms and p95 13.9 ms a frame. The first drag on a page has one 65-120 ms pause at pick-up, also with 5 entries (first use of the drag code); later drags have no long tasks, one frame up to about 49 ms at pick-up, then 21-28 ms at most. The new order matches the server's.
  - Failed reorder (the save answered 403 after 800 ms): the row moves at once, then the old order comes back with the toast "The new order could not be saved, so it was put back."
  - Keyboard reorder (handle, Space, Arrow Down, Space) still works; the live region says, for example, "Screen Door Swing dropped at position 6."
  - New mixtape dialog: the 2D preview writes the typed title and takes the picked colour. Lite mode: no canvas, the 2D tape writes the typed title.
  - No console errors. The F2 and F4 browser checks still pass with the changed label hook.

Not verified: a real lost permission (the 403 was simulated; the API's own 403 is covered by backend tests); dragging on touch screens; other browsers; screen readers beyond the live region text.

Deviations from the plan: editing an existing mixtape is no longer a dialog (ADR-070); "smooth" for 50 entries means steady frames during the drag, with one short pause at pick-up (see above).

Dev data: no changes (the temporary mixtape was deleted).

### F6. Studio cassette designer and dashboard polish — Done (2026-12-19)

Decision: ADR-071 (designer beside the controls, deck display charts, percent tape counter, alert cards). No new dependencies, no backend change. Built in `frontend/`:
- Designer: the Cassette panel of `AlbumForm` shows a 3D `Tape` (drag to turn) that follows the unsaved title (150 ms after typing pauses), colour and style; colour is `TapeColorPicker` (F5), style is the new `components/TapeStylePicker.tsx` (four radio cards). The New album dialog (`inDialog`) and Lite mode show 2D. Locked statuses disable the controls as before. After a save the editor also refreshes the new releases and library lists.
- Dashboard: `charts.tsx` in the deck display theme (dark inset panel, dotted grid, Oswald ticks, amber glowing area trace, top tracks as VU lamps from `vuSegments.ts`, taller panel so every track is named); `TapeCounter.tsx` (three rolling digits, a meter with the value in words) for storage, amber from 80% and red from 90% with "Filling up" / "Almost full"; alerts as cards with icon, title per type, severity in words, message and "Open release".

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 123/123 (new: tape counter digits, clamping and meter; VU colours; style picker; designer tape follows unsaved colour and style and Save sends only those fields, 2D in a dialog, locked album disables the pickers; dashboard storage counter with and without the warning, alert cards), `pnpm exec playwright test` 2/2.
- Headless Edge on the integrated GPU, dev servers plus the seed, as the seed artist:
  - Designer on Side A Stories: picking Metal and then Teal changes the 3D tape at once, then 0 frames; dragging turns it; the header tape keeps the saved red until Save.
  - Save stores `{ color: #1B998B, style: METAL }` (read back from the API); the header tape turns teal. Acceptance: the album page's 3D tape and the home shelf tape (reached by the sidebar link) both show the teal metal shell. The original cassette was put back through the API afterwards.
  - Dashboard: the counter reads 003 ("3% used, 16.0 MB of 500.0 MB"); three alerts served by interception show as cards (Storage almost full / Critical, Plays dropped / Warning, Release rejected / Warning with Open release); the charts show the amber traces and VU lamps (screenshots checked).
  - Lite mode: the designer shows the 2D tape, no canvas. No console errors.

Not verified: the counter's roll animation (storage does not change during a visit; the transition is CSS only); the amber and red states on a real near-full account (covered by unit tests); other browsers.

Deviations from the plan: none beyond ADR-071's choices; the New album dialog keeps a 2D preview for the same reason as ADR-070.

Dev data: Side A Stories' cassette was changed and restored (its `updatedAt` moved).

### F7. Accessibility, performance, quality pass — Done (2026-12-19)

Decision: ADR-072 (laptop, tablet and phone layouts; shaped skeletons; every mutation result reported; studio and admin loaded on demand). No new dependencies, no backend change. Built in `frontend/`:
- Layout: `AppLayout` has a full sidebar from 1024 px, an icon sidebar on tablets and a Menu button with the navigation in a dialog on phones; a "Skip to content" link comes first. The player bar, queue, deck panel, card grids, search, studio and admin tab rows, the review queue row, the album form and the dashboard figures fit a 390 px phone; the shelf shows cards on phones (`lib/useMediaQuery.ts`).
- Loading and empty states: `components/Skeleton.tsx` (card grid, track list, table, figures, detail page) passed to `QueryState`, which still announces "Loading …"; empty messages for the home shelf and trending.
- Feedback: error toasts on invite accept and decline; "Mixtape saved" after the in-place edit. Every other mutation already showed its success and errors (checked mutation by mutation).
- Accessibility: charts no longer take focus inside their hidden display; the upload buttons' file input is hidden from assistive tech; closing a track menu returns focus to its button (and so does a dialog it opened); track subtitles cut each link inside the column so phone tap targets stay clear.
- Performance: studio and admin pages in their own chunks (`lazyPages.ts`); `three/CompileFirst.tsx` shows 3D content once its shaders are compiled, without blocking; the dashboard skeleton matches the figures' rows.

Verified:
- `pnpm build` ok, `pnpm lint` clean, `pnpm test` 133/133 (new: skeleton and errors in `QueryState`; phone menu, sidebar names and skip link in `AppLayout`; shelf cards on a phone; invite errors as toasts; track menu focus), `pnpm exec playwright test` 2/2.
- Acceptance, production build (`vite preview`) in headless Edge on the integrated GPU: Lighthouse accessibility 100 on Home, Album and Studio. Also 100 on search, login, register, forgot password, artist, not found, library (two tabs), history, invites, settings, mixtape, studio releases and editor, and the four admin pages; at phone size 100 on home, album, studio, search, history, library, mixtape and settings.
- Acceptance: 60 quick client-side moves between the shelf, album, artist, library and mixtape pages (150-400 ms apart) and 10 quick deck opens while playing: the page's WebGL context was never lost (the only loss is the start-up probe freeing its test context) and the app stayed in 3D.
- Keyboard only (18 checks): skip link; shelf label to album; every Tab stop on the album page shows a focus ring; Play; deck open, its controls, close; like and unlike; track menu to Add to mixtape, Escape returns focus to the menu button; phone menu open, links, Escape back to the button, link closes it; editor style cards with arrow keys. Reduced motion: skeleton pulse, tape counter, reels, 3D motion and Recharts (its default follows the setting) stay still.
- Screens: no sideways overflow at 390 and 768 px (and 1024 px for the guest pages) on 14 pages as guest, listener, artist and admin (screenshots checked); phone menu, playing bar and queue placement checked in the browser.
- Performance: main bundle 324 kB to 201 kB gzipped (the charts library moved to the dashboard chunk). Home on a cold browser: Lighthouse total blocking time 3.1 s to 1.7 s and the longest task 3.0 s to 1.4 s (shader compile moved off the first frame); on repeat visits the long tasks are gone (about 0.1 s in all). Layout shift: Home 0.164 to 0.052, Studio 0.097 to 0.001.
- Regression: the F2-F6 browser checks pass again (F2 failed once on its first album load, which had not shown its title within the script's wait, and passed on the rerun; not reproduced in a separate load). The F5 check's temporary mixtape was deleted and the F6 check put Side A Stories' cassette back (read back from the API).

Not verified: a real screen reader (names, roles and announcements were checked through Lighthouse, Testing Library roles and the keyboard run, not by listening); real phones and tablets (emulated sizes in Edge only); touch gestures; browsers other than Edge; the ~1.4 s first-visit freeze on other GPUs (it comes from three.js prefiltering the environment map, once per visit).

Deviations from the plan: models are not preloaded per route (all three are 30 kB together and already preload with the first 3D view); `rollup-plugin-visualizer` ran once from a temporary config outside the project and is not a dependency. The home and library shelves still show the card grid for a moment before the 3D shelf on a first visit (ADR-069); that remaining layout shift (0.05) stays.

Dev data: unchanged (likes toggled and put back; the F5 and F6 checks restore what they change). Note: reloading twice while a session refresh is in flight can sign the user out, because the refresh token rotates and a reused one revokes the session (ADR-008, by design); seen only in a test script, not changed.

### Glass consistency pass (after R2, 2026-12-19)

- Review: only primary buttons were liquid glass, and they looked like holes in the panels (dark tint over a copy of the darker page background). Secondary, danger, link buttons, chips, tabs, the player's Play and the settings checkboxes each had their own look. Fix and rules: ADR-081.
- Changed: light root glass tint; `GlassButton` tones (clear, primary, danger) and the new `GlassLink`, `GlassTabs`, `useGlassControl`; `Button` all glass; file pickers, Sign up / Log in, Public page, genre links, Show more, Open queue, Open tape deck, Remove collaborator on glass; `GlassSegmented` for Your tapes and the admin status filters; `GlassTabs` for Library, Search, the studio pages and the studio status filter; `GlassSwitch` for the settings; the player's Play/Pause a primary glass circle; icon buttons share one hover tint.

Verified: lint clean, types ok, build ok, Vitest 166/166 (3 new: tones, `GlassLink`, `GlassTabs`; the Your tapes test drives the segmented control through its change event), Playwright 5/5. Close-up screenshots before and after (album actions, player bar, login, studio releases, settings): primary now stands out, clear glass sits above the panel, all choice groups share one look. Lighthouse accessibility 100 on Home, Album and Studio (`color-contrast` passes). Not verified: Safari / WebKit; a real screen reader on the switches and segmented controls.

### R2. Three-panel shell — Done (2026-12-19)

- New frame (`AppLayout`, `.app-frame` in `index.css`): top bar (wordmark, Home, search pill, invites bell, account menu; `TopBar.tsx`), Your tapes (`features/collection/`), the page, Now playing (`features/player/NowPlayingPanel.tsx`) and the player bar. The sidebar is gone; the phone Menu dialog holds the navigation and Your tapes.
- Layers: background at -3, each panel's glass (`PanelGlass`) at -2, the canvas at -1, content on top. `three/ClipToPanel.tsx` clips the tape, shelf and deck Views to their panel.
- Your tapes: chips Mixtapes / Albums / Artists, Liked tracks pinned, filter, Recent / A to Z, "Show more"; filtering or sorting loads the whole list up to 200 rows. Guests get a log-in invitation.
- Now playing: tape with spinning reels and progress, title, artist, like, Open tape deck, About the artist (cached 5 min), the next three in the queue and Open queue; empty state; a third panel from 80rem, a panel over the page below that.
- Player bar: Now playing toggle, glass volume slider; queue state in the `ui` store; the deck returns focus to the button that opened it.
- Choices: ADR-080 (the user answered navigation, collection lists, guests and small screens).

Verified: lint clean, types ok, build ok, Vitest 163/163 (16 new: collection rows and panel, Now playing, the account menu and toggles), Playwright 5/5 (two new layout tests: three panels side by side at 1440 px and closing/reopening Now playing; at 1100 px Now playing opens over the page, Esc closes it and focus returns to the toggle). The smoke test now opens the account menu for Studio and Log out and checks that the new mixtape appears in Your tapes. Screenshots at 1440, 1100 and 390 px with 3D on: a tape scrolled half out of the page is cut at the panel edge and does not draw over the top bar. Keyboard order (Chromium and Firefox): top bar, then Your tapes (chips, filter, sort, every row), then the page. Lighthouse accessibility 100 on Home, Album and Studio (production build; the `label-content-name-mismatch` note stays for R3). Layout shift on Home 0.024 (was 0.052), same source as before. No page errors.

Not verified: Safari / WebKit; a real screen reader; real phones and tablets (emulated sizes only); the 200-row cap with a real account that large (unit-tested with 25 rows over two pages); touch.

Dev data: two "Smoke Tape" mixtapes left by failed smoke runs during R2 were deleted.

### R1. Liquid glass foundation — Done (2026-12-19)

- Tokens and type (11.4): Bricolage Grotesque self-hosted (Oswald and Inter removed, also from the 3D label and charts), sentence case everywhere, scale 25 / 31 / 39 px, status colours desaturated.
- Glass: frosted utilities `glass`, `glass-raised`, `glass-float`, `glass-row` with opaque fallbacks; the `--lg-*` theme; the background layer `AppBackdrop` tinted by the page's tape (`usePageTape` on album and mixtape pages); wrappers `GlassButton`, `GlassSegmented`, `GlassSwitch`, `GlassSlider`, `GlassPanel` on `useSurface`; the library registered once in `main.tsx`.
- Shared components restyled: `Button` (glass primary, ghost, new danger), `TextField`, `Dialog` (liquid glass body), `Toaster`, cards, pagination, skeletons, file picker, tape pickers, the frame (sidebar, top bar, player bar), track menu and queue, studio charts (cyan trace) and figure cards, admin boxes, form fields across pages. The analytics range controls use `GlassSegmented`.
- Choices made while building it: ADR-079.

Verified: lint clean, build ok, Vitest 147/147 (14 new wrapper tests), Playwright 3/3 (the smoke test's preview check now matches the badge's new text exactly). In Chromium and Firefox the switch (Space), slider (arrows, End), glass button (Enter), segmented controls (arrows, also on the studio page) work by keyboard and the glass refracts the background. Reduced transparency (Chromium emulation) turns every glass layer opaque. No request leaves localhost, no page errors. Lighthouse accessibility 100 on Home, Album and Studio (production build; `color-contrast` passes). Contrast computed for the worst background spot with every preset tape colour and white: secondary text at least 5.07:1, Signal 5.77:1. Screenshots at 1440 and 390 px wide.

Layout shift: 0.052 on Home, from the New releases shelf replacing its placeholder; the same at the last commit (0.053), so not from R1. The shelf goes in R2/R5. Album and Library: 0.

Not verified: Safari / WebKit; a browser without `backdrop-filter` (the opaque fallback is a plain `@supports` rule); a real screen reader; contrast with the browser's contrast tool by hand (Lighthouse and computed values instead); a dialog under Lighthouse (it cannot open one; checked in screenshots).

### R0. Decisions and baseline — Done (2026-12-19)

- ADR-074 to ADR-078 written; `FRONTEND_PLAN.md` notes added (sections 3, 4.1, 4.2, 5.4, 6) and R0-R7 rows above.
- Phone deck fix (audit F1, P0): the deck panel and `<main>` name their grid column on every width, so the deck fills the page area on phones and the player bar stays at the bottom. The new `tests/layout.spec.ts` failed before the fix (deck at x=211) and passes after it.
- Baseline in `docs/REF/baseline-r0/` and Lighthouse numbers: see `FRONTEND_ITERATIVE.md`, "R0 result".
- Liquid glass spike: vendored `src/vendor/liquidglass/` (MIT, commit `d5db099`, with `SOURCE.md`), `GlassButton`, `GlassSegmented`, `optics.ts`, `glass.d.ts`, `glass.css`; dev-only page `/dev/glass`. Result: keep the library (details in `FRONTEND_ITERATIVE.md`).

Verified: lint clean, Vitest 133/133, build ok (no spike code in `dist/`), Playwright 3/3 (two smoke tests and the phone layout test). Spike checks automated in Chromium, Edge and Firefox.

Not verified: Safari / WebKit, a real screen reader, `prefers-reduced-transparency`, Perf panel numbers (zeros in headless mode; to read at the start of R1).

### Palette change (ADR-073) — Done (2026-12-19)

Outside the F steps, at the user's request: the warm palette is replaced by a dark, slightly cold one (`index.css` tokens, plus the copies in `charts.tsx`, `TapeCounter.tsx`, `Deck2D.tsx`, the key light in `StudioLights.tsx`, and the login tape colour in `AuthLayout.tsx`).

Verified: lint clean, Vitest 133/133, build ok; browser check at 1440x900 of login, home, album while playing, deck and the studio dashboard; contrast of every token pair computed (all AA, lowest 4.8:1).

Playwright smoke 2/2. Not verified: tablet and phone widths with the new colours (only token values changed, no layout). Still warm on purpose: amber chart trace and VU glow (ADR-071), cream tape labels, the colours baked into `shelf.glb` and `deck.glb`.

Notes for later steps:
- `prisma migrate reset` (run by `pretest:e2e` / `pretest:cov`) is blocked by Prisma for AI agents and needs the user's explicit consent text each time it runs.
- `pnpm` reports `@parcel/watcher` build script ignored; harmless (optional watcher backend).
- The dev database is reset and seeded (B12): only the four seed accounts and their content; the hand-made genres and dev users from B2-B11 runs are gone.
- Do not put temporary `.ts` files in `backend/`: `nest start --watch` restarts on them.
