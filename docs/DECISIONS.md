# Ritmo: Decision Log

Short architecture decision records. Add new ones at the end. Do not rewrite an accepted decision; add a new one that supersedes it and mark the old one `Superseded by ADR-xxx`.

| # | Decision | Status |
| --- | --- | --- |
| 001 | Custom project: music streaming with cassette concept | Accepted |
| 002 | Backend first in 2 days, then frontend iterations | Accepted |
| 003 | NestJS 11 + PostgreSQL 16 + Prisma 6 | Accepted (lecturer check: Q1) |
| 004 | Pin Prisma 6, not Prisma 7 | Accepted |
| 005 | CommonJS-only backend dependencies | Accepted |
| 006 | Own JWT guard instead of Passport | Accepted |
| 007 | Access token in memory, rotating refresh token in httpOnly cookie | Accepted |
| 008 | Refresh rotation with family revocation | Accepted |
| 009 | `@node-rs/argon2` (argon2id) for passwords | Accepted |
| 010 | Per-account login lockout plus global throttling | Accepted |
| 011 | Local disk storage, UUID names, memory uploads, own signature check | Accepted |
| 012 | Audio only through the stream endpoint with Range support | Accepted |
| 013 | Signed stream token in the URL, 2-hour lifetime | Accepted |
| 014 | Release state machine with explicit endpoints and audit log | Accepted |
| 015 | Play counting rules and daily rollup table | Accepted |
| 016 | Popularity = all-time play count; trending = last 7 days | Accepted |
| 017 | Playlist positions without a unique constraint | Accepted |
| 018 | 404 for invisible, 403 for visible but forbidden | Accepted |
| 019 | Response mappers define the contract; sanitising interceptor as safety net | Accepted |
| 020 | Domain events awaited with `emitAsync`; listeners swallow mail errors | Accepted |
| 021 | Mail via nodemailer with TypeScript templates; Mailpit locally | Accepted |
| 022 | Jakarta calendar days; timestamps stored in UTC | Accepted |
| 023 | E2E tests against a real test database, single worker | Accepted |
| 024 | Test fixtures generated in code | Accepted |
| 025 | Cassette fields in the backend from day one | Accepted |
| 026 | HTML developer console served by the API | Accepted |
| 027 | React 19 + React Three Fiber for the frontend | Accepted |
| 028 | One shared canvas with drei `View`, render on demand | Accepted |
| 029 | Lite mode: full feature parity without WebGL | Accepted |
| 030 | Vite proxy for same-origin development | Accepted |
| 031 | Integer sizes instead of BigInt | Accepted |
| 032 | One global role per user | Accepted |
| 033 | Soft delete only for taken-down albums | Accepted |
| 034 | Lecturer-dependent defaults (Q1, Q4, Q5) used until answered | Accepted (pending lecturer) |
| 035 | Repository in `finale/ritmo/`, docs stay in `finale/docs/` | Superseded by ADR-039 |
| 036 | `127.0.0.1` instead of `localhost` in `DATABASE_URL` | Accepted |
| 037 | `dotenv` pinned to 16 | Accepted |
| 038 | `PROGRESS.md` tracks step status | Accepted |
| 039 | `finale/` is the only repository | Accepted |
| 040 | `sanitize-html` pinned to 2.17.5 | Accepted |
| 041 | Track number edits, numbering gaps, deleted albums in `/me/albums` | Accepted |
| 042 | Re-inviting declined collaborators and the collaborator limit | Accepted |
| 043 | Non-public items in library lists; visibility of report targets | Accepted |
| 044 | Empty admin digests and suspended recipients | Accepted |
| 045 | `cleanText` stores plain text (entities decoded) | Accepted |
| 046 | The seed clears old uploads only on an empty database | Accepted |
| 047 | Quoted `SEED_ADMIN_PASSWORD` and a strength check in the seed | Accepted |
| 048 | `sharp` ^0.35.5; accepted `pnpm audit` findings | Accepted |
| 049 | After sign-up the app shows "Check your email" | Accepted |
| 050 | Fonts: Oswald, Inter, Caveat (resolves Q9) | Accepted |
| 051 | `APP_URL` points to the React app | Accepted |
| 052 | Frontend toolchain versions | Accepted |
| 053 | F1 delivered in four reviewed parts | Accepted |
| 054 | Player queue rules | Accepted |
| 055 | Account-only actions for guests | Accepted |
| 056 | Adding tracks to a mixtape from the track menu | Accepted |
| 057 | Invites page with a sidebar badge | Accepted |
| 058 | Lite mode toggle arrives with the 3D in F2 | Accepted |
| 059 | Track order in the studio: up and down buttons | Accepted |
| 060 | Featured artists picked from artist search | Accepted |
| 061 | Report resolution records only; moderation on the album page | Accepted |
| 062 | Playwright smoke tests with the bundled Chromium | Accepted |
| 063 | First cassette model: a scripted blockout | Accepted |
| 064 | Lite mode rules | Accepted |
| 065 | Album tape interactions in F2 | Accepted |
| 066 | three.js pinned to 0.182 | Accepted |
| 067 | Tape deck: scripted model, panel over the page, Stop ejects | Accepted |
| 068 | VU meters from a Web Audio analyser | Accepted |
| 069 | Tape shelf: two rows of six, labels on the rails, page 1 on the shelf | Accepted |
| 070 | Mixtape editor: edit beside the 3D tape, colour swatches, adders on collaborative mixtapes | Accepted |
| 071 | Studio cassette designer beside the controls; deck display charts; tape counter for storage | Accepted |
| 072 | Quality pass: three screen sizes, shaped skeletons, every result reported, on-demand studio and admin code | Accepted |

---

### ADR-001 Custom project: music streaming with cassette concept
Context: the brief allows a custom project assessed for complexity; the Advanced E-commerce Dashboard sets the bar. Decision: a music streaming platform mapped feature by feature to the E-commerce Dashboard (`PRODUCT_SPEC.md` section 3), presented through a cassette-tape visual concept. Consequences: the mapping table is the evidence for complexity; the 3D concept supports the "innovation" bonus but must not risk the core requirements.

### ADR-002 Backend first in 2 days, then frontend iterations
Context: the author wants a working local backend quickly and to iterate on visuals afterwards. Decision: phase 1 builds the full API, tests and an HTML console in two days following `BACKEND_PLAN.md`; phase 2 builds the React app. Consequences: the API contract must be complete before frontend work, including fields only the 3D UI uses (ADR-025).

### ADR-003 NestJS 11 + PostgreSQL 16 + Prisma 6
Context: the brief recommends NestJS and its testing tools; the model is relational with ordered and many-to-many relations. Decision: NestJS 11 on Express 5, PostgreSQL 16 in Docker (port 5433), Prisma 6. Consequences: parameterised queries by default; migrations in `prisma/migrations`. Switching to TypeORM would change data access code but not the architecture.

### ADR-004 Pin Prisma 6, not Prisma 7
Context: Prisma 7 changed generator output, configuration loading and client setup, and most examples and AI training data reflect Prisma 6. Decision: `prisma@^6` and `@prisma/client@^6`, classic `prisma-client-js` generator, no `prisma.config.ts`. Consequences: predictable setup for vibecoding; upgrade is a later, separate task.

### ADR-005 CommonJS-only backend dependencies
Context: Jest with ts-jest cannot load ESM-only packages without extra configuration, a common failure in vibecoded NestJS projects. Decision: only CommonJS packages; `music-metadata` pinned at 7.14.0; own file signature check instead of `file-type`; `crypto.randomUUID` instead of `uuid`. Consequences: slightly older metadata library; zero ESM configuration.

### ADR-006 Own JWT guard instead of Passport
Context: Passport adds strategies and indirection the author must explain line by line, and makes optional authentication on public routes awkward. Decision: one `JwtAuthGuard` using `JwtService`, global via `APP_GUARD`, with `@Public()` routes attaching a user when a valid token is present and never failing. The guard loads the user from the database each request. Consequences: role changes and suspension apply immediately; one extra indexed query per request.

### ADR-007 Access token in memory, rotating refresh token in httpOnly cookie
Decision: 15-minute access JWT returned in the body and kept in memory; 7-day refresh token in cookie `ritmo_rt` (httpOnly, SameSite=Strict, path `/api/auth`, Secure outside local HTTP). Consequences: XSS cannot read tokens from storage; reload triggers a refresh call; cross-site requests cannot use the cookie.

### ADR-008 Refresh rotation with family revocation
Decision: store SHA-256 hashes with a `familyId`; rotate on each use; presenting a revoked token revokes the family. Consequences: stolen tokens are detected on reuse; clients must share one in-flight refresh to avoid revoking themselves.

### ADR-009 `@node-rs/argon2` for passwords
Context: the `argon2` package needs native compilation that often fails on student machines. Decision: `@node-rs/argon2` (prebuilt binaries), argon2id, 19 MiB memory, 2 iterations. Consequences: no build toolchain needed.

### ADR-010 Per-account login lockout plus global throttling
Decision: 5 failed logins within 15 minutes lock the account for 15 minutes (429), stored on the user row; `@nestjs/throttler` limits requests per IP (skipped in tests). Consequences: brute force is slowed per account and per IP; lockout behaviour is testable without timing hacks.

### ADR-011 Local disk storage, UUID names, memory uploads, own signature check
Decision: Multer memory storage with per-route limits; content checked by signature; images re-encoded by sharp to WebP; files written under `uploads/{audio,images}/<uuid>` and tracked in `FileAsset`; disk file removed if the database step fails. Consequences: meets "local server storage"; simple cleanup; memory use bounded by the 10-file, 20 MB limits.

### ADR-012 Audio only through the stream endpoint with Range support
Decision: images are static; audio is only served by `GET /tracks/:id/stream` with 206/416 handling and a byte cap for guests. Consequences: access rules apply to audio; browsers can seek. The guest cap is exact only for constant-bitrate files (Q7).

### ADR-013 Signed stream token in the URL, 2-hour lifetime
Context: `<audio>` cannot send an Authorization header, and a 5-minute token breaks seeking after a pause. Decision: `stream-url` issues a JWT bound to user and track with a separate secret, valid 2 hours; the player re-requests on error. Consequences: token appears in URLs, so the URL is never logged and the error filter strips query strings.

### ADR-014 Release state machine with explicit endpoints and audit log
Decision: one transition table; explicit endpoints for submit, reopen, unpublish, approve, reject, takedown; every change logged. No implicit transitions on edit. Consequences: mirrors the order lifecycle of the E-commerce project; illegal transitions return 409 and are easy to test.

### ADR-015 Play counting rules and daily rollup table
Decision: count at `min(30, duration)` seconds listened, ignore repeats within 30 s per listener and track, and update `Play`, `Track.playCount` and `TrackDailyStat` in one transaction. Unique listeners per window are computed from `Play`. Consequences: fast dashboard queries; denormalised counters must stay consistent (tested).

### ADR-016 Popularity = all-time play count; trending = last 7 days
Context: sorting paginated search results by a windowed aggregate needs raw SQL. Decision: search popularity sorts by `Track.playCount`; trending uses a 7-day `groupBy` on the rollup. Consequences: simple, correct pagination; "popular" is all-time.

### ADR-017 Playlist positions without a unique constraint
Context: PostgreSQL checks non-deferrable unique constraints row by row, so shifting positions can collide. Decision: index `(playlistId, position)` without uniqueness; every change rewrites positions 0..n-1 in one transaction. Consequences: no collision errors; O(n) writes per reorder, fine at 500 entries.

### ADR-018 404 for invisible, 403 for visible but forbidden
Decision: callers who may not see a private resource get 404; callers who can see it but not change it get 403. Consequences: existence is not leaked; tests assert both.

### ADR-019 Response mappers define the contract
Context: `@Exclude` does not work on plain Prisma objects. Decision: every response is built by a mapper matching `ARCHITECTURE.md` section 8; a global interceptor strips sensitive keys as a second line of defence. Consequences: stable contract for the frontend; no accidental leaks.

### ADR-020 Domain events awaited with `emitAsync`
Decision: services `await emitAsync`; listeners catch and log mail errors. Consequences: requests wait for local SMTP (fast with Mailpit) but never fail because of it; tests can assert mail calls without waiting.

### ADR-021 Mail via nodemailer with TypeScript templates; Mailpit locally
Context: template files need build asset copying; mailer modules add many peer dependencies. Decision: plain nodemailer and template functions with HTML escaping. Consequences: no asset configuration; templates are covered by tests.

### ADR-022 Jakarta calendar days; timestamps in UTC
Decision: day boundaries for release dates, rollups and analytics use UTC+7 (no DST); `releaseDate` and rollup dates are `@db.Date`; timestamps are UTC. Cron jobs use `Asia/Jakarta`.

### ADR-023 E2E tests against a real test database
Decision: `ritmo_test` database, reset before each run and truncated before each test, `--runInBand`; mail service mocked; schedule module disabled; throttler skipped. Coverage collected from E2E runs with a 70% threshold. Consequences: tests exercise constraints and transactions; slower than mocks but trustworthy.

### ADR-024 Test fixtures generated in code
Decision: WAV and PNG fixtures are generated by functions; no binary files or copyrighted audio in the repo. The seed uses the same helpers. Consequences: deterministic, licence-free test and demo data.

### ADR-025 Cassette fields in the backend from day one
Decision: `Album.cassetteColor`, `Album.cassetteStyle` and `Playlist.cassetteColor` exist in the first migration and in every response. Consequences: the 3D frontend needs no backend changes.

### ADR-026 HTML developer console served by the API
Decision: plain HTML/JS in `backend/public`, no build step, CSP-compliant (external script only). Consequences: every user story is demonstrable at the end of day 2; it is a developer tool, replaced by the React app for the final demo.

### ADR-027 React 19 + React Three Fiber for the frontend
Decision: React 19, Vite, `@react-three/fiber` 9, `@react-three/drei` 10, Tailwind 4, TanStack Query, Zustand. Consequences: declarative 3D with React components; large ecosystem; React satisfies the brief's framework requirement.

### ADR-028 One shared canvas with drei `View`, render on demand
Decision: a single `<Canvas>` with `View` regions; `frameloop="demand"`, continuous only while playing or dragging. Consequences: one WebGL context, low idle cost, no context-loss issues when navigating.

### ADR-029 Lite mode with full feature parity
Decision: every feature works with 2D illustrations when WebGL is missing, motion is reduced, or the user opts out; the 3D chunk is not loaded then. Consequences: accessibility and robustness; 3D can never block the demo.

### ADR-030 Vite proxy for same-origin development
Decision: the frontend dev server proxies `/api` and `/uploads` to the backend. Consequences: refresh cookie, canvas textures and Web Audio all work without CORS edge cases; CORS stays configured for direct access.

### ADR-031 Integer sizes instead of BigInt
Decision: storage sizes are `Int` bytes. Consequences: JSON-safe; limits up to about 2 GB per artist, far above the 500 MB quota.

### ADR-032 One global role per user
Decision: `Role` on `User`; artists inherit listener abilities; admins are seed-only and cannot be artists. Consequences: simple RBAC.

### ADR-033 Soft delete only for taken-down albums
Decision: drafts and rejected albums are hard-deleted with their files; published albums must be unpublished first; taken-down albums are soft-deleted. Consequences: analytics history remains for anything that was ever public.

### ADR-034 Lecturer-dependent defaults (Q1, Q4, Q5) used until answered
Context: B0 depends on Q1 (Prisma or TypeORM), Q4 (pnpm) and Q5 (Docker), which the lecturer has not answered yet. Decision: the user approved the defaults on 2026-12-16: Prisma 6, pnpm 10, Docker for PostgreSQL and Mailpit. Consequences: the rows stay in `OPEN_QUESTIONS.md` until the lecturer answers; a different answer changes data access code (Q1) or the README (Q4, Q5), not the contract.

### ADR-035 Repository in `finale/ritmo/`, docs stay in `finale/docs/`
Superseded by ADR-039.
Context: `BACKEND_PLAN.md` section 1.1 creates a new `ritmo/` repo. Decision: the git repo is `finale/ritmo/` (`backend/`, `docker-compose.yml`, `docker/`); the planning documents stay outside it in `finale/docs/`. Consequences: the docs are not versioned with the code; Claude Code started inside `ritmo/` does not load `finale/docs/CLAUDE.md` automatically.

### ADR-036 `127.0.0.1` instead of `localhost` in `DATABASE_URL`
Context: on the development machine Docker Desktop does not answer on `[::1]:5433`, and the Prisma engine tries IPv6 first, so `localhost` gives P1001. Decision: `.env`, `.env.example` and `.env.test` use `127.0.0.1:5433`. Consequences: none for the app; `resetDb` still guards on `ritmo_test` in the URL.

### ADR-037 `dotenv` pinned to 16
Context: `dotenv` 17+ ships its own `dotenv` binary (`dotenv run ...`), which shadows the `dotenv-cli` binary, so the `pretest:e2e` / `pretest:cov` scripts (`dotenv -e .env.test -- ...`) fail. Decision: `dotenv@^16` (no binary, same `config({ path, override })` API); `dotenv-cli` stays on the latest version. Consequences: upgrading `dotenv` later needs the scripts changed to the new CLI first.

### ADR-038 `PROGRESS.md` tracks step status
Context: the user asked for a progress record for every step done. Decision: `docs/PROGRESS.md` lists each backend and frontend step with status, date, gate result and deviations; it is updated whenever a step's status changes. Consequences: a new session reads it first to find the current step.

### ADR-039 `finale/` is the only repository
Context: the user made `finale/` the git repository (remote `origin` on GitHub) holding the docs, replacing the nested `ritmo/` repo from ADR-035. Decision: one repo rooted at `finale/` with `backend/`, `docker-compose.yml`, `docker/`, later `frontend/`, and `docs/`; `CLAUDE.md` sits at the root so Claude Code loads it. Consequences: docs and code are versioned together; the Docker Compose project name is now `finale` (containers `finale-postgres-1`, `finale-mailpit-1`, new volume `finale_pgdata`); the old `ritmo_pgdata` volume is unused.

### ADR-040 `sanitize-html` pinned to 2.17.5
Context: `sanitize-html` 2.17.6+ depends on `htmlparser2` 12, which is ESM-only; Node 22 loads it, but Jest fails with `Cannot use import statement outside a module` (the pitfall in `BACKEND_PLAN.md` section 6). 2.17.5 uses `htmlparser2` 10, which ships a CommonJS build. Decision: exact pin `sanitize-html@2.17.5`, like `music-metadata@7.14.0` (ADR-005). `@types/sanitize-html` still pulls `htmlparser2` 12, but only for types, never at runtime. Consequences: upgrading needs a CommonJS-compatible release or Jest ESM configuration.

### ADR-041 Track number edits, numbering gaps, deleted albums in `/me/albums`
Context: the US-07 edit-rules table and B3 leave three behaviours open. Decision (user, 2026-12-16): changing `trackNumber` is a structural change, allowed only while the album is `DRAFT` (409 otherwise); deleting a track leaves a gap in the numbering (new tracks still get max + 1, the artist renumbers with `PATCH` if wanted); `GET /me/albums` leaves out soft-deleted (`deletedAt` set) albums, consistent with `GET /albums/:id` returning 404 for them. Consequences: no renumbering transaction; a deleted album disappears from every artist view.

### ADR-042 Re-inviting declined collaborators and the collaborator limit
Context: US-06 and B7 say inviting "an existing collaborator" is 409 and a playlist has at most 20 collaborators, but not how a DECLINED invite counts. Decision (user, 2026-12-16): a DECLINED invitee may be invited again; the row is reset to `PENDING` with the new role and invite time, and `playlist.invited` is emitted again. Only `PENDING` and `ACCEPTED` rows are "existing" (409) and only they count towards the limit of 20 (422). Consequences: a decline never blocks a seat or a later invite; pending invites still count, so an owner cannot send unlimited invites.

### ADR-043 Non-public items in library lists; visibility of report targets
Context: US-09 and B8 do not say what happens to likes, saves and plays of content that is later hidden, taken down or unpublished, and B8 only says a report target "must exist". Decision (user, 2026-12-16): liked tracks, saved albums and "my top 5" show only items that are publicly visible now; the rows are kept, so an item reappears if it is published again, and `DELETE` always works. Play history keeps every play (it is a record of what was listened to). `POST /reports` answers 404 unless the reporter can see the target (public, or owner/admin for albums and tracks, or a playlist role / PUBLIC / UNLISTED for playlists), matching the rule that hidden resources are 404. Consequences: the library never offers unplayable items; nobody can probe private playlists or drafts by id through reports.

### ADR-044 Empty admin digests and suspended recipients
Context: B10 does not say whether the daily admin digest (E9) goes out when there is nothing to do, nor whether suspended accounts receive bulk emails. Decision (user, 2026-12-16): `AdminDigestJob.run()` sends nothing (returns 0) when there are no pending reviews and no open reports; the new-release notice (E5), the weekly report (E8) and the admin digest (E9) skip suspended accounts. Emails tied to the user's own action (E1, E2) and to their own content (E3, E4, E6, E7) are unaffected. Consequences: no daily noise; suspended users get no marketing-style mail.

### ADR-045 `cleanText` stores plain text (entities decoded)
Context: the verbatim `cleanText` in `BACKEND_PLAN.md` section 2.9 strips tags with sanitize-html, which also HTML-encodes the text it keeps, so "Rock & Roll" was stored as "Rock &amp; Roll". JSON clients (React) would show `&amp;`, and HTML emails would escape it twice. Found while testing E3 in B10. Decision (user, 2026-12-16): after stripping, decode `&lt; &gt; &quot; &#39;` and finally `&amp;`, so the database holds plain text; escaping happens at output (React by default, `esc()` in email templates). Section 2.9 updated. Consequences: stored text is what the user typed minus tags; rows written in development before this change may still contain `&amp;` (the seed in B12 recreates the dev data).

### ADR-046 The seed clears old uploads only on an empty database
Context: `pnpm db:reset` empties the database but not `backend/uploads/`, so files from before the reset stay on disk without rows. Decision (user, 2026-12-16): when the database has no users at all, the seed deletes every file in `uploads/audio` and `uploads/images` before writing its own; a seed run on a database that has users never deletes files (and the seed skips anyway if the admin exists). Consequences: after a reset, disk and database match; uploads from a running dev database are never lost by running the seed.

### ADR-047 Quoted `SEED_ADMIN_PASSWORD` and a strength check in the seed
Context: in `.env` files an unquoted `#` starts a comment, so `SEED_ADMIN_PASSWORD=Admin#12345` was read as `Admin` and the seeded admin could not log in with the documented password. Found while running the B12 gate. Decision: the value is quoted in `.env.example`, `.env.test` and `BACKEND_PLAN.md`; the seed refuses a missing or weak value (8-64 characters with upper case, lower case, digit and symbol, the registration rule) instead of creating an admin with a surprising password. Consequences: a broken `.env` fails the seed loudly.

### ADR-048 `sharp` ^0.35.5; accepted `pnpm audit` findings
Context: the B12 checklist requires no unresolved high or critical `pnpm audit` findings. Six high findings: three in `sharp` <0.35.5 (libvips, libheif, librsvg), reachable because uploaded images are decoded by sharp; one in `music-metadata` <=11.12.1 (infinite loop in the ASF parser); two in `deepmerge-ts` and `effect`, dependencies of the `prisma` CLI's config loader. Decision (user, 2026-12-16): upgrade `sharp` to ^0.35.5 (still CommonJS; the whole E2E suite and the seed pass); accept the other three. `music-metadata` stays pinned at 7.14.0 (ADR-005, later versions are ESM-only) and the ASF parser is unreachable, because `MediaService` only parses files whose signature is MP3, FLAC, WAV or OGG. `deepmerge-ts` and `effect` run only in the developer's `prisma` CLI, never in the API, and the CLI must stay on major 6. Consequences: `pnpm audit` still lists 3 high findings, all documented here; recheck when upgrading Prisma or replacing `music-metadata`. The install command in `BACKEND_PLAN.md` section 1 now says `sharp@^0.35.5`.

### ADR-049 After sign-up the app shows "Check your email"
Context: `POST /auth/register` returns only `{ user }` and does not log in; `FRONTEND_PLAN.md` does not say what the React app shows next. Decision (user, 2026-12-17): the register page replaces the form with a "Check your email" message naming the address and a link to log in. The user verifies from the emailed link, then logs in normally. No automatic login. Consequences: the first login usually happens with a verified email; the contract is unchanged.

### ADR-050 Fonts: Oswald, Inter, Caveat (resolves Q9)
Context: `OPEN_QUESTIONS.md` Q9 left the fonts open, with OFL self-hosted fonts as the default. Decision (user, 2026-12-17): Oswald (condensed display, headings), Inter (body and UI), Caveat (handwriting on tape labels and mixtape titles), all SIL OFL 1.1. The Latin variable-weight `.woff2` builds from Fontsource are copied into `frontend/public/fonts` with their licence texts and `CREDITS.md`, loaded by `@font-face` in `src/index.css`; no font package is a dependency. Consequences: no third-party font requests; other scripts (for example Cyrillic) fall back to system fonts.

### ADR-051 `APP_URL` points to the React app
Context: email links use `APP_URL`; during backend work it was the dev console on `:3000`. `FRONTEND_PLAN.md` 5.2 says to point it at the React app. Decision (user, 2026-12-17): `APP_URL=http://localhost:5173` in `backend/.env.example` (and the local `.env`); `.env.test` keeps `:3000`, so tests are unchanged. Consequences: verify, reset, studio, admin and invite links open React routes; routes not built yet (studio, admin, library) show F1 placeholders until F1. The console's `verify-email.html` and `reset-password.html` on `:3000` still work when opened directly.

### ADR-052 Frontend toolchain versions
Context: `create-vite` 9 scaffolds TypeScript 7, oxlint and React 19.3, and the latest packages do not all fit together or this machine's Node 22.14. Decision (2026-12-17): TypeScript `~6.0.3` (typescript-eslint 8 supports `<6.1`); ESLint 9 + typescript-eslint + Prettier as the plan says, replacing oxlint; React and React DOM `~19.3.1` (`@react-three/fiber` 9 needs `<19.4`); React Router `^7.18` (the plan's major, not 8), with `RouterProvider` imported from `react-router/dom` so navigations can use `flushSync`; jsdom `^29` (jsdom 30+ needs Node 22.22). In Vitest, `react-router` and `react-router/dom` are aliased to their ESM files, because Node resolves them to different builds (ESM and CommonJS) and hooks would not find the router. Consequences: revisit the pins when upgrading Node or typescript-eslint; the test alias is only in the `test` block of `vite.config.ts`.

### ADR-053 F1 delivered in four reviewed parts
Context: F1 (all screens in 2D) is the largest iteration; `CLAUDE.md` allows a named part of an iteration per request. Decision (user, 2026-12-17): F1a listening (home, search, album, artist, player bar, like / save / follow, report); F1b mixtapes, collaborators, invites, library, history, settings; F1c studio and analytics; F1d admin, Playwright smoke test and a US-01..US-12 walkthrough. Each part stops for review with tests, a browser check and commit commands. Consequences: F1 is "In progress" until F1d; the F1 acceptance (every user story, smoke test) is checked at the end of F1d.

### ADR-054 Player queue rules
Context: US-04 lists the player controls but not how the queue behaves. Decision (user, 2026-12-17): playing a track from a list (album, search, chart, mixtape, liked tracks) replaces the queue with that list's playable tracks, starting at that track. Shuffle reorders only the tracks after the current one; turning it off restores the list order and keeps the current track. Previous restarts the track when more than 3 s have played, otherwise goes to the previous item. At the end of the queue with repeat off, playback stops; repeat all wraps around; repeat one loops the track (each loop is a new play). "Play next" inserts after the current item, "Add to queue" appends; the playing item cannot be removed. The queue lives in memory only and is lost on reload. Consequences: implemented in `features/player/engine.ts` and covered by `engine.test.ts`.

### ADR-055 Account-only actions for guests
Context: guests see like, save, follow, report and "new mixtape" actions that need an account; `USER_FLOWS.md` only says "401: log in first". Decision (user, 2026-12-17): the buttons are shown to guests; a click sends them to `/login?next=<current page>` without calling the API, and they return to the page after logging in (`useRequireLogin`). Consequences: guests discover the features; no 401 round trips for these actions.

### ADR-056 Adding tracks to a mixtape from the track menu
Context: US-05 says tracks can be added to a mixtape but no screen says where. Decision (user, 2026-12-17): every track list's "More" menu has "Add to mixtape…", which opens a dialog with the mixtapes the user owns or shares (`GET /me/playlists?scope=all`) and "New mixtape" (create, then add). The API's 409 (already in the mixtape), 422 (full) and 403 (viewer) messages show in the dialog. Guests are sent to log in (ADR-055). Consequences: no search box on the mixtape page; one way to add, everywhere a track is listed.

### ADR-057 Invites page with a sidebar badge
Context: `FRONTEND_PLAN.md` lists an `InvitesPage` but no route. Decision (user, 2026-12-17): `/invites` (logged in) lists pending invites with Accept and Decline; the sidebar link shows the pending count, refreshed on window focus. Accepting opens the mixtape, which then appears under Library > Shared with me. Consequences: route added to the route table in `FRONTEND_PLAN.md` section 6.

### ADR-058 Lite mode toggle arrives with the 3D in F2
Context: settings should hold the Lite mode toggle, but in F1 every screen is already 2D, so the toggle would do nothing. Decision (user, 2026-12-17): F1b settings has profile, avatar, email preferences, resend verification, become an artist and delete account; the Lite mode toggle is built in F2 with WebGL detection, as F2's acceptance already requires. Consequences: nothing stored for Lite mode until F2.

### ADR-059 Track order in the studio: up and down buttons
Context: artists may reorder tracks while an album is a draft, but no screen was specified, and track numbers are unique per album (`PATCH /tracks/:id` with `trackNumber`; a duplicate is 409). Decision (user, 2026-12-17): each track has "Move up" and "Move down" buttons. A move swaps two neighbours with three requests: the first track moves to a free number above all others, the second takes its number, the first takes the second's (`features/studio/moveTrack.ts`). The album reloads afterwards. Consequences: no backend change and keyboard friendly; a long move takes several clicks; if a request fails midway the reloaded album shows the real order and a toast explains.

### ADR-060 Featured artists picked from artist search
Context: US-07 allows editing a track's featured artists (`featuredArtistIds`, at most 5, other artists only). Decision (user, 2026-12-17): the track editor has a search box that queries `GET /search?type=artists`, hides the album's own artist and those already chosen, and shows chosen artists as removable chips; they are saved with the other track fields. Consequences: no new endpoint; artists are found by name.

### ADR-061 Report resolution records only; moderation on the album page
Context: admins resolve reports as `DISMISSED` or `ACTION_TAKEN` with a note (US-08); the spec does not say whether resolving also acts on the target. Decision (user, 2026-12-18): resolving records the status and note only. Each report links to its target: album and mixtape pages by id, and for a track the album it is on (looked up with `GET /tracks/:id`). Admins see moderation buttons on the album page itself: Approve and Reject for an album in review (after listening; admins may stream unpublished tracks), Take down for a published one; the review queue offers the same actions. Consequences: one take-down path with a required reason; an admin takes down first, then resolves the report as action taken.

### ADR-062 Playwright smoke tests with the bundled Chromium
Context: `FRONTEND_PLAN.md` section 9 asks for two Playwright smoke specs against the local backend with seed data. Decision (user, 2026-12-18): `@playwright/test` with its bundled Chromium (`pnpm exec playwright install chromium` once). `playwright.config.ts` starts the Vite dev server unless one is running; the backend must be running with the seed. The specs clean up what they create (the listener spec deletes its mixtape). Consequences: works on any OS; about 140 MB browser download on first install.

### ADR-063 First cassette model: a scripted blockout (resolves Q8)
Context: F2 needs `cassette.glb`; Blender is not installed on the development machine and a CC0 model would need checking for brand marks. Decision (user, 2026-12-18): `frontend/scripts/make-cassette.mjs` (`pnpm models`) builds the cassette from simple three.js shapes with the exact node names of `FRONTEND_PLAN.md` 4.1 and writes a Draco-compressed GLB with gltf-transform (1,596 triangles, 12.6 KB). The meshes are read by name in `src/three/models/cassette.ts` instead of a gltfjsx-generated component; a missing node throws, so the 3D falls back to Lite. Consequences: the model is reproducible and explainable; a Blender model can replace the file later if it keeps the node names and the label UV layout (label 8 x 5 cm, window hole as in the script).

### ADR-064 Lite mode rules
Context: `FRONTEND_PLAN.md` 8 lists three inputs (no WebGL, `prefers-reduced-motion`, a Settings toggle) without saying which wins. Decision (user, 2026-12-18): no WebGL, or a 3D failure in this visit (error boundary, lost WebGL context), always means Lite, and the toggle is shown disabled with the reason. Otherwise the Settings toggle decides, stored as `ritmo.lite` in `localStorage`; until the user touches it, reduced motion turns Lite on. A failure is not stored, so a reload tries 3D again. With reduced motion and 3D chosen anyway, tapes do not sway and reels do not spin. Consequences: `resolveLite` in `src/stores/lite.ts` is the single rule; switching applies without a reload; in Lite mode the three.js chunk is never requested.

### ADR-065 Album tape interactions in F2
Context: the screens table gives the album page "a large tape that rotates on drag" and an "Open case" J-card; F2's acceptance names only hover tilt. Decision (user, 2026-12-18): F2 builds hover tilt and drag-to-rotate (springs back on release). The optional "Open case" scene with `case.glb` moves to the nice-to-have list after F8. Consequences: the album tape is decoration only; every action stays a DOM button.

### ADR-066 three.js pinned to 0.182
Context: three 0.183 and later warn on every page that `THREE.Clock` is deprecated, and `@react-three/fiber` 9 still creates one. Decision (2026-12-18): `three` and `@types/three` `~0.182.0` (within drei 10's and fiber 9's ranges). Consequences: no console warning from the libraries; revisit when fiber 10 is stable.

### ADR-067 Tape deck: scripted model, panel over the page, Stop ejects
Context: F3 needs `deck.glb`, a place for the deck view and an "eject on stop", but the player had no stop and the plan does not say where the deck opens. Decision (user, 2026-12-18): `deck.glb` is a scripted blockout like the cassette (`scripts/make-deck.mjs`, shared helpers in `scripts/gltf.mjs`; 722 triangles, 14.8 KB), with the 4.1 node names plus `BtnXIcon`, `VuFace` and `VuMarks` meshes; `CassetteSlot` is a child of `Lid`, so the tape tilts out with the door. The deck opens from a button in the player bar as a panel over the page area (the page stays mounted, hidden and inert, so it keeps its state); Esc or the close button closes it and gives focus back; following a link closes it. The player gets `stop()`: pause, rewind to the start, keep the queue (status `idle`); the deck then opens its door and the tape rises; Play lowers it in, closes the door and starts the track again (a new play start). The deck keys work when clicked (REW = previous, Play = play/pause, FF = next, Stop and Eject = stop) and each has a DOM button (player bar, and Stop in the panel); the media session gets a stop handler. Consequences: ADR-054 is unchanged except that Stop exists; Lite mode shows a 2D deck in the same panel.

### ADR-068 VU meters from a Web Audio analyser (resolves Q12)
Context: Q12 asked whether the deck shows VU meters; routing the audio element through Web Audio is permanent and could silence playback if it goes wrong. Decision (user, 2026-12-18): the first time the deck opens in full mode, inside that click, the audio element is routed to the speakers and to left / right analysers; if the audio context does not reach `running`, nothing is routed. Needles show the RMS level; a mono track drives both from the left channel. Never in Lite mode. Consequences: works only because audio is same-origin (the stream comes through the same origin as the app); the seed's sine tones give a steady, not a dancing, needle.

### ADR-069 Tape shelf: two rows of six, labels on the rails, page 1 on the shelf
Context: F4 asks for a 3D shelf on the home page and in the library with "hover pull-out" and a "DOM twin list", but does not say how tapes stand, what the twin list looks like, or how the shelf meets the paged New releases list. Decision (user, 2026-12-18): `shelf.glb` is a scripted blockout (`scripts/make-shelf.mjs`; 96 triangles, 2.8 KB) with two boards of six slots; the tapes stand face out, leaning back slightly. Under each tape, a label link (title, artist) sits on the board's front rail: the links are the keyboard list (Tab order = slot order, visible focus ring), and hovering or focusing a label pulls its tape out, as does pointing at the tape; clicking a tape or its label opens the album. The camera looks straight at the shelf so the labels are placed with plain percentages shared with the model script (`lib/shelfLayout.ts`). On the home page the first page of New releases (12) stands on the shelf and "Show more" adds later pages as cards below it; in the library the Saved albums tab shows its page on the shelf and now pages by 12 (was 20). Lite mode, and the moment before the 3D code loads, show the card grid. Consequences: at most 12 tapes are drawn (FRONTEND_PLAN 4.2); other library tabs keep their lists and grids.

### ADR-070 Mixtape editor: edit beside the 3D tape, colour swatches, adders on collaborative mixtapes
Context: F5 asks for a tape preview whose handwritten title follows typing, a colour picker and "added by" avatars, without saying where the preview lives, what the picker looks like or when avatars show. A 3D tape cannot be drawn inside the modal edit dialog: the browser keeps native modal dialogs in the top layer above the page's single canvas, and the project allows one canvas only. Decision (user, 2026-12-19): the mixtape page shows a 3D tape (hover tilt, drag rotate; 2D in Lite) with the title handwritten on its label. The owner's Edit opens the form in place of the details, beside the tape: the label follows the title (redrawn 150 ms after typing pauses) and the colour at once; Cancel restores, Save stores. "New mixtape" stays a dialog, with a live 2D tape preview. The colour picker is a radio group of eight preset tape colours plus a Custom swatch with the browser's colour input (any #RRGGBB, as before). Entries show the adder's avatar and name only on collaborative mixtapes: with collaborators, or with an entry someone other than the owner added. A failed reorder puts the previous order back at once with a toast, then reloads the mixtape. Consequences: a changed label keeps the previous texture on screen until the new one is drawn (`useLabelTexture`), so typing never blanks a tape; drag announcements name the track and position.

### ADR-071 Studio cassette designer beside the controls; deck display charts; tape counter for storage
Context: F6 asks for a live 3D designer preview, a "retro chart theme", "alert cards" and a "storage gauge styled as a tape counter" without fixing their look or place. Decision (user, 2026-12-19): the Cassette panel of the album editor's Details form shows a 3D tape (drag to turn; label with cover, title and artist) that follows the unsaved title, colour and style; colour uses the F5 swatches plus custom, style is a radio group of four cards (Classic, Chrome, Metal, Clear); the header keeps the saved tape; Save sends the changed fields through `PATCH /albums/:id` and refreshes the lists that show the tape (new releases, library). The New album dialog keeps a 2D preview (a 3D tape cannot draw inside a modal dialog, ADR-070); Lite mode shows 2D. Charts look like a hi-fi display: dark inset panel, dotted grid, Oswald uppercase ticks, an amber glowing trace over a filled area, and top-tracks bars as VU lamps (green, amber above 70% of the top track, red above 90%); the "Show data" tables stay. Storage is a three-digit tape counter showing the percent used (digits roll on change, not with reduced motion), amber from 80% and red from 90% with the state in words, exposed as a meter. Alerts are cards with an icon, a title per alert type, the severity in words, the message and a link to the release.

### ADR-072 Quality pass: three screen sizes, shaped skeletons, every result reported, on-demand studio and admin code
Context: F7 asks for a keyboard and screen reader pass, AA contrast, reduced motion, a bundle check, lazy 3D, model preloading, error and empty states, loading skeletons and "toast for every mutation result", but sets no screen sizes and no look for loading states. Decision (user, 2026-12-19): the app works on laptops (full sidebar from 1024 px), tablets (768-1023 px: icon-only sidebar, names kept for screen readers and as tooltips) and phones (under 768 px: a Menu button opens the navigation in the accessible dialog; compact top bar without the display name; the player bar puts the transport and progress on a second row and hides the volume slider, keeping mute; the queue sits right above the bar at any height; the shelf shows the card grid because the rail labels would be too small to read or tap; tab rows scroll sideways). Lists and pages load with grey placeholders shaped like the content (`components/Skeleton.tsx`, pulse only without reduced motion), still announced as "Loading …". Every mutation's outcome is visible: a success toast where the change is not obvious on screen (saving a mixtape in place joins the existing ones), errors as a toast or, in forms, inline (never both); invite accept and decline now report errors. Studio and admin pages load on demand (React `lazy`, a page skeleton inside their layouts), which takes the charts library out of the main bundle. Further choices made while building it: a "Skip to content" link is the first Tab stop; closing a track menu returns focus to its button, so a dialog it opened returns focus there too; 3D content appears once its shaders are compiled (`three/CompileFirst.tsx`, `compileAsync` with the parallel compile extension) so the first frame no longer freezes the page; charts are not focusable (their "Show data" table is the accessible version); the hidden file input behind upload buttons is hidden from assistive tech; loading skeletons follow ADR-069, so the home and library shelf start as a card grid. Consequences: the main bundle drops from 324 kB to 201 kB gzipped; models are 30 kB together and already preload with the first 3D view, so no per-route preloading was added; on a first visit the environment map's prefilter shader still blocks about 1.4 s on an integrated GPU (once per visit; the browser's shader cache removes it on later visits).


### ADR-073 Cool dark palette instead of the warm one
Context: the F0-F7 palette was warm (brown-black `#15120e`, cream text `#f2e9d8`, vermilion accent `#e4572e`); the visual audit (`FRONTEND_ITERATIVE.md` section 11, F4) found it generic, and the user wants the scheme dark and a little cold. Decision (user, 2026-12-19): neutral dark tokens with a slight blue tint: ink `#0f1115`, shelf `#181b22`, shelf-line `#2a2f3a`, paper `#e8ecf3`, muted `#9aa3b2`, accent `#6cb4ee`; ok, warn and danger unchanged. The hand-copied token values follow (chart display, grid and tick colours, the tape counter digits, the 2D deck body), the 3D key light turns from warm white `#fff1dc` to cool white `#f2f6ff`, and the login tape is blue instead of the old accent red. Unchanged on purpose: the amber chart trace and VU lamp glow (ADR-071, a lit display), the tape labels' cream paper and the tapes' own colours (physical objects), and the colours baked into `shelf.glb` and `deck.glb` (replaced or re-lit in the R iterations). Every text pair passes WCAG AA (lowest: danger on ink 4.8:1; muted on shelf 6.8:1; ink on accent 8.5:1). Consequences: `FRONTEND_PLAN.md` section 3 mood and palette updated; the R-iteration token spec (`FRONTEND_ITERATIVE.md` 11.4) starts from these values.

### ADR-074 Frontend refinement R0-R7: three panels, before F8
Context: after F7 the user asked for a layout like the reference (`docs/REF/image.png`: library on the left, page in the middle, now playing on the right), a liquid glass look, realistic 3D lighting and vertical tape lists. The visual audit (`FRONTEND_ITERATIVE.md` section 11) scored the F7 build 26/40. Decision (user, 2026-12-19): the refinement plan `FRONTEND_ITERATIVE.md` (iterations R0-R7, commit prefix `r0:` ... `r7:`) runs before F8, so the demo shows the final look. The frame gets a collection panel (chips for mixtapes, albums, artists, liked; filter; sort; existing library endpoints only), the routed page, and a Now playing panel (3D tape, title and artist, like, About the artist from `GET /artists/:slug`, next in queue, deck button; no lyrics, the API has none). The `/library` page stays as the full, paginated view. The deck panel (ADR-067) stays. No backend change.

### ADR-075 Liquid glass from liquidglass.dev, vendored, on small controls only
Context: the user picked Liquid Glass for the Web (liquidglass.dev, MIT) as the glass. It has no npm package, no React docs and no types; its refraction bends a copy of a marked CSS backdrop (all browsers) or arbitrary DOM (Chromium only), cannot read a `<canvas>`, and WebKit tiles large filtered areas. Decision (user, 2026-12-19): the two modules are copied into `frontend/src/vendor/liquidglass/` at a pinned commit with their licence (never loaded from a CDN); pages use typed React wrappers in `components/glass/`, never `lg-*` tags; refraction only on small controls (buttons, chips and tabs through `lg-segmented`, switches, the volume slider, menus through `lg-menu`, the phone tab bar, mini player, dialogs); large panels are CSS frosted glass with the same tint and highlight; the frame is drawn in four layers (backdrop, glass surfaces, 3D canvas, content) so tapes sit sharp on the glass; the background takes a faint tint from the current page's tape colour. R0 proves the library in a spike before anything depends on it; a wrapper can fall back to the CSS version of its control.

### ADR-076 One typeface: Bricolage Grotesque, sentence case
Context: the audit's detector flags Inter as overused, and the all-caps Oswald headings flatten the hierarchy (audit F3, F19). Decision (user, 2026-12-19): Bricolage Grotesque (variable, OFL, self-hosted) for display and UI, sentence case everywhere, no eyebrows or dot-joined meta strings; Caveat stays only on tape labels, spines and mixtape titles. R1 checks the font has tabular figures; Schibsted Grotesk (OFL) is the fallback if it does not.

### ADR-077 Realistic lighting: one shared studio environment, glass only on big tapes
Context: the 3D tapes and deck look flat (audit F20), and each View builds its own environment map (the first-visit stall of ADR-072). Decision (user, 2026-12-19): AgX tone mapping; one procedural studio environment (three.js `RoomEnvironment` plus softbox `Lightformer`s, no download) prefiltered once and shared by every View; one soft-shadowed key light and contact shadows under single tapes and the deck; physical materials per surface (`FRONTEND_ITERATIVE.md` 5.4). CLEAR shells and the tape window use real transmission only on single large tapes (album hero, Now playing, studio designer), opacity in lists and on low-power GPUs. Supersedes the "opacity, not physical transmission" line of FRONTEND_PLAN 3 for those tapes.

### ADR-078 Vertical cassette rack replaces the shelf
Context: the user wants lists vertical, like the reference, with the cassettes as the rows; the home shelf shows mostly empty boxes with the seed data (audit F2). Decision (user, 2026-12-19): each row is a tape seen edge-on, stacked as a rack, its text on the spine; hover or focus slides the tape out, the playing tape stays out and glows. 3D racks for track lists on album, mixtape, artist and home, and album or mixtape lists on home, library and artist; 2D CSS spines in the collection panel, on phones, in Lite mode and before the 3D code loads; plain glass rows in search, history, admin and studio tables. Built from a new scripted `spine.glb` (`SpineCapL`, `SpineMid` stretched to the row width, `SpineCapR`, `SpineLabel`), one View per list with an orthographic camera matched to CSS pixels, instanced meshes, DOM text on top. Supersedes ADR-069: `shelf.glb`, `Shelf3D`, `ShelfView`, `TapeShelf`, `shelfLayout` and their tests are removed in R5; the "12 visible 3D tapes" budget becomes "one rack View per list, up to 40 visible tapes".

### ADR-079 How R1 applies the glass: our own elements, glass buttons, a capped tape tint
Context: R1 (liquid glass foundation) left open how the wrappers meet React, what a primary button looks like without the accent fill, how the background behaves, and which font file to ship. The R0 spike showed that `<lg-button>`, `<lg-panel>`, `<lg-menu>` and `<lg-navbar>` move their children into new wrappers, which React can no longer update. Decision (made while building R1, 2026-12-19, for the user's review):
- The library's `Surface` (the glass body alone) is put behind our own elements through `components/glass/useSurface.ts`: `GlassButton`, `GlassPanel` and `Dialog`. `<lg-switch>`, `<lg-slider>` and `<lg-segmented>` are used as elements, since their content is either built from attributes or kept in place (`GlassSwitch`, `GlassSlider`, `GlassSegmented`). `GlassMenu` and `GlassNavbar` are built when they are first needed (R2 menus, R6 phone tab bar), the same way.
- `Button`: `primary` is a liquid glass capsule, `ghost` a clear capsule with a thin edge, and a new `danger` variant (red, dark text) replaces `className="bg-danger"`. All are at least 44 px tall. Signal (accent) no longer fills buttons, badges or the active navigation item; it stays for focus, progress, links and the current track.
- The background is one fixed element (`#app-backdrop`, behind the 3D canvas) named by `data-lg-backdrop` on both layouts. Its lights do not drift: section 4.5 asked for a slow drift, but section 11.5 says nothing animates on load, and the library copies the background once, so a moving background would no longer line up with the glass. The tape tint's lightness is capped (OKLCH L 0.6) because a custom tape can be white: secondary text then keeps at least 5:1 for any colour (computed). Glass already on screen keeps the previous tint until it is drawn again.
- Bricolage Grotesque ships as the full variable file (weight, width and optical size; 131 kB) so the wordmark and later heroes can use the condensed width; Oswald and Inter are removed, also from the 3D label texture and the charts. It has tabular figures (checked), so Schibsted Grotesk is not needed.
- Charts: the trace is cyan `#62d0e6`; the VU lamps take the new status colours. The analytics range controls are `GlassSegmented` (a radio group) instead of pressed buttons.
- The top bar is frosted instead of opaque: a 3D tape scrolling under it shows through blurred until R2 clips 3D views to their panel.
- Text that showed raw values reads as sentences: "EP, Electronic", "Public mixtape, you are an editor", album cards "Artist, 2026" (the release type stays on the album page), mixtape cards "6 tracks by Demo Listener", the player's "Preview" badge.
Consequences: the main bundle grows from 201 kB to 215 kB gzipped (the library and the wrappers); Vitest mocks it (`test/setup.ts`) and tests the wrappers against stand-in elements; the settings switches and the volume slider move to the glass wrappers with their pages (R2 player bar, R3 settings).

### ADR-080 How R2 builds the three-panel frame
Context: R2 replaces the sidebar layout with the frame of `FRONTEND_ITERATIVE.md` section 3. The plan left open where the sidebar's links go, how the collection panel filters and sorts lists the API cannot filter or sort, what guests see, what happens under 1024 px before R6, and how the glass and the 3D canvas are layered. Decision (2026-12-19; the first four answered by the user, the rest made while building it, for the user's review):
- Navigation: the sidebar is gone. The top bar holds the wordmark and a Home button, the search pill, an invites bell with its count and an account menu (Library, History, Invites, Studio or Admin, Settings, Log out). The account menu is a disclosure (a button showing a list of links), not the library's `<lg-menu>`, which moves its children out of React's reach (ADR-079).
- Your tapes: one chip is always on (Mixtapes, the default, mine and shared; Albums; Artists), with Liked tracks pinned on top. "Recent" is the server's order. The library endpoints have no search or sort (ARCHITECTURE 7.7), so while a filter or A to Z is on, the rest of that list loads, 20 a page up to 200 rows, and the browser filters and sorts; past 200 a line says so and links to the Library page. Otherwise "Show more" loads the next page. Its queries sit under the library and my-mixtapes keys, so changes elsewhere refresh it. No backend change.
- Guests see a short invitation to log in in the collection panel; Now playing works as before.
- Under 64rem the collection panel is not shown; the Menu dialog holds the navigation and Your tapes. Between 64 and 80rem Now playing opens over the page (closed until opened, Esc closes it); from 80rem it is a third panel (open until closed). The rail, tab bar and mini player stay in R6.
- Layers (section 4.5): instead of a separate grid of glass surfaces, each panel holds its own glass layer (`PanelGlass`) at z-index -2, between the background (-3) and the canvas (-1). The panels themselves start no stacking context, so the glass always matches the panel's box and the tapes draw sharp on it. The panel over the page (Now playing under 80rem) is above the canvas, so its tape is drawn in 2D.
- Clipping: `three/ClipToPanel.tsx` cuts each View's scissor box to the closest `[data-view-clip]` panel just before the View renders, so a tape scrolled out of the page never draws over the top bar or a side panel.
- The top bar has no glass of its own: nothing scrolls under it any more, so it sits on the background like the reference. The player bar uses the raised glass level.
- The panels float with an 8 px margin and gap and 24 px corners. The phone deck test now checks that the deck covers exactly the page's box instead of the window's full width.
- The volume control is now `GlassSlider`. Queue and Now playing visibility live in the `ui` store for the visit, not saved. The deck gives focus back to whichever button opened it (player bar or Now playing).
Consequences: the main bundle grows from 215 kB to 219 kB gzipped. Rows and queue items read as "Title, details" to screen readers (a hidden comma). Two Log in links show for guests (top bar and Your tapes).

### ADR-081 One liquid glass for every labelled control
Context: a review after R2 found the glass inconsistent. Only `Button`'s primary variant was liquid glass; secondary and danger buttons, links styled as buttons, file pickers, the player's Play, chips, tabs and the settings checkboxes each had their own look, and four different styles served single-choice groups. The glass buttons also looked like holes in the panels: the library refracts a copy of the page background, which is darker than the frosted panel, and the dark tint (`--lg-tint` at 45% shelf) made them darker still, so the primary action read weaker than the outlined secondary ones. Decision (2026-12-19, the user chose the scope, the primary look and the choice groups):
- Every control with a text label is the same liquid glass (`GlassButton`, and `GlassLink` for links), told apart by tint: clear for secondary, Signal for primary, the alarm red for danger (`glass-control[data-tone]` in `components/glass/glass.css`). `Button`'s variants map onto these tones; `GHOST_BUTTON` is gone. The player's Play/Pause is a primary glass circle.
- The root glass tint is light (`rgb(232 236 243 / 0.1)`), so clear glass sits above the panel rather than sinking into it. This also lifts the segmented controls, switches and slider, which share it. The library's radii are capsules (20 / 16 px), like the buttons.
- Single-choice groups that change state use `GlassSegmented` (Your tapes, report status, review queue status). Groups that are links (Library lists, search result types, studio pages, studio status filter) use `GlassTabs`: the same track and lens look, still links with `aria-current="page"`.
- Settings that apply at once (email preferences, Lite mode) are `GlassSwitch`. Checkboxes inside forms that are submitted (Explicit, Allow duplicates, the genre filter) stay native checkboxes.
- Icon-only buttons (player icons, like, row menus, close, pagination arrows, studio track tools) stay plain icons with one shared hover tint (`bg-paper/8`): about 50 glass bodies per screen inside track rows would cost frames and crowd the lists. List rows and menu items stay rows (`glass-row`), and a link inside a sentence ("Try again") stays a link.
Consequences: text contrast on every tint stays above 6:1 (computed over the darkest background); Lighthouse accessibility still 100 on Home, Album and Studio. The test stand-in for the library's Surface now carries its `lg-surface` class, so tests can find the glass body.
