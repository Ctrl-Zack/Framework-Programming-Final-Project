# Demo script

The demo video for `PRODUCT_SPEC.md` section 10: every user story (US-01 to US-12) live, with the webcam visible, plus the code explanations (guard chain, refresh rotation, upload validation, range streaming, release state machine, analytics rollup, a cron job, Mailpit, the coverage report, the 3D player). Target length: about 22 minutes. Scenes are ordered to switch accounts as little as possible.

All data is synthetic: seed accounts, sine-tone audio and plain colour images (`SECURITY_COMPLIANCE.md` sections 4-5).

## 0. Before recording

1. Start the services and reset the data (repo root, then `backend/` and `frontend/`):
   ```bash
   docker compose up -d
   cd backend && pnpm db:reset && pnpm demo:files && pnpm start:dev
   cd frontend && pnpm dev
   ```
   `pnpm demo:files` writes the upload files to `backend/demo-files/` (accepted and refused covers and tones).
2. Run `pnpm test:cov` in `backend/` once now (it takes a few minutes); scene 12 only opens the report.
3. Open, side by side:
   - **Window A**: a normal browser window at http://localhost:5173 (guest, later the listener and the admin).
   - **Window B**: a private window at http://localhost:5173 (later the artist and the second artist). Separate windows keep separate sessions.
   - **Mailpit**: http://localhost:8025 (all emails land here).
   - **Editor**: the repo open in VS Code, with the files listed in each scene.
4. Accounts (seed):

   | Account | Email | Password | Role |
   | --- | --- | --- | --- |
   | Demo Listener (`listener`) | listener@ritmo.local | `Listener#12345` | Listener |
   | Pita Kaset (`pitakaset`) | artist@ritmo.local | `Artist#12345` | Artist |
   | Reel Neighbours (`reelneighbours`) | artist2@ritmo.local | `Artist#12345` | Artist |
   | Ritmo Admin (`admin`) | admin@ritmo.local | `Admin#12345` | Admin |

## 1. Introduction (1 min)

- Ritmo: music streaming where albums are cassettes, playlists are mixtapes and the library is a tape shelf.
- Two parts: a NestJS 11 + Prisma 6 + PostgreSQL REST API (`backend/`) and a React 19 app with one 3D canvas (`frontend/`). Swagger at http://localhost:3000/api/docs.

## 2. Guest: browse, search, preview (US-03, US-04) — 2 min

Window A, logged out.

1. **Home**: the New releases shelf (3D). Hover a tape: it slides out. Tab to a label: the same, by keyboard. Point out Trending this week below.
2. **Search**: type `signal` or `rain` in the top bar, Enter. Switch the tabs (All, Tracks, Albums, Artists, Mixtapes). On Tracks, open the filters: a genre, a year range, "No explicit", sort by Newest, order. The URL keeps the filters.
3. Open **Side A Stories**, press **Play**. As a guest, only about 30 seconds play; the player bar asks you to log in for the full track.
4. **Code: range streaming.** Browser dev tools, Network: the audio requests answer `206 Partial Content` with a `Content-Range` header when you seek. Open `backend/src/stream/range.ts` (`parseRange`: `bytes=start-end`, `bytes=start-`, `bytes=-N`) and `stream.controller.ts` (206 for a range, 200 for the whole file, 416 when out of range). Guests are cut at `floor(size * 30 / duration)` bytes (`stream.service.ts`). Audio is never served as a static file.

## 3. Register, verify, stay logged in (US-01) — 3 min

Window A.

1. **Sign up** with email `tapefan@ritmo.local`, username `pitakaset`, display name `Tape Fan`, password `weak`: per-field messages (400). Fix the password to `Tapefan#2026`: the username is taken (409). Change it to `tapefan`: "Check your email".
2. **Mailpit**: open "Verify your email" (E1) and click the link: the account is verified.
3. **Log in** as tapefan. Reload the page: still logged in.
4. **Code: refresh rotation.** Dev tools, Application, Cookies: `ritmo_rt` is httpOnly, SameSite=Strict, path `/api/auth`; the access token lives only in memory (`frontend/src/api/client.ts`). Open `backend/src/auth/auth.service.ts`, `refresh()`: each refresh revokes the old token and issues a new one in the same family; presenting a revoked token revokes the whole family (theft detection). The conditional revoke handles two refreshes racing.
5. **Code: guard chain.** `backend/src/app.module.ts`: three global guards in order, `ThrottlerGuard` → `JwtAuthGuard` → `RolesGuard`. `common/guards/jwt-auth.guard.ts` reads the user from the database on every request, so a suspension or role change applies at once; `@Public()` routes let guests through. `roles.guard.ts` checks `@Roles(...)`.
6. Log out. Log back in with a wrong password five times as `listener@ritmo.local` only if you want to show the lockout (429 for 15 minutes); otherwise skip it, as it blocks that account for the rest of the demo.

## 4. Listener: player, library, history (US-04, US-09) — 3 min

Window A: log out, log in as **listener@ritmo.local**.

1. Album **Side A Stories**: **Play**. Seek on the progress bar, Next, Previous, Shuffle, Repeat (off, all, one), volume and mute. Track menu (⋯) → **Play next** on another track; open the **Queue**.
2. Navigate to other pages: the music keeps playing. Open the **Tape deck** (cassette button in the player bar): the 3D deck with spinning reels and VU meters; its buttons work like the bar's. Close it.
3. Heart a track (like), **Save** the album, open **Pita Kaset** and **Follow**.
4. **Library**: Liked tracks, Saved albums (on the shelf), Following, My mixtapes, Shared with me.
5. **History**: the plays just made; filter by date and genre; My top 5 (tracks and artists, 30 days).
6. **Settings → Display**: Lite mode on (2D cassettes, same features), then off again.

## 5. Mixtapes and collaboration (US-05, US-06) — 3 min

Window A as listener; Window B for the invitee.

1. **Library → My mixtapes → New mixtape**: title `Signal Hunt`, visibility Public, pick a colour (the 2D preview follows). Create.
2. From an album, track menu → **Add to mixtape…** → Signal Hunt, for three or four tracks. Add one twice: "already in this mixtape" (409, duplicates off).
3. On the mixtape page: drag a row to a new place (or focus its handle and use Space, arrows, Space). Remove one row. Track count and total duration update. **Edit** beside the 3D tape: change the title and colour, Save. Upload a cover (`demo-files/cover-640.png`).
4. **Collaborators → Invite** `reelneighbours` as **Editor**. Mailpit: "Mixtape invite" (E6).
5. Window B: log in as **artist2@ritmo.local** → **Invites** (badge) → **Accept** → add a track from any album to Signal Hunt.
6. Window A: reload Signal Hunt: the new row shows "added by Reel Neighbours". Collaborators: change the role to Viewer, then remove them.
7. **Report** (US-08, listener side): on the album **Chrome Weather**, Report → reason Spam, a short detail → Send.

## 6. Artist studio: create, upload, validate (US-02, US-11, US-10) — 4 min

Window B: log out, log in as **artist@ritmo.local** (Pita Kaset).

1. **Studio → Dashboard** (US-10): KPI period Today / 7 days / 30 days with % change, the storage tape counter (percent used), alert cards (a release rejected in the last 30 days), plays per day (amber trace), new followers, top 10 tracks as VU bars, albums by status. "Show data" opens each chart as a table.
2. **Releases → New album**: title `Signal Tapes`, type EP, genre Electronic, today's date. Create: it opens as DRAFT.
3. **Designer**: in the Cassette panel pick a colour and the Metal style; the 3D tape follows before saving; drag it to turn it. **Save**.
4. **Submit for review** now: the 422 checklist names what is missing (cover, tracks).
5. **Upload validation**:
   - Cover `cover-too-small.png` → "at least 500x500"; `cover-wide.png` → "roughly square"; `cover-640.png` → accepted, stored as 640x640 WebP.
   - **Upload one track** with `not-really-audio.wav` → refused (the file signature is not audio, whatever the name says); `too-short.wav` → "5 seconds to 20 minutes".
   - **Upload several**: `Morning Signal.wav`, `Evening Signal.wav`, `Night Signal.wav`: titles from the file names, each with a catalogue code `RTM-<year>-<number>`.
6. Edit a track: explicit on, lyrics, a featured artist (Reel Neighbours). **Replace audio** on one track with `Replacement Take.wav` (DRAFT only). **Hide** a track, then **Unhide** it (US-11).
7. **Code: upload validation.** `backend/src/common/files/detect-file-type.ts` (magic bytes, not the extension), `files/media.service.ts` (`processImage`: size and ratio; `probeAudio`: duration read on the server with music-metadata), `files/storage.service.ts` `writeThen` (the file is written under a random name, and deleted again if the database step fails), `files/quota.service.ts` (500 MB per artist, 413 with the remaining bytes, 90% email once per crossing).

## 7. Release lifecycle and moderation (US-07, US-08) — 3 min

1. Window B: **Submit for review** with "I confirm I own or have licensed all rights…" ticked → PENDING_REVIEW; the editor is now locked. Mailpit: "Release submitted" (E3).
2. **Code: state machine.** `backend/src/releases/release-rules.ts`: the `ALLOWED` table (from → to, who) and `assertTransition` (409 for anything else); `releases.service.ts` writes each move and a `ReleaseStatusLog` row in one transaction and emits the email events.
3. Window A: log out, log in as **admin@ritmo.local**. **Admin → Overview**: users by role, albums by status, open reports, plays today.
4. **Review queue**: oldest first, filters by genre and date. **Approve** Signal Tapes (release date today → published now). **Reject** Waiting Room with a reason (10-500 characters).
5. Mailpit: "approved" and "rejected" (E4, with the reason) to Pita Kaset; "New release" (E5) to Demo Listener, who follows Pita Kaset.
6. **Reports**: the Spam report from scene 5 → Resolve → Action taken, with a note.
7. **Users**: suspend `tapefan`. Window B: log out, try to log in as tapefan → refused (403). Admin: unsuspend.
8. Window B: log in as **artist@ritmo.local**. Signal Tapes: the **timeline** shows each status change with actor and reason. Waiting Room is REJECTED → **Reopen as draft**. Signal Tapes → **Unpublish** → TAKEN_DOWN (fields locked per the edit rules table). **Delete** Unfinished Demos (a draft: deleted for good).

## 8. Analytics rollup (US-10) — 1.5 min

1. **Code: play counting and rollup.** `backend/src/stream/stream.service.ts` `reportPlay`: a play counts after 30 s (or the whole track if shorter); the same listener's repeat within 30 s is ignored; in the same transaction `trackDailyStat` is upserted for the Asia/Jakarta day. `analytics/analytics.service.ts` `summary` reads plays from that daily table, and unique listeners from the raw plays.
2. Window B: Studio Dashboard, Today: the plays from scene 4 are counted.

## 9. A cron job (1 min)

1. **Code:** `backend/src/jobs/weekly-report.job.ts`: `@Cron('0 8 * * 1', { timeZone: 'Asia/Jakarta' })` calls `run()`, which builds each artist's weekly email (E8, opt-out respected). The others: `release-publisher.job.ts` (00:00, publishes approved releases whose date has come and emails followers), `admin-digest.job.ts` (07:00), `cleanup.job.ts` (03:00).
2. Terminal in `backend/`: `pnpm test:e2e test/mail-jobs`: the test calls each job's `run()` and checks the emails.

## 10. Account and content edits (US-12) — 1.5 min

Window A: log out, log in as **tapefan@ritmo.local**.

1. **Settings → Profile**: display name, bio, avatar (`demo-files/avatar.png`, stored as 256x256 WebP); **Email** preferences (new releases, weekly report).
2. **Delete account** with the password → logged out; logging in again fails. Explain: their mixtapes, tokens and files are deleted; their plays stay as anonymous plays so artist statistics stay correct.

## 11. The 3D player (1.5 min)

- `frontend/src/three/SceneRoot.tsx`: one fixed `<Canvas>` behind the page with `frameloop="demand"`; every 3D tape, the shelf and the deck are drei `<View>`s drawing into their own rectangle, so there is one WebGL context.
- `frontend/src/features/player/engine.ts`: one `<audio>` element and the queue in a Zustand store, so playback survives navigation. `three/Deck3D.tsx`: reels and VU needles follow the audio.
- Lite mode (`stores/lite.ts`): no WebGL, reduced motion or the Settings switch → 2D cassettes with the same features.

## 12. Tests and close (1 min)

- `backend/coverage/lcov-report/index.html` (from step 0.2): line coverage above the 70% threshold; E2E tests for every endpoint (`backend/test/*.e2e-spec.ts`).
- Frontend: `pnpm test` (Vitest) and `pnpm exec playwright test` (smoke).
- Close: the user stories shown, where the code lives, thanks.

## User story coverage

| Story | Scenes |
| --- | --- |
| US-01 Register, log in, stay logged in | 3, 7.7 (suspended) |
| US-02 Albums and tracks | 6 |
| US-03 Browse, search, filter | 2 |
| US-04 Persistent player | 2, 4 |
| US-05 Mixtapes | 5 |
| US-06 Collaboration | 5 |
| US-07 Release lifecycle | 6.4, 7 |
| US-08 Admin moderation | 5.7, 7 |
| US-09 Library and history | 4 |
| US-10 Analytics | 6.1, 8 |
| US-11 Catalogue and storage | 6.5-6.7 |
| US-12 Edit or delete content and account | 7.8, 10 |
