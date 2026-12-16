# Ritmo: Progress

Status of every step in `BACKEND_PLAN.md` and `FRONTEND_PLAN.md`. Update this file whenever a step's status changes. Statuses: `Not started`, `In progress`, `Done` (gate green and verified), `Blocked`.

The repo is `finale/`: code in `backend/` (later `frontend/`), docs in `docs/` (ADR-039).

## Current step

**B2. Auth and account basics (US-01)** — not started.

## Phase 1: backend

| Step | Content | Status | Date | Gate result |
| --- | --- | --- | --- | --- |
| B0 | Scaffold, Docker, env, Prisma schema, shared code, health | Done | 2026-12-16 | build ok, lint 0 errors, `test:e2e` 5/5, dev server checked |
| B1 | Guards, decorators, file services | Done | 2026-12-16 | build ok, lint 0 errors, E2E 24/24, dev server checked |
| B2 | Auth (US-01) | Not started | | |
| B3 | Catalogue and uploads (US-02, US-11, profile) | Not started | | |
| B4 | Release workflow and review (US-07, US-08) | Not started | | |
| B5 | Streaming and play counting (US-04) | Not started | | |
| B6 | Search and browse (US-03) | Not started | | |
| B7 | Playlists and collaboration (US-05, US-06) | Not started | | |
| B8 | Library, account deletion, reports, user admin (US-08, US-09, US-12) | Not started | | |
| B9 | Analytics (US-10) | Not started | | |
| B10 | Email and jobs | Not started | | |
| B11 | HTML developer console | Not started | | |
| B12 | Seed, end-to-end flows, coverage, hardening | Not started | | |

## Phase 2: frontend

| Step | Content | Status | Date | Gate result |
| --- | --- | --- | --- | --- |
| F0 | Setup and foundations | Not started | | |
| F1 | All screens in 2D | Not started | | |
| F2 | 3D foundation | Not started | | |
| F3 | The deck player | Not started | | |
| F4 | Home and library shelves | Not started | | |
| F5 | Mixtape editor polish | Not started | | |
| F6 | Studio cassette designer and dashboard polish | Not started | | |
| F7 | Accessibility, performance, quality pass | Not started | | |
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
- `test/utils/app.ts` has no `MailService` override yet (added in B10) and no `createUser` (added in B2).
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

Notes for later steps:
- `prisma migrate reset` (run by `pretest:e2e` / `pretest:cov`) is blocked by Prisma for AI agents and needs the user's explicit consent text each time it runs.
- `pnpm` reports `@parcel/watcher` build script ignored; harmless (optional watcher backend).
