# Ritmo: Frontend Plan (iterative, after the backend)

The frontend is a React single-page app that turns the API into a cassette-tape world: albums are tapes with coloured shells and J-card labels, playlists are mixtapes, the player is a 3D tape deck whose reels spin with the music. It starts only after the backend gate B12 is green and the API contract (`ARCHITECTURE.md` sections 7-8) is frozen.

Work in iterations F0-F8. Each iteration ends with something usable and a short review: run it, record a 30-second screen capture, decide what to change. Unlike the backend, iterating on look and feel here is expected.

## 1. Principles

1. **Function first, 3D second.** F1 delivers every screen in plain 2D. 3D is layered on from F2. If 3D runs late, the app is still complete.
2. **3D is decoration with a DOM twin.** Every action exists as a normal button, link or form. Screen readers and keyboard users never need the canvas.
3. **One canvas.** A single persistent `<Canvas>` renders all 3D regions through drei `<View>`, so there are no repeated WebGL contexts.
4. **Render on demand.** `frameloop="demand"`; animation runs only while audio plays, the user drags a model, or a transition plays.
5. **Lite mode.** No WebGL, `prefers-reduced-motion: reduce`, or the user toggle in settings -> 2D cassette illustrations with the same features.
6. **No backend changes.** If the UI truly needs something new, record an ADR in `DECISIONS.md` first and add it as a small backend step with tests.
7. **Generic designs.** No real brands, logos or recognisable product designs of tape or player manufacturers.

## 2. Stack

| Concern | Choice | Notes |
| --- | --- | --- |
| Build | Vite + React 19 + TypeScript (strict) | `pnpm create vite frontend --template react-ts` |
| Routing | React Router 7 (`createBrowserRouter`, data routers not required) | |
| Server state | TanStack Query 5 | One query key factory per resource |
| Client state | Zustand 5 | `auth`, `player`, `ui` stores |
| Forms | React Hook Form + Zod + `@hookform/resolvers` | Zod schemas mirror backend DTO rules |
| Styling | Tailwind CSS 4 (`@tailwindcss/vite`) | Design tokens as CSS variables |
| 2D motion | `motion` (`motion/react`) | Page and card transitions |
| 3D | `three`, `@react-three/fiber` 9, `@react-three/drei` 10 | `View`, `useGLTF`, `Environment`, `ContactShadows`, `Html` |
| Drag and drop | `@dnd-kit/core`, `@dnd-kit/sortable` | Mixtape track order |
| Charts | Recharts | Analytics (2D, retro themed) |
| Icons | `lucide-react` | |
| Fonts | Self-hosted OFL fonts: Bricolage Grotesque (display and body, since R1, ADR-076; was Oswald and Inter, ADR-050), Caveat (handwriting on tape labels) | `@font-face` from `/fonts` |
| Tests | Vitest + Testing Library; Playwright for smoke tests | |
| Asset tools | Blender (authoring), `gltf-transform` CLI (optimise), `gltfjsx` (typed components) | |

Check version compatibility at setup: `@react-three/fiber` 9 and `@react-three/drei` 10 require React 19.

## 3. Visual direction

> **Refinement (ADR-073 to ADR-078):** the R iterations in `FRONTEND_ITERATIVE.md` replace this direction step by step: dark, slightly cold liquid glass in three panels (section 4 there), Bricolage Grotesque in sentence case instead of Oswald and Inter (ADR-076), and real transmission for CLEAR shells on single large tapes (ADR-077). Until an R step lands, the lines below describe the running app.

- **Mood:** late-80s / early-90s tape culture in a dark, slightly cold room (ADR-073): tactile tapes and deck, cool neutral surroundings, soft contact shadows, film grain overlay in CSS (cheap) rather than post-processing.
- **Palette tokens (ADR-073):** `--ink` near-black with a cool tint, `--paper` cool off-white for text, a cool blue default accent, each tape keeps its own `cassetteColor`, status colours for release states. Tape labels keep cream paper (they are objects, not UI).
- **Typography:** condensed display face for headings, readable sans for UI, handwriting face only on tape labels and mixtape titles.
- **Cassette styles** (`cassetteStyle`):

| Style | Material look |
| --- | --- |
| `CLASSIC` | Matte plastic in `cassetteColor`, paper label |
| `CHROME` | Glossy, higher metalness, light streak in the environment map |
| `METAL` | Dark smoked shell, metallic label strip |
| `CLEAR` | Semi-transparent shell (opacity, not physical transmission) showing reels and tape |

## 4. 3D assets

### 4.1 Models and naming contract

> **Refinement:** R5 adds `spine.glb` (`SpineCapL`, `SpineMid`, `SpineCapR`, `SpineLabel`) and removes `shelf.glb` (ADR-078).

Code relies on these node names. Any model swap must keep them.

| File | Nodes (exact names) | Purpose |
| --- | --- | --- |
| `cassette.glb` | `Shell`, `Window`, `Label` (UV 0-1 over the printable area), `ReelL`, `ReelR` (rotate around local Y), `TapeL`, `TapeR` (tape packs, scaled on X/Z), `Screws` | Album and mixtape tape |
| `deck.glb` | `Body`, `Lid` (hinge pivot at the lid's bottom edge), `CassetteSlot` (empty transform where the tape snaps in), `BtnPlay`, `BtnStop`, `BtnRew`, `BtnFF`, `BtnEject` (each pivot set for a press offset), `VuLeft`, `VuRight` (needles). Built (ADR-067): `CassetteSlot` is a child of `Lid`; extra meshes `BtnRewIcon` ... `BtnEjectIcon`, `VuFace`, `VuMarks` | Player |
| `shelf.glb` | `Shelf`, `SlotAnchor_00` ... `SlotAnchor_11` (empty transforms). Built (ADR-069): 00-05 the top row, 06-11 the bottom row, left to right | Library and home hero |
| `case.glb` (optional) | `CaseBack`, `CaseLid`, `JCard` | Album page "open the case" moment |

Scale: 1 unit = 1 cm; cassette about 10 x 6.4 x 1.2 units. Y up, facing +Z.

### 4.2 Budgets

> **Refinement:** from R5, "Visible 3D cassettes at once: 12" becomes one rack View per list with up to 40 visible instanced tapes (ADR-078).

| Item | Budget |
| --- | --- |
| `cassette.glb` | under 300 KB, under 8k triangles |
| `deck.glb` | under 800 KB, under 25k triangles |
| `shelf.glb` | under 300 KB |
| Total GLB download | under 1.5 MB (Draco compressed) |
| Textures | max 1024 px, WebP inside GLB; labels drawn at runtime |
| Visible 3D cassettes at once | 12 (more fall back to 2D cards) |
| Draw calls on the heaviest screen | under 150 |
| Frame rate | 60 fps on an integrated-GPU laptop at DPR up to 1.75 |
| JS | Initial route chunk under 250 KB gzip; three.js and 3D code in a lazy chunk |

### 4.3 Pipeline

1. Author in Blender (or start from a CC0 model; record source and licence in `frontend/public/models/CREDITS.md`). Apply transforms, name nodes per 4.1, one material per distinct surface. The first `cassette.glb` is a scripted blockout instead: `pnpm models` runs `scripts/make-cassette.mjs`, which builds, Draco-compresses and writes it (ADR-063).
2. Export glTF binary (`.glb`), Y up, with only the needed attributes.
3. Optimise: `pnpm dlx @gltf-transform/cli optimize in.glb public/models/cassette.glb --compress draco --texture-compress webp --texture-size 1024`.
4. Generate typed components: `pnpm dlx gltfjsx public/models/cassette.glb --types --output src/three/models/CassetteModel.tsx`, then keep only the structure the code needs. (The cassette uses `src/three/models/cassette.ts` instead: a hook that reads the meshes by name and fails on a missing node, ADR-063.)
5. Self-host the Draco decoder: copy `node_modules/three/examples/jsm/libs/draco/gltf/` to `public/draco/` and load with `useGLTF('/models/cassette.glb', '/draco/')`. Never load decoders from a CDN.
6. `useGLTF.preload(...)` for models of the current route.

### 4.4 Runtime label textures

- `useLabelTexture({ coverUrl, title, artistName, color, style })` draws into an offscreen 1024x640 canvas: paper background, cover image on the left, title and artist in the handwriting font, a coloured stripe. Returns a cached `CanvasTexture` (LRU cache of 48 keyed by the drawn inputs, so a changed title or colour, also in the F6 designer preview, draws a new label; evicted textures are disposed). The canvas also leaves the window hole blank and adds a side letter.
- Set `texture.colorSpace = THREE.SRGBColorSpace` and `texture.flipY = false` (glTF UV convention). Wait for `document.fonts.load(...)` before drawing.
- Cover images must come from the same origin (they do, through the Vite proxy) and load with `img.crossOrigin = 'anonymous'`, otherwise the canvas becomes tainted and WebGL cannot use it.

## 5. Application architecture

### 5.1 Folders

```
frontend/
  public/            models/, draco/, fonts/, textures/ (env map), favicon
  src/
    main.tsx, router.tsx, App.tsx
    api/             client.ts (fetch wrapper), types.ts (copy of ARCHITECTURE section 8), endpoints/*.ts, queryKeys.ts
    stores/          auth.ts, player.ts, ui.ts
    features/
      auth/          LoginPage, RegisterPage, VerifyEmailPage, ResetPasswordPage, ForgotPasswordPage
      home/          HomePage, NewReleasesShelf, TrendingList
      search/        SearchPage, FilterPanel, ResultTabs
      album/         AlbumPage, TrackList, CaseOpenScene
      artist/        ArtistPage
      player/        PlayerBar, DeckView, Queue, usePlayReporter
      mixtapes/      MixtapePage, MixtapeEditor, CollaboratorsDialog, InvitesPage
      library/       LibraryPage, HistoryPage
      studio/        StudioHome (analytics), AlbumsList, AlbumEditor, CassetteDesigner, UploadDropzone, StatusTimeline
      admin/         ReviewQueue, ReportsPage, UsersPage, StatsPage
      settings/      SettingsPage (profile, avatar, email prefs, Lite mode, delete account)
    three/
      SceneRoot.tsx  (the one Canvas, lights, environment, View.Port)
      models/        CassetteModel.tsx, DeckModel.tsx, ShelfModel.tsx
      TapeView.tsx (one tape in a View), Cassette3D.tsx, Deck3D.tsx, Shelf3D.tsx, useLabelTexture.ts, materials.ts
    (WebGL detection is `lib/webgl.ts` and the Lite rule `stores/lite.ts`, outside `three/`, so Lite mode never loads the 3D chunk; `components/Tape.tsx` switches between 3D and `CassetteCard2D`)
    components/      Button, Dialog, Toast, Pagination, EmptyState, CassetteCard2D (Lite mode), ...
    lib/             format (durations, dates), cn, zod schemas
  tests/             Playwright specs
```

### 5.2 API client and auth

- Vite dev server proxies `/api` and `/uploads` to `http://localhost:3000` with `xfwd: true`. Everything is same-origin: the refresh cookie works, images can be drawn into canvases, and audio can feed Web Audio.
- `api/client.ts`: `request<T>(method, path, { body?, form? })` adds `Authorization: Bearer <token>` from the auth store; on 401 calls `POST /api/auth/refresh` **once** (a shared in-flight promise so parallel 401s trigger one refresh), retries, and on a second 401 clears auth and sends the user to `/login?next=...`. Errors become `ApiError { status, message: string | string[] }`.
- On app start: call refresh; while it runs show a splash; result sets `user` or anonymous.
- The access token lives only in the Zustand store (memory). Nothing goes into `localStorage` except UI preferences (Lite mode, volume).
- Route guards: `<RequireAuth>`, `<RequireRole roles={['ARTIST']}>`, `<RequireRole roles={['ADMIN']}>`.
- Set `APP_URL=http://localhost:5173` in `backend/.env` so email links open the React routes `/verify-email` and `/reset-password`.

### 5.3 Player engine

- `stores/player.ts` owns one `HTMLAudioElement` created outside React. State: `queue`, `index`, `status` (`idle | loading | playing | paused | error`), `currentTime`, `duration`, `volume`, `shuffle`, `repeat`, `previewOnly`.
- `stop()` (ADR-067): pause, rewind, keep the queue; status `idle`, so play starts the track again.
- `playTrack(track, queue?)`: `GET /tracks/:id/stream-url` -> `audio.src = url` -> `play()`. On `error` (for example an expired stream token after a long pause): fetch a fresh URL once, restore `currentTime`, resume.
- Guests: when `previewOnly` and `currentTime >= 30`, pause and show "Log in to hear the full track".
- `usePlayReporter`: accumulates real listening time from `timeupdate` deltas under 1.5 s (seeks do not count) and posts `{ listenedSec }` once per track start when it reaches `min(30, duration)`.
- Media Session API: title, artist, artwork, and play/pause/next/previous handlers.
- Keyboard: Space play/pause, Left/Right seek 5 s, Shift+Left/Right previous/next, M mute (ignored while typing in inputs).
- 3D reads player state with `usePlayerStore.getState()` inside `useFrame` (no React re-render per frame). Reel speed eases toward the target; tape packs: `TapeL` scale `lerp(1, 0.35, progress)`, `TapeR` scale `lerp(0.35, 1, progress)`.
- Optional VU meters: Web Audio `AnalyserNode` via `createMediaElementSource(audio)`, created on the first user-initiated play (autoplay policy). Disabled in Lite mode.

### 5.4 3D scene architecture

> **Refinement:** R2 moves the canvas above the glass surfaces and below the content (four layers, `FRONTEND_ITERATIVE.md` 4.5); R4 replaces the per-View environment with one shared studio environment (ADR-077).

- `SceneRoot` mounts once in the root layout: `<Canvas frameloop="demand" dpr={[1, 1.75]} eventSource={document.getElementById('root')!} className="fixed inset-0 pointer-events-none">` with `<View.Port />`. Built: the canvas is `fixed` at `z-index: -1` behind the page (opaque bars hide tapes that scroll under them), and redraws on scroll and resize. Each View has its own camera, lights and an `Environment` made of drei `Lightformer`s (drawn locally, no HDR download), because a View renders its own scene.
- Pages place `<View className="h-64 w-full">...</View>` where 3D should appear; each View has its own camera and controls.
- `Cassette3D` props: `{ color, style, label: { coverUrl, title, artistName }, spinning?, progress?, hoverTilt?, onClick? }`. Pointer hover tilts the tape a few degrees; click triggers the DOM action passed in.
- `Deck3D`: tape snaps into `CassetteSlot` with a short animation when a track starts; buttons animate on state changes; lid opens on eject. Built: the door (`Lid`) tilts out and the tape rises on Stop; Play lowers it and closes the door; the Play key stays down while playing, FF / REW / Stop dip on track changes and stop; keys are clickable (ADR-067).
- Invalidate frames on state changes; switch to `frameloop="always"` only while `status === 'playing'` and a deck or spinning tape is on screen. Built: the frameloop stays `demand`; a moving tape or deck asks for the next frame from `useFrame` until it has settled, which has the same effect.
- Error boundary around the canvas: any WebGL or loader error switches the session to Lite mode and shows a toast.

## 6. Screens

> **Refinement:** the frame becomes three panels (ADR-074) and the shelf on Home and Library becomes the vertical cassette rack (ADR-078); see `FRONTEND_ITERATIVE.md` sections 3, 6 and 7.

| Route | Screen | 3D element (full mode) | Lite mode |
| --- | --- | --- | --- |
| `/` | Home: new releases, trending, genres | Shelf hero with up to 12 new-release tapes; hover pulls a tape out | 2D card row |
| `/search` | Search with URL-synced filters, tabs, pagination | None (speed) | Same |
| `/album/:id` | Album: tracks, play all, save, report | Large tape: hover tilt, drag to rotate (ADR-065); "Open case" J-card is nice-to-have after F8 | 2D cassette with the cover + track list |
| `/artist/:slug` | Artist: follow, discography, top tracks | Small spinning tape per album (max 6) | 2D grid |
| `/mixtape/:id` | Mixtape: entries with drag reorder, collaborators | Mixtape tape with handwritten title; label updates while editing | 2D |
| `/library` | Tape shelf: saved albums, liked tracks, followed artists, my mixtapes, shared with me | Shelf of saved tapes (paginated by 12) | 2D grid |
| `/history` | Play history with date filter, top 5 | None | Same |
| `/invites` | Pending mixtape invites: accept or decline; count badge in the sidebar (ADR-057) | None | Same |
| Player bar (global) | Controls, progress, volume, queue drawer, tape deck button | Deck panel over the page (ADR-067): 3D deck with reels, packs, keys, VU meters (ADR-068), Stop | 2D deck in the same panel |
| `/studio` | Analytics dashboard | None (charts) | Same |
| `/studio/albums`, `/studio/albums/:id` | Release manager: uploads with progress, submit dialog, status timeline, track order by up / down (ADR-059), featured artists (ADR-060) | Cassette designer: colour picker + style select with live tape preview | Colour swatch preview |
| `/admin`, `/admin/releases`, `/admin/reports`, `/admin/users` | Overview (stats), review queue, reports, users; approve / reject / take down also on the album page for admins (ADR-061) | None | Same |
| `/settings` | Profile, avatar, email prefs, become an artist, Lite mode (from F2, ADR-058), delete account | None | Same |
| `/login`, `/register`, `/verify-email`, `/reset-password`, `/forgot-password` | Auth | Slowly swaying tape beside the form (wide screens; still with reduced motion) | Static illustration |

Uploads use `XMLHttpRequest` (not `fetch`) to report progress.

## 7. Iterations

Each iteration: build, self-review against its acceptance list, record a short clip, then adjust. Suggested durations assume part-time work.

### F0. Setup and foundations (0.5-1 day)
- Vite + React + TS strict, Tailwind 4, ESLint + Prettier, path alias `@/` (fine in Vite and Vitest).
- Vite proxy (5.2), design tokens, fonts, base layout (sidebar, top search, bottom player slot).
- `api/types.ts` copied from `ARCHITECTURE.md` section 8; API client with refresh; auth store; route guards.
- Auth pages with Zod validation mirroring backend rules; verify and reset pages.
- **Accept:** register -> email link from Mailpit opens `/verify-email` -> verified; login survives a page reload; logout clears the cookie; 401 retry works (shorten `JWT_ACCESS_TTL_SEC` to 30 in `.env` to test).

### F1. All screens in 2D (2-3 days)
- Every route in section 6 working in Lite-style 2D, including the player bar with queue, shuffle, repeat, preview limit and play reporting.
- Studio: album CRUD, cover and track uploads with progress, bulk upload, submit with rights checkbox, reopen, unpublish, status timeline, colour and style fields.
- Admin pages; mixtape editor with dnd-kit; collaborators and invites; library and history; settings.
- Analytics with Recharts: KPI cards with change arrows, plays line chart (7/30/90 toggle), followers line, top tracks bar chart, status breakdown, alerts list.
- **Accept:** every user story US-01..US-12 can be demonstrated without 3D. Playwright smoke test passes (section 9).

### F2. 3D foundation (1-2 days)
- Assets v1: `cassette.glb` (even a simple blockout first), pipeline per 4.3, `CREDITS.md`.
- `SceneRoot`, `View` usage, WebGL detection, Lite-mode switch (rules: ADR-064), error boundary fallback.
- `Cassette3D` with label texture, four styles, hover tilt.
- Use it on the album page and auth pages.
- **Accept:** album page shows the tape in the right colour and style with a readable label; no console errors; Lite mode toggle works without reload; performance budget holds (check with the r3f `Perf` panel in dev only).

### F3. The deck player (1-2 days)
- `deck.glb`; Deck view opened from the player bar; tape inserts on play; reels spin with eased speed; tape packs follow progress; buttons press on state changes; eject on stop.
- Optional VU meters with an analyser node.
- **Accept:** reels stop within half a second of pause; no frames rendered when paused and idle (verify with the Perf panel); seeking updates tape packs immediately.

### F4. Home and library shelves (1 day)
- `shelf.glb`; home hero with up to 12 tapes; library shelf with pagination; hover pull-out; click navigates.
- Keyboard: tapes are reachable through the DOM twin list; focus ring visible.
- **Accept:** 60 fps on the shelf; navigation by keyboard alone reaches every tape.
- Built (ADR-069): `components/TapeShelf.tsx` (label links on the rails are the twin list), `three/Shelf3D.tsx`, `three/ShelfView.tsx`, `three/models/shelf.ts`, `lib/shelfLayout.ts`; home shows New releases page 1 on the shelf, the library's Saved albums tab pages by 12.

### F5. Mixtape editor polish (1 day)
- Mixtape tape preview with handwritten title that updates as you type; colour picker; drag reorder with smooth animation; collaborator avatars on entries ("added by").
- **Accept:** reorder of 50 entries stays smooth; failed reorder (e.g. lost permission) rolls back with a toast.
- Built (ADR-070): the mixtape page shows a 3D tape and edits in place beside it (the modal dialog is above the canvas); New mixtape is a dialog with a 2D preview; `components/TapeColorPicker.tsx`; `features/mixtapes/useReorderEntries.ts` (optimistic order, rollback, toast); rows split into a sortable wrapper and memoised cells for long lists.

### F6. Studio cassette designer and dashboard polish (1 day)
- Designer: live 3D preview while changing colour and style, saved through `PATCH /albums/:id`.
- Dashboard: retro chart theme, alert cards, storage gauge styled as a tape counter.
- **Accept:** designer change appears on the album page and shelf after save.
- Built (ADR-071): designer in `AlbumForm` (3D `Tape`, `TapeColorPicker`, `components/TapeStylePicker.tsx`; 2D in the New album dialog and Lite); `charts.tsx` deck display theme with `vuSegments.ts`; `TapeCounter.tsx` for storage; alert cards in `AnalyticsPage`.

### F7. Accessibility, performance, quality pass (1 day)
- Keyboard-only run through every user story; screen reader labels on controls; colour contrast AA; `prefers-reduced-motion` respected.
- Bundle check (`vite build` output and `rollup-plugin-visualizer` once); lazy-load three.js chunk; preload models per route.
- Error and empty states for every list; loading skeletons; toast for every mutation result.
- **Accept:** Lighthouse accessibility at least 90 on Home, Album and Studio; no WebGL context loss when navigating quickly between 3D pages.
- Built (ADR-072): responsive `AppLayout` (icon sidebar on tablets, Menu dialog on phones, skip link), `components/Skeleton.tsx` through `QueryState`, `lib/useMediaQuery.ts`, `lazyPages.ts` for the studio and admin pages, `three/CompileFirst.tsx` in every View, plus the toast, focus and empty-state fixes listed in PROGRESS.

### R0-R7. Refinement (before F8)
- Look and layout rework: `FRONTEND_ITERATIVE.md` (ADR-074). F8 follows R7.

### F8. Demo readiness (0.5 day)
- Seed data looks good in 3D (colours and styles varied in `prisma/seed.ts`; adjust there if needed).
- Demo script matching `PRODUCT_SPEC.md` section 10; rehearse once.
- **Accept:** a fresh clone runs with `docker compose up -d`, backend `pnpm db:reset && pnpm start:dev`, frontend `pnpm dev`, and the full demo succeeds.

### Nice to have (after F8)
- Album page "Open case" with `case.glb` and the J-card tracklist (ADR-065).

## 8. Lite mode details

- Detect WebGL with a test context; listen to `prefers-reduced-motion`; user toggle stored in `localStorage` (`ritmo.lite`). Which wins: ADR-064 (no WebGL or a failure: always Lite; else the toggle; untouched toggle follows reduced motion).
- `CassetteCard2D`: an SVG cassette outline filled with `cassetteColor`, label area showing cover and title, two reel circles that rotate with CSS when playing (and do not rotate with reduced motion).
- The 3D chunk is never downloaded in Lite mode.

## 9. Testing

- Vitest + Testing Library: API client refresh logic (mocked fetch: one refresh for parallel 401s), player store (queue, shuffle, repeat, preview cutoff), play reporter (seek does not count), Zod schemas.
- Playwright smoke (`tests/smoke.spec.ts`, bundled Chromium per ADR-062, runs against local backend with seed data; Lite mode forced for speed once it exists in F2): login as listener -> search -> play a track for 3 s -> create a mixtape and add the track -> logout. Second spec: artist login -> studio dashboard renders KPIs.
- Manual visual checklist per iteration: colours, label legibility, styles, Lite mode parity.

The brief's required test coverage applies to the backend; frontend tests are for confidence.

## 10. Risks

| Risk | Mitigation |
| --- | --- |
| 3D assets take longer than expected | F1 already complete in 2D; start F2 with a blockout model; CC0 fallback |
| Performance on weak laptops | Budgets, `frameloop="demand"`, DPR cap, max 12 tapes, Lite mode |
| Label textures blurry or tainted | 1024 px canvas, same-origin images, `crossOrigin` set, sRGB colour space |
| Audio stops after a long pause | Player re-requests the stream URL on error |
| Brand or licence issues with models or fonts | Own or CC0 models, OFL fonts, credits file, generic designs |
| Scope creep in visuals | Iteration acceptance lists; anything else goes to a later "nice to have" list |
