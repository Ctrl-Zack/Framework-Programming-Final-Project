# Ritmo: Implementation Plan (overview)

The project runs in two phases. Detailed steps live in `BACKEND_PLAN.md` and `FRONTEND_PLAN.md`; this file is the map and the timeline.

## 1. Phases

| Phase | Duration | Output | Detailed plan |
| --- | --- | --- | --- |
| 1. Backend | 2 working days (about 18-20 focused hours) | Complete API, emails, cron jobs, E2E tests with coverage of at least 70%, seed data, HTML developer console | `BACKEND_PLAN.md` B0-B12 |
| 2. Frontend | About 8-12 part-time days in iterations | React + 3D cassette app against the frozen API | `FRONTEND_PLAN.md` F0-F8 |
| 3. Delivery | 1 day | README, demo video with webcam, `youtube.link` | Section 4 below |

The API contract in `ARCHITECTURE.md` sections 7-8 is fixed at the end of phase 1. Changing it later needs an ADR in `DECISIONS.md` and a backend step with tests.

## 2. Phase 1 timeline (backend)

| Day | Step | Content | Gate |
| --- | --- | --- | --- |
| 1 | B0 | Scaffold, Docker, env, Prisma schema, shared code, health | `pnpm test:e2e` green |
| 1 | B1 | Guards, decorators, file services | build + lint |
| 1 | B2 | Auth (US-01) | `auth.e2e-spec.ts` |
| 1 | B3 | Catalogue and uploads (US-02, US-11, profile) | `catalog`, `uploads` specs |
| 1 | B4 | Release workflow and review (US-07, US-08) | `releases` spec |
| 1 | B5 | Streaming and play counting (US-04) | `stream` spec |
| 2 | B6 | Search and browse (US-03) | `search` spec |
| 2 | B7 | Playlists and collaboration (US-05, US-06) | `playlists` spec |
| 2 | B8 | Library, account deletion, reports, user admin (US-08, US-09, US-12) | `library`, `admin` specs |
| 2 | B9 | Analytics (US-10) | `analytics` spec |
| 2 | B10 | Email and jobs | `mail-jobs` spec + Mailpit check |
| 2 | B11 | HTML developer console | manual walkthrough |
| 2 | B12 | Seed, end-to-end flows, coverage, hardening | `pnpm test:cov` passes |

Rules: steps strictly in order; each gate green before the next; commit per step; cut line in `BACKEND_PLAN.md` section 7 if behind.

## 3. Phase 2 timeline (frontend)

| Iteration | Content | Suggested length |
| --- | --- | --- |
| F0 | Setup, API client, auth pages | 0.5-1 day |
| F1 | Every screen in 2D (complete app) | 2-3 days |
| F2 | 3D foundation, cassette model and labels | 1-2 days |
| F3 | 3D deck player | 1-2 days |
| F4 | Home and library shelves | 1 day |
| F5 | Mixtape editor polish | 1 day |
| F6 | Cassette designer and dashboard polish | 1 day |
| F7 | Accessibility, performance, quality | 1 day |
| F8 | Demo readiness | 0.5 day |

F1 is the safety net: after it, every user story is demonstrable even if the 3D work stops.

## 4. Delivery checklist

- [ ] Backend: `pnpm test:cov` passes (lines at least 70%, target 80%); README with setup, seed accounts, URLs.
- [ ] Frontend: Playwright smoke passes; README with setup.
- [ ] `SECURITY_COMPLIANCE.md` section 7 checklist walked.
- [ ] Demo video: every user story live, code explanations (guards, refresh rotation, upload validation, range streaming, state machine, analytics rollup, a cron job, 3D player), webcam visible throughout.
- [ ] Video uploaded to YouTube as unlisted; `youtube.link` in the repo root.
- [ ] `OPEN_QUESTIONS.md` has no item still marked as blocking.

## 5. Definition of done for any change

- Behaviour matches `PRODUCT_SPEC.md` and the contract in `ARCHITECTURE.md`.
- Backend: DTO validation, E2E test for success and at least one error case, Swagger visible.
- Frontend: works in full and Lite mode, keyboard reachable, loading and error states.
- Lint and type check clean; documents updated when behaviour changed.
