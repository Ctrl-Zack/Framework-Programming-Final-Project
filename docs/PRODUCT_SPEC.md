# Ritmo: Product Specification

Ritmo is a music streaming platform built around a **cassette tape** metaphor. Every album is a tape with its own shell colour and hand-labelled J-card, playlists are mixtapes, and the player is a 3D tape deck whose reels spin while music plays. Artists publish releases, listeners stream, search and make mixtapes, and admins moderate.

It is a custom final project (brief Section 4.3) scoped to match the Advanced E-commerce Dashboard (Section 4.2).

## 1. Delivery strategy

1. **Backend first (2 days).** The complete REST API, emails, cron jobs, E2E tests (coverage at least 70%, target 80%) and seed data. A plain HTML **developer console** served by the API proves every user story without a real frontend. See `BACKEND_PLAN.md`.
2. **Frontend iterations afterwards.** React + Three.js app with 3D cassette assets, built in small iterations against a frozen API contract. See `FRONTEND_PLAN.md`.

The API contract (endpoints and response shapes in `ARCHITECTURE.md`) already contains every field the 3D frontend needs, such as the cassette colour and style, so the backend should not change during frontend work.

## 2. Goals and non-goals

**Goals**
- Meet every common requirement in the brief: JWT auth with refresh tokens, RBAC, file upload, search/filter/pagination, email, E2E tests with Jest + Supertest + `@nestjs/testing`.
- Match the E-commerce Dashboard in complexity (section 3).
- Give a distinctive, memorable UI through the cassette concept.
- Demonstrate every user story live in one recorded video.

**Non-goals**
- Payments, subscriptions, royalties.
- Audio transcoding or adaptive bitrate streaming.
- Real-time features (live rooms, chat, live cursors).
- Mobile apps, offline downloads, DRM.
- Recommendation engine beyond "trending" and "new releases".
- Production deployment (local environment only).

## 3. Complexity parity with the E-commerce Dashboard

| E-commerce feature | Ritmo equivalent | Complexity driver |
| --- | --- | --- |
| Seller manages products, multiple images, auto SKU | Artist manages albums (tapes) and tracks: cover + audio uploads, auto catalogue code `RTM-<year>-<6 digits>` | Multi-file upload, nested model Artist > Album > Track |
| Customer browses, searches, filters, sorts | Listener searches tracks, albums, artists, playlists; filters by genre, year, duration, explicit, album type; sorts by popularity, newest, title, duration | Multi-entity search, combined filters, pagination |
| Cart: add, update, remove, total | Mixtapes: add, reorder, remove tracks, total duration, collaborators | Ordered many-to-many, drag-and-drop, shared editing |
| Order with status lifecycle | Release lifecycle `DRAFT > PENDING_REVIEW > PUBLISHED`, `REJECTED`, `TAKEN_DOWN` | State machine with role-restricted transitions |
| Seller manages orders | Admin reviews releases; artist reopens and unpublishes | Three roles in one workflow |
| Customer order history | Play history, likes, saved albums, follows with date filters | Event logging, date-range queries |
| Seller sales dashboard | Artist analytics: plays, unique listeners, followers, likes, trends, top tracks, alerts | Daily rollup table, aggregation, charts |
| Inventory, low-stock alerts | Storage quota 500 MB per artist, warning at 90% | Threshold business rules |
| 5 email types plus weekly report | 9 email types including weekly artist report and admin digest | Event-driven email, cron jobs |

Beyond the baseline: HTTP range-request audio streaming (206), valid-play counting rules, collaborative playlists with per-playlist roles, and a 3D frontend.

## 4. Roles

| Role | Who | How obtained |
| --- | --- | --- |
| `LISTENER` | Any registered user | Default on registration |
| `ARTIST` | Musicians | Register with an artist name, or `POST /me/artist-profile` later |
| `ADMIN` | Moderators | Seed only; cannot self-register or be granted through the API |

One global role per user. Artists can do everything listeners can. Playlists add per-playlist roles: `OWNER`, `EDITOR`, `VIEWER`.

### 4.1 Permission matrix

| Action | Guest | Listener | Artist | Admin |
| --- | --- | --- | --- | --- |
| Search and browse published catalogue | Yes | Yes | Yes | Yes |
| Stream full tracks | 30 s preview | Yes | Yes | Yes |
| Like, save, follow, history | 401 | Yes | Yes | Yes |
| Create and manage own playlists | 401 | Yes | Yes | Yes |
| Create, edit, delete own albums and tracks | 401 | 403 | Own only | 403 (admin uses takedown) |
| Submit, reopen, unpublish own release | 401 | 403 | Own only | 403 |
| Approve, reject, take down any release | 401 | 403 | 403 | Yes |
| Artist analytics | 401 | 403 | Own only | Any artist (`?artistId=`) |
| Suspend and unsuspend users | 401 | 403 | 403 | Yes (not self) |
| Report content | 401 | Yes | Yes | Yes |
| Resolve reports | 401 | 403 | 403 | Yes |

Visibility rule: a private resource the caller cannot see returns **404** (existence is not leaked). A resource the caller can see but not change returns **403**.

### 4.2 Playlist roles

| Playlist role | View private | Add, remove, reorder tracks | Edit title, description, visibility, cover, colour | Manage collaborators | Delete |
| --- | --- | --- | --- | --- | --- |
| Owner | Yes | Yes | Yes | Yes | Yes |
| Editor (accepted) | Yes | Yes | 403 | 403 | 403 |
| Viewer (accepted) | Yes | 403 | 403 | 403 | 403 |
| Anyone else | Public or unlisted only, otherwise 404 | 403 | 403 | 403 | 403 |

Pending invitees are "anyone else" until they accept. A collaborator may remove themselves.

## 5. The cassette concept

| Product object | Cassette metaphor | Stored data |
| --- | --- | --- |
| Album | A tape: shell colour, shell style, J-card label showing cover art and title | `cassetteColor` (hex), `cassetteStyle` (`CLASSIC`, `CHROME`, `METAL`, `CLEAR`), cover image |
| Playlist | A mixtape: blank-label tape with the playlist title "handwritten" on it | `cassetteColor`, title |
| Player | A generic portable tape deck; reels spin while playing; the tape pack moves from left to right reel as the track progresses | Player state only |
| Library | A tape shelf of saved albums and mixtapes | Library endpoints |
| Studio | A cassette designer where the artist picks colour and style with a live 3D preview | `PATCH /albums/:id` |

Rules:
- 3D is decoration; every action is also a normal button, link or form. The app works without WebGL ("Lite mode" 2D fallback).
- Generic designs only: no real brand names, logos or trade dress of cassette or player manufacturers.

## 6. User stories

Acceptance criteria are the contract for tests and the demo. Endpoints and exact status codes are in `ARCHITECTURE.md`.

### US-01 Register, log in, stay logged in (Auth)
- Register with email, username (3-20 chars: letters, digits, underscore; unique, case-insensitive), display name (1-50), password, optional artist name (2-60, unique).
- Password: 8-64 chars with at least one uppercase, lowercase, digit and symbol. Stored as argon2id hash.
- Duplicate email, username or artist name: 409. Invalid fields: 400 with per-field messages.
- A verification email (link valid 24 h) is sent. Unverified users can log in, stream and make private playlists, but cannot submit releases or make playlists public (403).
- Login returns a 15-minute access token and sets a 7-day refresh cookie (`ritmo_rt`, httpOnly, SameSite=Strict, path `/api/auth`).
- `POST /auth/refresh` rotates the refresh token. Reusing an already-rotated token revokes the whole token family (401).
- Logout revokes the refresh token and clears the cookie.
- Forgot password always answers 202; the reset link is valid 1 h; a reset revokes all refresh tokens.
- 5 wrong passwords for one account within 15 minutes lock it for 15 minutes (429). Suspended users get 403.

### US-02 Artist manages albums and tracks (Create, File upload)
- Create an album: title (1-120), type (`SINGLE`, `EP`, `ALBUM`), genre, release date (`YYYY-MM-DD`), description (max 2,000), cassette colour (hex `#RRGGBB`, default per album type), cassette style (default `CLASSIC`).
- Upload a cover: JPEG, PNG or WebP, max 5 MB, at least 500x500 px, aspect ratio 0.9-1.1. Stored as a 640x640 WebP.
- Upload one track (file + title, explicit flag, lyrics max 10,000) or up to 10 tracks at once (titles taken from file names).
- Audio: MP3, FLAC, WAV or OGG, max 20 MB, duration 5 s to 20 min, read on the server.
- Every track gets an immutable catalogue code `RTM-<year>-<000001>` and the next free track number.
- New albums are `DRAFT`, visible only to their artist and admins.
- Featured artists can be set on a track.

### US-03 Browse, search, filter (Read, Search & filter)
- One query searches tracks (title), albums (title), artists (name) and public playlists (title), case-insensitive.
- `type=all` returns the top 5 of each kind; a specific type returns a paginated list.
- Track filters: genre (several), release year range, duration range, explicit (`false` excludes explicit tracks), album type.
- Sorts: `popularity` (all-time plays), `newest` (release date), `title`, `duration`; `order=asc|desc`.
- Pagination: `page` (from 1) and `limit` (1-50, default 20) with `meta { page, limit, total, totalPages }`.
- Only publicly visible content appears (section 7).
- Browse: new releases (paginated) and trending (top 20 tracks by plays in the last 7 days).

### US-04 Stream with a persistent player (Read)
- Play, pause, seek, next, previous, shuffle, repeat (off, all, one), volume, queue ("Play next", "Add to queue"). The player survives page navigation.
- Seeking works through HTTP Range requests (206).
- Guests hear only about the first 30 seconds of each track.
- A play is counted when the client reports at least 30 s listened, or the full track for tracks shorter than 30 s. A repeat report for the same listener and track within 30 s is ignored.

### US-05 Mixtapes (Create, Update, Delete)
- Create: title (1-100), description (max 500), visibility (`PUBLIC`, `PRIVATE`, `UNLISTED`, default `PRIVATE`), cassette colour, optional cover (max 5 MB).
- Add, remove and reorder tracks (drag and drop). The playlist shows track count and total duration.
- Adding a track already in the playlist is 409 unless "allow duplicates" is on. Maximum 500 tracks (422).
- Only publicly visible tracks can be added. Tracks that later become hidden or taken down stay in the list but are marked unavailable.
- Deleting a playlist removes its entries and cover file.

### US-06 Collaborate on mixtapes (Update, Email)
- The owner invites a user by username as `EDITOR` or `VIEWER` (max 20 collaborators). The invitee gets an email and an in-app invite to accept or decline.
- Each entry records who added it.
- The owner can change a collaborator's role or remove them; collaborators can leave.

### US-07 Release lifecycle (Update)

| From | To | Who | Endpoint |
| --- | --- | --- | --- |
| `DRAFT` | `PENDING_REVIEW` | Owner | `POST /albums/:id/submit` |
| `PENDING_REVIEW` | `PUBLISHED` | Admin | `POST /admin/releases/:id/approve` |
| `PENDING_REVIEW` | `REJECTED` | Admin, reason required | `POST /admin/releases/:id/reject` |
| `REJECTED` | `DRAFT` | Owner | `POST /albums/:id/reopen` |
| `PUBLISHED` | `TAKEN_DOWN` | Owner | `POST /albums/:id/unpublish` |
| `PUBLISHED` | `TAKEN_DOWN` | Admin, reason required | `POST /admin/releases/:id/takedown` |

- Any other transition: 409.
- Submit requires a verified email, a cover, at least one track, and `confirmRights: true` (the artist confirms they own the rights). Missing items: 422 listing each one.
- Approval with a release date today or earlier publishes immediately. A future release date stays hidden until the 00:00 Asia/Jakarta job publishes it and notifies followers.
- Every transition is stored in a status log (from, to, actor, reason, time) and shown as a timeline.

Edit rules by status:

| Change | DRAFT | PENDING_REVIEW | PUBLISHED | REJECTED | TAKEN_DOWN |
| --- | --- | --- | --- | --- | --- |
| Title, description, cassette colour and style | Yes | 409 | Yes | Yes | 409 |
| Genre, type, release date, cover | Yes | 409 | 409 | 409 (reopen first) | 409 |
| Add, delete, replace tracks | Yes | 409 | 409 | 409 (reopen first) | 409 |
| Edit track title, explicit, lyrics, featured artists | Yes | 409 | Yes | Yes | 409 |
| Hide or unhide a track | Yes | 409 | Yes | Yes | 409 |
| Delete album | Hard delete | 409 | 409 (unpublish first) | Hard delete | Soft delete |

The album slug is set at creation and never changes.

### US-08 Admin moderation (Update)
- Review queue of pending albums, oldest submission first, filterable by genre and submission date.
- Approve, reject (reason 10-500 chars) and take down (reason 10-500 chars). Each emails the artist.
- Listeners report a track, album or playlist with reason `COPYRIGHT`, `OFFENSIVE`, `SPAM` or `OTHER` plus details (max 1,000). Admins resolve reports as `DISMISSED` or `ACTION_TAKEN` with a note.
- Admins suspend and unsuspend users (not themselves). Suspension revokes all refresh tokens and blocks the next request immediately (403).
- Platform statistics: users by role, albums by status, open reports, plays today.

### US-09 Library and history (Read)
- Like and unlike tracks, save and unsave albums, follow and unfollow artists. These are idempotent (`PUT` / `DELETE`, always 204).
- Library lists: liked tracks, saved albums, followed artists, own playlists, playlists shared with me. All paginated.
- Play history filterable by date range and genre.
- "My top 5": most played tracks and artists in the last 30 days.

### US-10 Artist analytics dashboard (Read)
- KPIs for `day`, `week` (7 days) or `month` (30 days) compared with the previous period: plays, unique listeners, new followers, new likes, with % change.
- Totals: followers, all-time plays, published albums, storage used.
- Series: plays per day for any range up to 366 days (default 30), new followers per day, top 10 tracks for a range.
- Album count per status.
- Alerts: storage at or above 90%; a track with at least 10 plays in the previous 7 days that fell below half that in the last 7 days; any release rejected in the last 30 days.

### US-11 Catalogue and storage (Update)
- 500 MB storage quota per artist across audio and covers. An upload that would exceed it returns 413 with the remaining bytes.
- Hide and unhide tracks (hidden tracks cannot be streamed, searched or added to playlists).
- Replace audio while the album is `DRAFT`; the old file is deleted and quota updated.
- The 90% warning email is sent once per crossing; it re-arms when usage drops back below 90%.

### US-12 Edit or delete content and account (Update, Delete)
- Edit profile: display name, bio (max 300), avatar (JPEG/PNG/WebP, max 2 MB, stored as 256x256 WebP), email preferences.
- Album deletion per the edit-rules table.
- Delete account with the current password: removes the user, their playlists, tokens and files; their plays stay as anonymous plays so artist statistics remain correct. Artists' own albums are deleted with the account.

## 7. Public visibility rule

An album is publicly visible when `status = PUBLISHED`, `publishedAt` is set and `deletedAt` is empty. A track is publicly visible when its album is, it is not hidden, and it has audio. Owners and admins can always read their own non-deleted content.

## 8. Upload rules

| Kind | Types (checked by file signature, not extension) | Max size | Checks | Stored as |
| --- | --- | --- | --- | --- |
| Track audio | MP3, FLAC, WAV, OGG | 20 MB | Duration 5-1,200 s | Original bytes |
| Album cover | JPEG, PNG, WebP | 5 MB | Min 500x500, ratio 0.9-1.1 | 640x640 WebP |
| Playlist cover | JPEG, PNG, WebP | 5 MB | None | 640x640 WebP |
| Avatar | JPEG, PNG, WebP | 2 MB | None | 256x256 WebP |

Genres (fixed, seeded): Pop, Rock, Hip-Hop, Jazz, Electronic, Dangdut, Indie, Classical, R&B, Lo-fi.

## 9. Emails

| # | Email | Trigger | Recipient | Opt-out |
| --- | --- | --- | --- | --- |
| E1 | Verify your email | Register, resend | User | No |
| E2 | Reset your password | Forgot password | User | No |
| E3 | Release submitted | Submit | Artist | No |
| E4 | Release approved, rejected or taken down | Admin action or artist unpublish | Artist | No |
| E5 | New release from an artist you follow | Release becomes visible | Followers | `newReleases` |
| E6 | Mixtape invite | Invite | Invitee | No |
| E7 | Storage almost full | Usage crosses 90% | Artist | No |
| E8 | Weekly artist report | Monday 08:00 | Artists | `weeklyReport` |
| E9 | Admin daily digest | Daily 07:00 | Admins | No |

## 10. Demo video checklist

Show US-01 to US-12 live with the webcam visible. Explain the guard chain, refresh rotation, upload validation, range streaming, the release state machine, the analytics rollup, one cron job, the email preview in Mailpit, and the `pnpm test:cov` report. Deliverables: source code, unlisted YouTube video, `youtube.link`.
