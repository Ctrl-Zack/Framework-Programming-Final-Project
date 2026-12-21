# CLAUDE.md

Guidance for Claude Code in this repository.

## Project

Ritmo is a music streaming platform with a cassette-tape concept: a NestJS 11 + Prisma 6 + PostgreSQL REST API (`backend/`) and a React 19 app (`frontend/`) built with shadcn/ui and no 3D (ADR-089). Since ADR-095 this is `main`; the earlier React Three Fiber version with the 3D deck is kept on branch `main-3d` and is no longer developed. It is an individual final project for the Framework Programming course (ITS Informatics). The author must explain almost every line on video: write clear, conventional code, small functions, and short comments for non-obvious choices.

## Rules

- **Never `git commit` or `git push` yourself.** When work is done, say it is ready to commit and push. The user commits and pushes.
- **Few commits, one per milestone, with the full commands.** When a step is ready, give the complete `git add …` / `git commit -m "…"` commands followed by `git push`. Commit once per major feature or milestone (usually one commit per finished step, with its docs), not per small concern; each commit must build and lint. Commit messages are brief and lowercase, prefixed with the step, for example `b3: add album cover upload` or `f1: add login screen`.
- **Never include Claude in a commit or PR.** Suggested commit messages and PR descriptions have no `Co-Authored-By: Claude …` line, no "Generated with Claude Code" line, and no other mention of Claude or AI as author.
- **Verify before you claim.** Never say a feature works until you have tested it: E2E tests for every backend feature (Vitest/Playwright for frontend), plus running it for real when it has a user-visible flow (an endpoint via the developer console, Swagger or `curl`, an email in Mailpit, a cron job via `run()`, a screen in the browser). Check the result against the step's gate and acceptance items in `BACKEND_PLAN.md` / `FRONTEND_PLAN.md` and the definition of done in `IMPLEMENTATION_PLAN.md` section 5, not just "tests pass". If something could not be tested (Docker not running, no browser, needs a second account or device), say exactly what was not verified.
- **Do not assume unspecified requirements.** Ask clarifying questions unless everything is already clear, and give your recommended answer with each question. If `PRODUCT_SPEC.md`, `ARCHITECTURE.md`, the plans or `DECISIONS.md` do not define a behaviour, ask before building it; do not fill gaps silently. Items in `OPEN_QUESTIONS.md` that affect the current step need an answer (or explicit approval of the listed default) before you implement them.

## Project rules

- Start each session by reading `PROGRESS.md` and the current step in `BACKEND_PLAN.md` or `FRONTEND_PLAN.md`. Update `PROGRESS.md` whenever a step's status changes (status, date, gate result, what was and was not verified, deviations from the plan). When a decision is made, add an ADR to `DECISIONS.md` and remove the resolved row from `OPEN_QUESTIONS.md`.
- Do not build anything listed as a non-goal (`PRODUCT_SPEC.md` section 2), a known limitation (`OPEN_QUESTIONS.md` section C), or beyond a cut line (`BACKEND_PLAN.md` section 7) unless the user asks.
- Seed data, fixtures and demo content are synthetic: no real personal data, generated sine-tone audio or licence-safe music only, no commercial recordings, no real brand names (`SECURITY_COMPLIANCE.md` sections 4-5). `.env` stays git-ignored; only development values in `.env.example` and `.env.test`.
- The API contract (`ARCHITECTURE.md` sections 7-8) is frozen after phase 1. Changing it needs an ADR and a backend step with tests.
- Before submission, walk the checklist in `SECURITY_COMPLIANCE.md` section 7 and the delivery checklist in `IMPLEMENTATION_PLAN.md` section 4.
- Docs and code comments are in English.

## Repository layout

```
finale/                  git repo root (remote: origin)
  CLAUDE.md
  docker-compose.yml     PostgreSQL :5433, Mailpit :1025 / UI :8025
  docker/                postgres-init.sql (creates ritmo_test)
  backend/               NestJS API
  frontend/              React app (phase 2)
  docs/                  every planning document below
```

## Documents (read before working)

All documents are in `docs/`; references to them elsewhere in this file and in the docs omit the folder.

| File | Use |
| --- | --- |
| `PRODUCT_SPEC.md` | What to build: roles, permissions, 12 user stories, edit rules, limits |
| `ARCHITECTURE.md` | The contract: endpoints, status codes, response shapes, flows |
| `DATABASE_SCHEMA.md` | The database: tables, columns, enums, relations, delete behaviour, migrations (source of truth: `schema.prisma`) |
| `BACKEND_PLAN.md` | Backend steps B0-B12, verbatim schema and code, gates, pitfalls |
| `FRONTEND_PLAN.md` | Frontend iterations F0-F8, 3D asset contract, player engine |
| `IMPLEMENTATION_PLAN.md` | Phase overview and timeline |
| `USER_FLOWS.md` | Step-by-step flows per role (guest, listener, artist, admin, mixtape collaborator), Mermaid diagrams |
| `DECISIONS.md` | Why things are the way they are; add an ADR for new significant choices |
| `SECURITY_COMPLIANCE.md` | Security rules and the pre-submission checklist |
| `OPEN_QUESTIONS.md` | Unresolved items and their defaults |
| `UI_AUDIT_PLAN.md` | Frontend UI audit and component-first refactor (step RC, C0-C9) |
| `SHADCN_PLAN.md` | The shadcn/ui frontend rewrite, no 3D or glass (S0-S5, ADR-089); now `main` (ADR-095) |
| `PROGRESS.md` | Status of every step; read first, update when a step's status changes |

If code and documents disagree, stop and ask which is right, then update the document in the same change.

## How to work

- Backend: implement exactly one step of `BACKEND_PLAN.md` per request, in order. Write that step's tests, run its gate, fix until green, then stop and report. Do not start the next step unprompted.
- Frontend: implement one iteration (or a named part of one) of `FRONTEND_PLAN.md`, then stop for review.
- Use the verbatim code blocks in `BACKEND_PLAN.md` section 2 and the schema in section 3 as written.
- If a gate fails twice for the same reason, read `BACKEND_PLAN.md` section 6 (known pitfalls) before changing anything else.
- Prefer the simplest solution consistent with the contract. Anything unspecified: ask first (see Rules), then record the answer in `DECISIONS.md`.
- Report at the end of each step: what changed, gate output summary, anything deferred.

## Commands

```bash
# repo root
docker compose up -d                 # PostgreSQL :5433, Mailpit :1025 / UI :8025

# backend/
pnpm install
pnpm db:migrate                      # prisma migrate dev
pnpm db:reset                        # reset + seed dev DB
pnpm start:dev                       # API :3000, console /, Swagger /api/docs
pnpm lint
pnpm build
pnpm test:e2e                        # all E2E specs on ritmo_test (resets it first)
pnpm test:e2e test/auth              # one spec by pattern
pnpm test:cov                        # coverage, threshold 70% lines

# frontend/ (phase 2)
pnpm dev                             # :5173, proxies /api and /uploads to :3000
pnpm build
pnpm test                            # Vitest
pnpm exec playwright test            # smoke tests (backend running with seed)
```

## Backend conventions

- TypeScript strict. No `any` without a comment. Relative imports only (no path aliases in the backend).
- One module per feature in `src/<feature>/`: `*.controller.ts`, `*.service.ts`, `*.mapper.ts`, `dto/`.
- Controllers are thin: DTOs, decorators, `@HttpCode`, call the service, return a mapper result.
- Services hold business rules: ownership, visibility, state transitions, quotas.
- Routes are authenticated by default. Public routes use `@Public()`; role routes `@Roles(...)`; `@CurrentUser()` gives `AuthUser | undefined`.
- Every body and query has a DTO. Booleans and numbers from query strings or multipart use explicit `@Transform`/`@Type`; never enable implicit conversion.
- Free text passes through `cleanText` in DTO transforms.
- Every response is built by a mapper matching `ARCHITECTURE.md` section 8. Never return raw Prisma user, token or file rows.
- Non-creating POST endpoints declare `@HttpCode(200)`, `202` or `204` as listed in `ARCHITECTURE.md`.
- Throw Nest exceptions; let `AllExceptionsFilter` shape errors. 404 for resources the caller may not see; 403 for visible but forbidden.
- Multi-write operations use `prisma.$transaction`. Uploads follow the upload pattern in B3 (delete the written file on error).
- Emit events with `await this.events.emitAsync(...)`; never call `MailService` from controllers or business services.
- Dates: use helpers in `src/common/utils/dates.ts`; days are Asia/Jakarta.
- Emails and usernames are stored lowercase.

## Backend hard rules

- Prisma stays on major version 6. No `prisma.config.ts`.
- No ESM-only dependencies. Do not add `file-type`, `uuid`, `nanoid`, `passport`, `bcrypt`, `argon2`, handlebars or mailer modules. `music-metadata` stays at 7.14.0.
- No `BigInt` columns. No unique constraint on playlist positions.
- Never log or return passwords, hashes, tokens, cookies, stream URLs with tokens, or file system paths.
- Never serve audio statically. Never use original filenames on disk.
- Never weaken, skip or delete a test to get green, and never lower the coverage threshold. Fix the cause.
- Never run tests against the dev database (`resetDb` guards this; do not remove the guard).
- No inline scripts or inline event handlers in `backend/public` (CSP).

## Testing rules

- E2E only, in `backend/test/*.e2e-spec.ts`, using `test/utils/app.ts` helpers.
- Lifecycle: `beforeAll` create app; `beforeEach` `resetDb` + create users; `afterAll` `closeTestApp`.
- Each endpoint: success case and at least one error case (validation, 401, 403 or 404, 409/422 where relevant).
- Assert status, response shape, and side effects (database rows, files on disk, mail mock calls) where they matter.
- Fixtures come from `test/fixtures/make-fixtures.ts`; no binary fixture files.
- Mail is asserted through the `ctx.mail.send` mock. Jobs are tested by calling `run()`.

## Frontend conventions (phase 2)

- shadcn/ui (ADR-089, `main` since ADR-095): primitives come from shadcn/ui in `components/ui/` (add them with `pnpm dlx shadcn@latest add <name>`, then `pnpm format`); colours only through the tokens in `index.css` (`bg-card`, `text-muted-foreground`, `bg-primary`, ...); animation timing from `lib/motion.ts`; `cn` from `@/lib/utils`. Pictures of albums, mixtapes and artists use `Artwork`; lists that add or remove rows use `AnimatedList`. There is no 3D and no Lite mode (S1 removed them), so the 3D rules below and the 3D parts of `FRONTEND_PLAN.md` apply to branch `main-3d` only.

- Feature folders; server state in TanStack Query; client state in Zustand; forms with React Hook Form + Zod.
- API types in `src/api/types.ts` must match `ARCHITECTURE.md` section 8.
- Access token only in memory. No tokens in `localStorage`.
- `main-3d` only: one `<Canvas>` (in `three/SceneRoot.tsx`); 3D regions use drei `<View>`. `frameloop="demand"`.
- `main-3d` only: every 3D interaction has a DOM equivalent. Lite mode must keep full functionality.
- `main-3d` only: model node names follow `FRONTEND_PLAN.md` section 4.1. Load Draco from `/draco/`, never a CDN.
- No real brand names or logos in models, textures or copy.
- Do not change the backend during frontend work without an ADR and a backend test.
- Component-first (ADR-088, `UI_AUDIT_PLAN.md`): a pattern with the same structure in two or more places becomes a component. `components/ui/` holds primitives (no data fetching, no feature imports); `components/` holds shared domain components; `features/<x>/` holds the page and feature-only pieces.
- Pages compose components (`PageHeader`, `Section`, feature components); no copied style strings for inputs, callouts or icon buttons. A button's mutation lives in a `use<Action>` hook in its feature, not in the page.
- A feature never imports another feature's internals; shared code moves to `components/` or `lib/`.
