# Ritmo

A cassette-tape–inspired music streaming platform built with **NestJS 11**, **Prisma 6**, and **PostgreSQL 16**, paired with a **React 19 + shadcn/ui** web client.

> This is branch `ui/shadcn`: the web client is built with shadcn/ui (Radix + Tailwind CSS 4) and has no 3D. Branch `main` keeps the React Three Fiber client with the 3D tape deck.

Ritmo brings tactile cassette culture into digital music streaming:

- **Albums as Tapes** — Releases carry a cassette colour (`#RRGGBB`) that tints their artwork and page, plus square cover art. (The API also stores a shell style, which only the 3D client on `main` shows.)
- **Playlists as Mixtapes** — Collaborative playlists styled as handwritten-label mixtapes with custom colours, track ordering, and contributor attribution.
- **Persistent Player** — A player bar that keeps playing across pages, with a waveform scrubber, a Now playing panel and synced lyrics.
- **Library as a Tape Shelf** — Personal collection for liked tracks, saved albums, followed artists, listening history, and shared mixtapes.

---

## Features

### Streaming & Playback
- **HTTP Range Streaming:** Full `206 Partial Content` seeking over audio files via signed, track-bound stream tokens (`GET /api/tracks/:id/stream`) — audio files are never exposed statically.
- **Guest Previews:** Unauthenticated listeners can preview the first ~30 seconds of any published track.
- **Persistent Queue:** Supports play, pause, seek, next/previous, shuffle, repeat (`off`, `all`, `one`), volume control, and queue management (*Play next*, *Add to queue*).
- **Waveform Scrubber:** 100 peaks per track, computed in the browser at upload and stored with the track, drawn as the seek bar; guests see where the 30-second preview ends.
- **Synced Lyrics:** Plain or LRC lyrics per track; the LRC is parsed into timed lines on the server and the Lyrics view highlights the current line.
- **Deduplicated Play Counting:** Records valid plays (`>= 30s` listened, or full track duration for tracks under 30s) with 30-second per-listener deduplication and daily `Asia/Jakarta` rollups.

### Search & Discovery
- **Unified Multi-Entity Search:** Case-insensitive search across tracks, albums, artists, and public playlists (`type=all` top results or paginated per entity).
- **Faceted Filtering & Sorting:** Filter tracks by multiple genres, release year range, duration range, explicit flag, and album type (`SINGLE`, `EP`, `ALBUM`), and sort by `popularity`, `newest`, `title`, or `duration`.
- **Curated Feeds:** Paginated *New Releases* and 7-day *Trending* charts.

### Collaborative Mixtapes & Library
- **Mixtape Management:** Create `PUBLIC`, `UNLISTED`, or `PRIVATE` playlists (up to 500 tracks) with custom cassette colours, optional cover uploads, drag-and-drop track reordering, total duration calculation, and optional duplicate control.
- **Per-Playlist Collaboration:** Invite collaborators by username (up to 20 per mixtape) with `OWNER`, `EDITOR`, and `VIEWER` roles, email + in-app invitations, role updates, self-removal, and per-track contributor attribution.
- **Ritmo Blend:** A private, system-curated mix for 2-10 members, with a taste-match score (cosine similarity of 60-day listening, likes, saves and follows), a taste story, invite links, a daily refresh and export to a mixtape.
- **Personal Library & History:** Idempotent track likes, album saves, and artist follows; filterable play history (by date range and genre); and personal 30-day *My Top 5* tracks and artists.

### Artist Studio & Release Management
- **Catalogue & Uploads:** Manage `SINGLE`, `EP`, and `ALBUM` releases; upload album covers (JPEG/PNG/WebP, min `500×500`, normalized to `640×640` WebP) and single or batch tracks (`MP3`, `FLAC`, `WAV`, `OGG` up to 20 MB, 5s–20m duration).
- **Immutable Catalogue Codes:** Every uploaded track automatically receives a sequential yearly catalogue code (`RTM-YYYY-NNNNNN`).
- **Storage Quota:** 500 MB per-artist storage quota tracked across audio and covers, with atomic enforcement and automated 90% threshold alerts.
- **Release Lifecycle:** Role-restricted state machine (`DRAFT → PENDING_REVIEW → PUBLISHED / REJECTED / TAKEN_DOWN`) with rights confirmation, full audit timeline (`ReleaseStatusLog`), and scheduled midnight (`00:00 Asia/Jakarta`) publishing for future release dates.

### Artist Analytics
- **Period-over-Period KPIs:** Compare `day`, `week` (7 days), or `month` (30 days) plays, unique listeners, new followers, and new likes with percentage deltas against the previous period.
- **Time Series & Breakdowns:** Daily play and follower series (up to 366 days), top 10 tracks for any range, and album counts by release status.
- **Automated Alerts:** Flags storage usage at or above 90%, significant play drops on active tracks, and recent release rejections.

### Moderation & Notifications
- **Admin Moderation:** Oldest-first pending release review queue (filterable by genre and submission date), approve/reject/takedown actions with mandatory reasons, content reporting (`COPYRIGHT`, `OFFENSIVE`, `SPAM`, `OTHER`), report resolution, platform metrics, and immediate user suspension.
- **Event-Driven Emails & Cron Jobs:** 9 HTML email templates (verification, password reset, release submission/decisions, follower new-release alerts, mixtape invites, 90% storage warning, Monday weekly artist report, and daily admin digest) with user opt-out preferences for non-essential digests.

### Security
- **Authentication:** `argon2id` password hashing (`@node-rs/argon2`), 15-minute JWT access tokens, and 7-day rotating `httpOnly` (`SameSite=Strict`) refresh cookies with automatic token-family revocation on reuse.
- **Access Control & Lockout:** DB-backed global `JwtAuthGuard` and `RolesGuard` (`LISTENER`, `ARTIST`, `ADMIN`) ensuring role changes and suspensions take effect immediately, plus per-account brute-force lockout (5 failed attempts in 15 minutes).
- **Upload & Input Hardening:** Magic-byte signature verification, `sharp` image re-encoding, UUID filenames on disk, strict `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`), `sanitize-html` stripping on free-text inputs, `helmet` security headers, strict CORS origins, and global rate limiting.

---

## Architecture

```text
Web Client (HTML Dev Console / React 19 + shadcn/ui SPA :5173)
  │
  │  JSON + Bearer JWT
  │  httpOnly refresh cookie (ritmo_rt on /api/auth)
  ▼
NestJS 11 REST API (:3000, global prefix /api)
  ThrottlerGuard -> JwtAuthGuard -> RolesGuard -> ValidationPipe
  ├── Feature Services & Mappers ──> Prisma 6 ──> PostgreSQL 16 (127.0.0.1:5433)
  ├── EventEmitter2              ──> Mailer   ──> Mailpit (:1025 SMTP / :8025 UI)
  ├── StorageService             ──> ./uploads/{audio,images}
  └── Cron Jobs (Asia/Jakarta): release publisher, digests, token cleanup
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **API & Runtime** | Node.js 22 LTS, pnpm 10, NestJS 11 (Express 5), TypeScript 5.7 |
| **Database & ORM** | PostgreSQL 16, Prisma 6 |
| **Auth & Hardening** | `@nestjs/jwt`, `@node-rs/argon2`, `cookie-parser`, `helmet`, `@nestjs/throttler`, `sanitize-html` |
| **Media & Mail** | Multer (memory storage), `sharp`, `music-metadata@7.14.0`, `nodemailer` |
| **Scheduling & Docs** | `@nestjs/schedule`, `@nestjs/event-emitter`, `@nestjs/swagger` |
| **Testing** | Jest 29, Supertest, `@nestjs/testing` (isolated `ritmo_test` database) |
| **Infrastructure** | Docker Compose (`postgres:16-alpine`, `axllent/mailpit`) |
| **Web Client** | React 19, Vite, Tailwind CSS 4, shadcn/ui (Radix), Motion, TanStack Query 5, Zustand 5, Recharts, React Router 7, React Hook Form + Zod, Vitest, Playwright |

---

## Getting Started

### Prerequisites

- **Node.js** 22 LTS
- **pnpm** 10
- **Docker** & **Docker Compose**

### Local Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/Ctrl-Zack/Framework-Programming-Final-Project.git
   cd Framework-Programming-Final-Project
   ```

2. **Start PostgreSQL and Mailpit**

   Run from the repository root (configured in [`docker-compose.yml`](docker-compose.yml)):

   ```bash
   docker compose up -d
   ```

   PostgreSQL 16 listens on `127.0.0.1:5433` and initializes both `ritmo` and `ritmo_test` via [`docker/postgres-init.sql`](docker/postgres-init.sql). Mailpit listens on port `1025` (SMTP) and `8025` (Web UI).

3. **Configure environment variables**

   ```bash
   cd backend
   cp .env.example .env
   ```

   In PowerShell:

   ```powershell
   cd backend
   Copy-Item .env.example .env
   ```

   > **Note:** `DATABASE_URL` in [`.env.example`](backend/.env.example) uses `127.0.0.1:5433` instead of `localhost:5433` to avoid IPv6 (`::1`) resolution issues with Docker Desktop on Windows.

4. **Install dependencies and run migrations**

   ```bash
   pnpm install
   pnpm db:migrate
   ```

5. **Load the seed data** (synthetic accounts, albums with generated sine-tone audio, mixtapes, plays)

   ```bash
   pnpm db:reset
   ```

6. **Start the development server**

   ```bash
   pnpm start:dev
   ```

7. **Start the web app** (in a second terminal, from the repository root)

   ```bash
   cd frontend
   pnpm install
   pnpm dev
   ```

   The app runs at `http://localhost:5173` and forwards `/api` and `/uploads` to the API on `:3000`, so start the API first.

### Seed Accounts

Created by `pnpm db:reset` (all data is synthetic):

| Account | Email | Password | Role |
| --- | --- | --- | --- |
| Ritmo Admin | `admin@ritmo.local` | `Admin#12345` | Admin |
| Pita Kaset | `artist@ritmo.local` | `Artist#12345` | Artist |
| Reel Neighbours | `artist2@ritmo.local` | `Artist#12345` | Artist |
| Demo Listener | `listener@ritmo.local` | `Listener#12345` | Listener |

The walkthrough used for the demo video is in [`docs/DEMO_SCRIPT.md`](docs/DEMO_SCRIPT.md).

### Local Service URLs

| Service | URL / Address |
| --- | --- |
| Web app | `http://localhost:5173` |
| API Health Check | `http://localhost:3000/api/health` |
| Swagger / OpenAPI Docs | `http://localhost:3000/api/docs` |
| Mailpit Web UI | `http://localhost:8025` |
| PostgreSQL (`ritmo`, `ritmo_test`) | `127.0.0.1:5433` |

---

## Scripts (`backend/`)

| Script | Description |
| --- | --- |
| `pnpm start:dev` | Start the NestJS API in watch mode (`:3000`) |
| `pnpm build` | Compile TypeScript into `dist/` |
| `pnpm start:prod` | Run the compiled production build (`node dist/main`) |
| `pnpm lint` | Run ESLint with auto-fix across `src/` and `test/` |
| `pnpm format` | Format `src/` and `test/` with Prettier |
| `pnpm db:migrate` | Apply Prisma migrations in development (`prisma migrate dev`) |
| `pnpm db:seed` | Run the Prisma database seed script (`prisma/seed.ts`) |
| `pnpm db:reset` | Reset and re-seed the development database |
| `pnpm test:e2e` | Reset `ritmo_test` (via `.env.test`) and run Jest E2E specs sequentially |
| `pnpm test:cov` | Reset `ritmo_test` and run the E2E suite with coverage reporting |
| `pnpm demo:files` | Write the synthetic upload files for the demo to `backend/demo-files/` |

## Scripts (`frontend/`)

| Script | Description |
| --- | --- |
| `pnpm dev` | Start the web app with hot reload (`:5173`) |
| `pnpm build` | Type check and build into `dist/` |
| `pnpm lint` | Run ESLint and the Prettier check |
| `pnpm test` | Run the Vitest unit and component tests |
| `pnpm exec playwright test` | Run the smoke tests (API running with the seed; first run `pnpm exec playwright install chromium`) |

---

## Environment Variables

Defined in [`backend/.env.example`](backend/.env.example):

| Variable | Default (Dev) | Purpose |
| --- | --- | --- |
| `NODE_ENV` | `development` | Runtime environment (`development`, `test`, `production`) |
| `PORT` | `3000` | HTTP port for the NestJS server |
| `APP_URL` | `http://localhost:3000` | Base URL used in generated email links |
| `CORS_ORIGINS` | `http://localhost:3000,http://localhost:5173` | Comma-separated allowed CORS origins |
| `DATABASE_URL` | `postgresql://ritmo:ritmo@127.0.0.1:5433/ritmo?schema=public` | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | *(dev placeholder, min 32 chars)* | Signing secret for short-lived access JWTs |
| `JWT_STREAM_SECRET` | *(dev placeholder, min 32 chars)* | Dedicated signing secret for stream URL tokens |
| `JWT_ACCESS_TTL_SEC` | `900` | Access token lifetime in seconds (15 minutes) |
| `STREAM_TOKEN_TTL_SEC` | `7200` | Stream token lifetime in seconds (2 hours) |
| `REFRESH_TTL_DAYS` | `7` | Refresh cookie/token lifetime in days |
| `COOKIE_SECURE` | `false` | `Secure` flag for refresh cookies (`false` for local HTTP) |
| `UPLOAD_DIR` | `./uploads` | Local directory for stored images and audio |
| `SMTP_HOST` | `localhost` | SMTP server host (Mailpit in dev) |
| `SMTP_PORT` | `1025` | SMTP server port |
| `MAIL_FROM` | `Ritmo <no-reply@ritmo.local>` | Sender header for outgoing emails |
| `THROTTLE_LIMIT` | `100` | Global rate-limit threshold |
| `SEED_ADMIN_PASSWORD` | `Admin#12345` | Password used when seeding the admin account |

---

## Reference Documentation

- [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) — Roles, permissions, cassette concept, and user stories
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — System design, data model summary, and REST API contract
- [`docs/SECURITY_COMPLIANCE.md`](docs/SECURITY_COMPLIANCE.md) — Threat model, security controls, and data handling
