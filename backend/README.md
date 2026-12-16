# Ritmo backend

REST API for Ritmo, a music streaming platform with a cassette-tape concept: NestJS 11, Prisma 6, PostgreSQL 16. The API contract is in `../docs/ARCHITECTURE.md` (sections 7-8).

## Prerequisites

- Node.js 22 and pnpm 10
- Docker (PostgreSQL and Mailpit run in containers)

## Setup

```bash
# repo root: PostgreSQL on :5433 (databases ritmo and ritmo_test), Mailpit SMTP :1025, UI :8025
docker compose up -d

# backend/
cp .env.example .env    # development values; change secrets for any shared environment
pnpm install
pnpm db:reset           # creates the schema in the dev database and runs the seed
pnpm start:dev          # http://localhost:3000
```

`pnpm db:migrate` applies new migrations after a schema change; `pnpm db:seed` runs the seed alone (it does nothing if the seed admin already exists).

## URLs

| What | URL |
| --- | --- |
| API | http://localhost:3000/api |
| Developer console (HTML) | http://localhost:3000/ |
| Swagger UI | http://localhost:3000/api/docs |
| Health check | http://localhost:3000/api/health |
| Mailpit (all emails sent in development) | http://localhost:8025 |

## Seed accounts

All seed data is synthetic: made-up names, generated covers and sine-tone audio.

| Email | Password | Role |
| --- | --- | --- |
| `admin@ritmo.local` | value of `SEED_ADMIN_PASSWORD` (`Admin#12345` in `.env.example`) | Admin |
| `artist@ritmo.local` | `Artist#12345` | Artist "Pita Kaset": 2 published albums, a draft, one pending review, one rejected |
| `artist2@ritmo.local` | `Artist#12345` | Artist "Reel Neighbours": 2 published albums, editor of the listener's mixtape |
| `listener@ritmo.local` | `Listener#12345` | Listener: public mixtape "Late Night Mixtape", likes, saves, follows |

The seed also creates about 600 plays spread over the last 30 days (fixed random seed, so every reset gives the same data), with daily statistics computed from them.

Keep `SEED_ADMIN_PASSWORD` in double quotes in `.env`: an unquoted `#` starts a comment. The seed refuses a missing or weak password.

## Tests

The tests are end-to-end tests against the separate `ritmo_test` database (settings in `.env.test`). They never touch the dev database.

```bash
pnpm test:e2e              # all specs; resets ritmo_test first
pnpm test:e2e test/auth    # one spec by file name pattern
pnpm test:cov              # with coverage; report in coverage-e2e/ (threshold 70% of lines)
pnpm lint
pnpm build
```

## Layout

- `src/<feature>/`: one module per feature (controller, service, mapper, DTOs).
- `src/jobs/`: scheduled jobs (release publisher, weekly report, admin digest, cleanup).
- `prisma/`: schema, migrations, seed.
- `public/`: the developer console and the pages the email links open.
- `test/`: E2E specs, helpers and generated fixtures.
- `uploads/`: stored files (git-ignored). Only `uploads/images` is served statically; audio is streamed through signed URLs.
