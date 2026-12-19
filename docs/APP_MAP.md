# Ritmo — Application & Feature File Map (`APP_MAP.md`)

Comprehensive, full-stack map linking every feature and subsystem in **Ritmo** to the exact repository files that implement, configure, render, document, and test it.

**Stack overview**
- **Backend (`backend/`)**: NestJS 11 (Express 5), Prisma 6, PostgreSQL 16 (20 models, 12 enums), Argon2id, JWT + httpOnly refresh cookies, EventEmitter2, `@nestjs/schedule`, Nodemailer, `sharp`, `music-metadata@7.14.0`, Swagger (`/api/docs`).
- **Frontend (`frontend/`)**: React 19, Vite 8, TypeScript (strict), React Router 7, TanStack Query 5, Zustand 5, React Hook Form 7 + Zod 4, Tailwind CSS 4, Three.js r182 + `@react-three/fiber` 9 + `@react-three/drei` 10, `@dnd-kit`, Recharts 3, vendored Liquid Glass refraction, Vitest, Playwright.
- **Infrastructure & Docs**: Docker Compose (`postgres:16-alpine` on `:5433`, `axllent/mailpit` on `:1025`/`:8025`), architectural & planning docs (`docs/`).

> All file paths are relative to the repository root (`finale/`) using forward slashes. Git-ignored runtime directories (`node_modules/`, `dist/`, `backend/.env`, `backend/uploads/`, `backend/demo-files/`, `backend/coverage-e2e/`) are noted only where relevant.

---

## Table of Contents

- [End-to-End Product Features](#end-to-end-product-features)
  - [1. Authentication, Session Security & Account Verification](#1-authentication-session-security--account-verification)
  - [2. User Profile, Settings, Artist Upgrade & Account Deletion](#2-user-profile-settings-artist-upgrade--account-deletion)
  - [3. Music Catalog (Albums, Tracks, Genres, Artists & Cassette Customization)](#3-music-catalog-albums-tracks-genres-artists--cassette-customization)
  - [4. File Uploads, Media Validation & Artist Storage Quotas](#4-file-uploads-media-validation--artist-storage-quotas)
  - [5. Release Lifecycle, Moderation Workflow & Scheduled Publishing](#5-release-lifecycle-moderation-workflow--scheduled-publishing)
  - [6. Audio Streaming, Persistent Player, Tape Deck & Play Counting](#6-audio-streaming-persistent-player-tape-deck--play-counting)
  - [7. Home Discovery, Unified Search, Faceted Filtering & Trending Charts](#7-home-discovery-unified-search-faceted-filtering--trending-charts)
  - [8. Personal Library (Likes, Saved Albums, Follows), Listening History & My Top 5](#8-personal-library-likes-saved-albums-follows-listening-history--my-top-5)
  - [9. Collaborative Mixtapes (Playlists, Drag-and-Drop Reorder, Invites & Roles)](#9-collaborative-mixtapes-playlists-drag-and-drop-reorder-invites--roles)
  - [10. Artist Studio Dashboard & Analytics](#10-artist-studio-dashboard--analytics)
  - [11. Admin Moderation, Content Reporting, User Suspension & Platform Metrics](#11-admin-moderation-content-reporting-user-suspension--platform-metrics)
  - [12. Event-Driven Email Notifications (E1–E9) & Scheduled Cron Jobs](#12-event-driven-email-notifications-e1e9--scheduled-cron-jobs)
- [Platform & Visual Subsystems](#platform--visual-subsystems)
  - [13. 3D Cassette / Tape Deck / Shelf Engine, Procedural GLB Models & 2D Lite Mode](#13-3d-cassette--tape-deck--shelf-engine-procedural-glb-models--2d-lite-mode)
  - [14. Design System, App Shell, Ambient Backdrop & Liquid Glass UI](#14-design-system-app-shell-ambient-backdrop--liquid-glass-ui)
  - [15. Backend Static Developer Console & Email Landing Pages](#15-backend-static-developer-console--email-landing-pages)
- [Core Plumbing, Database, Testing Infrastructure, Tooling & Docs](#core-plumbing-database-testing-infrastructure-tooling--docs)
  - [16. Backend Core, Common Utilities, Prisma, Health & Test Harness](#16-backend-core-common-utilities-prisma-health--test-harness)
  - [17. Frontend Core, API Foundation, Shared Utilities & Test Harness](#17-frontend-core-api-foundation-shared-utilities--test-harness)
  - [18. Repository Root, Docker & Project Documentation](#18-repository-root-docker--project-documentation)
- [Quick-Lookup Indexes](#quick-lookup-indexes)
  - [Frontend Route Table](#frontend-route-table)
  - [Backend REST API Route Table](#backend-rest-api-route-table)

---

## End-to-End Product Features

### 1. Authentication, Session Security & Account Verification

**Scope & Key Rules**
- `argon2id` password hashing; 15-minute JWT access token held strictly in memory (never `localStorage`).
- 7-day rotating `httpOnly`, `SameSite=Strict`, `Path=/api/auth` refresh cookie (`ritmo_rt`); reuse of a revoked token revokes the entire `familyId`.
- DB-backed global `JwtAuthGuard` and `RolesGuard` so role changes and suspensions take effect immediately on the next request.
- Per-account brute-force lockout: 5 failed login attempts within 15 minutes lock the account for 15 minutes (`429`).
- Email verification (`VERIFY_EMAIL`, 24h) and non-enumerating password reset (`RESET_PASSWORD`, 1h); password reset clears lockout and revokes all active refresh tokens.

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `User`, `ArtistProfile` (created on signup when `artistName` is provided), `RefreshToken`, `EmailToken`.
- Enums: `Role` (`LISTENER | ARTIST | ADMIN`), `EmailTokenType` (`VERIFY_EMAIL | RESET_PASSWORD`).

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/auth/auth.module.ts` | Registers `AuthController` and `AuthService`. |
| `backend/src/auth/auth.controller.ts` | `@Controller('auth')` endpoints: `POST /api/auth/register` (`@Public()`, 201), `POST /api/auth/login` (`@Public()`, `@Throttle(10/min)`, 200, sets `ritmo_rt`), `POST /api/auth/refresh` (`@Public()`, 200, rotates `ritmo_rt`), `POST /api/auth/logout` (`@Public()`, 204, clears `ritmo_rt`), `GET /api/auth/me` (Auth, 200), `POST /api/auth/verify-email` (`@Public()`, 200), `POST /api/auth/resend-verification` (Auth, 202), `POST /api/auth/forgot-password` (`@Public()`, `@Throttle(10/min)`, 202), `POST /api/auth/reset-password` (`@Public()`, 200). |
| `backend/src/auth/auth.service.ts` | Core auth logic: registration (optional `ArtistProfile`), login + lockout tracking, suspension checks (403), refresh rotation & token-family reuse revocation, logout, email verification token consumption, password reset (revokes all refresh tokens). Emits `auth.verify_email` and `auth.password_reset`. |
| `backend/src/auth/crypto.ts` | `hashPassword`, `verifyPassword` (`@node-rs/argon2`), `newRawToken` (32-byte base64url), `sha256`. |
| `backend/src/auth/dto/register.dto.ts` | `RegisterDto` (`email`, `username` 3–20 `[a-zA-Z0-9_]`, `displayName` 1–50, `password`, optional `artistName` 2–60). |
| `backend/src/auth/dto/login.dto.ts` | `LoginDto` (`email`, `password`). |
| `backend/src/auth/dto/token.dto.ts` | `VerifyEmailDto`, `ForgotPasswordDto`, `ResetPasswordDto`. |
| `backend/src/auth/dto/password.ts` | `@StrongPassword()` validator (8–64 chars, upper, lower, digit, symbol). |
| `backend/src/common/guards/jwt-auth.guard.ts` | Global Bearer JWT guard; loads `User` + `ArtistProfile` on every request; blocks suspended users (403); on `@Public()` routes leaves `req.user` undefined if token missing/invalid/suspended. Exports `AuthUser`. |
| `backend/src/common/guards/roles.guard.ts` | Global `@Roles(...)` enforcement (401 unauthenticated, 403 wrong role). |
| `backend/src/common/decorators/public.decorator.ts` | `@Public()` metadata decorator (`IS_PUBLIC_KEY`). |
| `backend/src/common/decorators/roles.decorator.ts` | `@Roles(...Role[])` metadata decorator (`ROLES_KEY`). |
| `backend/src/common/decorators/current-user.decorator.ts` | `@CurrentUser()` param decorator returning `AuthUser \| undefined`. |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/features/auth/LoginPage.tsx` | Route `/login`. Email/password form (`loginSchema`), calls `authApi.login`, sets session in `useAuthStore`, redirects via `safeNext`. |
| `frontend/src/features/auth/RegisterPage.tsx` | Route `/register`. Registration form (`registerSchema`, optional `artistName`), calls `authApi.register`, displays check-email confirmation (no auto-login). |
| `frontend/src/features/auth/VerifyEmailPage.tsx` | Route `/verify-email?token=`. Calls `authApi.verifyEmail(token)` via `useQuery` (`queryKeys.verifyEmail`); refreshes `authApi.me()` if already logged in. |
| `frontend/src/features/auth/ForgotPasswordPage.tsx` | Route `/forgot-password`. Calls `authApi.forgotPassword(email)` (`forgotPasswordSchema`), renders non-enumerating confirmation. |
| `frontend/src/features/auth/ResetPasswordPage.tsx` | Route `/reset-password?token=`. Calls `authApi.resetPassword` (`resetPasswordSchema`), clears local auth session on success. |
| `frontend/src/features/auth/useLogout.ts` | Calls `authApi.logout()`, navigates to `/` with `flushSync: true` before clearing `useAuthStore` and `queryClient` to avoid guarded-route redirect to `/login`. |
| `frontend/src/features/auth/useRequireLogin.ts` | Wraps action callbacks to redirect anonymous visitors to `/login?next=<current>` instead of firing authenticated mutations. |
| `frontend/src/components/layout/AuthLayout.tsx` | Centered auth card shell with `AppBackdrop` and slowly swaying 3D/2D `<Tape autoRotate />` on large viewports. |
| `frontend/src/components/RequireAuth.tsx` | Route guards `RequireAuth` (redirects to `/login?next=...`) and `RequireRole` (renders "Not allowed" when role mismatch). |
| `frontend/src/components/Splash.tsx` | Full-screen "Loading tape…" splash shown during startup `refreshSession()`. |
| `frontend/src/stores/auth.ts` | `useAuthStore`: in-memory `status` (`loading \| authenticated \| anonymous`), `user: Me \| null`, `accessToken: string \| null`. |
| `frontend/src/api/endpoints/auth.ts` | `authApi`: `register`, `login`, `logout`, `me`, `verifyEmail`, `resendVerification`, `forgotPassword`, `resetPassword` (passes `{ refresh: false }` on credential calls). |
| `frontend/src/api/client.ts` | Fetch wrapper with Bearer injection, single-flight 401 refresh (`POST /auth/refresh`), single retry, and `onSessionExpired` handler. |
| `frontend/src/lib/safeNext.ts` | Sanitizes `?next=` redirect targets to same-site relative paths only (blocks `//`, `/\`, external URLs). |
| `frontend/src/lib/schemas.ts` | `passwordRule`, `loginSchema`, `registerSchema`, `forgotPasswordSchema`, `resetPasswordSchema` (mirrors backend DTO rules). |

**Tests**
- Backend E2E: `backend/test/auth.e2e-spec.ts` (register, HTML sanitization preservation, lockout, suspension, refresh rotation & family reuse revocation, logout, email verification, password reset).
- Frontend Vitest: `frontend/src/features/auth/useLogout.test.tsx`, `frontend/src/api/client.test.ts`, `frontend/src/lib/safeNext.test.ts`, `frontend/src/lib/schemas.test.ts`.

---

### 2. User Profile, Settings, Artist Upgrade & Account Deletion

**Scope & Key Rules**
- Users update `displayName`, `bio`, and `emailPrefs` (`newReleases`, `weeklyReport`), and upload a 256×256 WebP avatar (max 2 MB, excluded from artist storage quota).
- `LISTENER` users can upgrade to `ARTIST` with a unique case-insensitive `artistName` (admins receive `403`).
- Account deletion requires the current password (`403` if wrong), anonymizes the user's `Play` rows (`userId: null`, `listenerKey: deleted:<uuid>`), deletes artist albums/tracks, removes owned `FileAsset` rows and disk files post-commit, and clears `ritmo_rt`.

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `User`, `ArtistProfile`, `FileAsset`, `Play`, `Album`.
- Enums: `Role`, `FileKind` (`AVATAR`).

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/users/users.module.ts` | Imports `FilesModule`; wires `UsersController` and `UsersService`. |
| `backend/src/users/users.controller.ts` | `@Controller('me')` endpoints: `PATCH /api/me` (Auth, 200), `DELETE /api/me` (Auth, 204, clears `ritmo_rt`), `POST /api/me/avatar` (Auth, multipart `file` max 2 MB, 201), `POST /api/me/artist-profile` (`@Roles('LISTENER', 'ARTIST')`, 201). |
| `backend/src/users/users.service.ts` | Updates profile/email preferences, processes/replaces avatars via `MediaService` + `StorageService`, upgrades listeners to artists, performs password-confirmed account deletion & play anonymization. |
| `backend/src/users/users.mapper.ts` | Response types & mappers: `UserRef`, `Me`, `toUserRef`, `toMe`. |
| `backend/src/users/artist-profile.ts` | Shared helpers `assertArtistNameFree` (case-insensitive check) and `uniqueArtistSlug`. |
| `backend/src/users/dto/me.dto.ts` | `EmailPrefsDto`, `UpdateMeDto`, `CreateArtistProfileDto`, `DeleteAccountDto`. |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/features/settings/SettingsPage.tsx` | Route `/settings` (`RequireAuth`). Sections: `VerifyNotice` (resend verification), `ProfileSection` (`profileSchema` + `AvatarUpload`), `EmailPrefsSection` (auto-saving toggles), `DisplaySection` (Lite mode toggle), `BecomeArtistSection` (`artistNameSchema` → `/studio`), `DangerSection` (password-confirmed delete account → `/` + clear session). |
| `frontend/src/api/endpoints/me.ts` | `meApi`: `update` (`PATCH /me`), `uploadAvatar` (`POST /me/avatar`), `becomeArtist` (`POST /me/artist-profile`), `deleteAccount` (`DELETE /me`), plus library/history/top methods (see Feature 8). |
| `frontend/src/stores/lite.ts` | Persisted Lite mode preference (`localStorage['ritmo.lite']`) toggled in `DisplaySection`. |
| `frontend/src/lib/schemas.ts` | `profileSchema`, `artistNameSchema`. |

**Tests**
- Backend E2E: `backend/test/catalog.e2e-spec.ts` (profile update & artist upgrade), `backend/test/uploads.e2e-spec.ts` (avatar upload & replacement), `backend/test/library.e2e-spec.ts` (account deletion, listener play anonymization vs artist file cleanup).

---

### 3. Music Catalog (Albums, Tracks, Genres, Artists & Cassette Customization)

**Scope & Key Rules**
- Albums carry cassette visual customization (`cassetteColor` `#RRGGBB`, `cassetteStyle`: `CLASSIC | CHROME | METAL | CLEAR`) with default colors by `AlbumType` (`SINGLE`: `#E4572E`, `EP`: `#2E86AB`, `ALBUM`: `#F2C14E`).
- Tracks receive immutable sequential catalogue codes (`RTM-YYYY-NNNNNN`) via atomic `CodeCounter` upsert and support up to 5 featured artists (excluding own artist).
- Public visibility (`publicAlbumWhere`, `publicTrackWhere`) requires `PUBLISHED`, `publishedAt != null`, `deletedAt == null`, `hidden == false`, and `audioId != null`. Owners and admins see privileged fields (`status`, `hidden`, `hasAudio`, `rightsConfirmedAt`, `deletedAt`).
- Status-based edit matrix (`edit-rules.ts`): metadata/track edits allowed in `DRAFT | PUBLISHED | REJECTED`; structural changes (cover, add/delete/reorder track, replace audio) only in `DRAFT`; `PENDING_REVIEW` and `TAKEN_DOWN` are locked (`409`).

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `Album`, `Track`, `TrackArtist`, `Genre`, `ArtistProfile`, `FileAsset`, `ReleaseStatusLog`, `CodeCounter`, `AlbumSave`, `Follow`.
- Enums: `AlbumType` (`SINGLE | EP | ALBUM`), `ReleaseStatus`, `CassetteStyle` (`CLASSIC | CHROME | METAL | CLEAR`), `FileKind` (`AUDIO | COVER`).

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/catalog/catalog.module.ts` | Imports `FilesModule`; exports `AlbumsService` and `TracksService`. |
| `backend/src/catalog/albums.controller.ts` | `GET /api/me/albums` (`@Roles('ARTIST')`), `POST /api/albums` (`@Roles('ARTIST')`, 201), `GET /api/albums/:id` (`@Public()`), `PATCH /api/albums/:id` (`@Roles('ARTIST')`), `DELETE /api/albums/:id` (`@Roles('ARTIST')`, 204), `POST /api/albums/:id/cover` (`@Roles('ARTIST')`, multipart `file` max 5 MB, 201). |
| `backend/src/catalog/albums.service.ts` | Album CRUD, initial `ReleaseStatusLog` creation, per-artist unique slug generation, edit/delete rule enforcement, hard vs soft delete, 640×640 WebP cover upload with quota tracking. |
| `backend/src/catalog/tracks.controller.ts` | `POST /api/albums/:id/tracks` (`@Roles('ARTIST')`, 201), `POST /api/albums/:id/tracks/bulk` (`@Roles('ARTIST')`, 1–10 files, 201), `GET /api/tracks/:id` (`@Public()`), `PATCH /api/tracks/:id` (`@Roles('ARTIST')`), `PUT /api/tracks/:id/audio` (`@Roles('ARTIST')`), `PATCH /api/tracks/:id/visibility` (`@Roles('ARTIST')`), `DELETE /api/tracks/:id` (`@Roles('ARTIST')`, 204). |
| `backend/src/catalog/tracks.service.ts` | Single & sequential bulk track upload (partial success kept on mid-batch error), `RTM-YYYY-NNNNNN` code generation, metadata & featured artist updates, audio replacement with quota delta, visibility toggle, delete (leaves `trackNumber` gaps). |
| `backend/src/catalog/artists.controller.ts` | `GET /api/genres` (`@Public()`), `GET /api/artists/:slug` (`@Public()`). |
| `backend/src/catalog/artists.service.ts` | Returns fixed genre list and artist profile with public albums, top 5 public tracks by `playCount`, and viewer `following` state. |
| `backend/src/catalog/catalog.mapper.ts` | Prisma includes and mappers for `ArtistRef`, `Genre`, `Cassette`, `TrackInAlbum`, `TrackSummary`, `TrackDetail`, `AlbumSummary`, `AlbumDetail`, `ArtistSummary`, `ArtistDetail`. |
| `backend/src/catalog/edit-rules.ts` | Status-based edit permissions matrix and `deleteModeFor()` (`hard \| soft \| forbid`). |
| `backend/src/catalog/visibility.ts` | `publicAlbumWhere`, `publicTrackWhere`, `isAlbumPublic`, `isTrackPublic`, `isPrivileged`. |
| `backend/src/catalog/upload-utils.ts` | `requireFile()`, `safeOriginalName()` (UTF-8 decode from Multer latin1 + `cleanText`), `titleFromFileName()`. |
| `backend/src/catalog/dto/album.dto.ts` | `CreateAlbumDto`, `UpdateAlbumDto`, `MyAlbumsQueryDto`. |
| `backend/src/catalog/dto/track.dto.ts` | `CreateTrackDto` (multipart boolean transform), `UpdateTrackDto`, `TrackVisibilityDto`. |
| `backend/src/common/constants/genres.ts` | 10 seeded genres (ids 1–10: Pop, Rock, Hip-Hop, Jazz, Electronic, Dangdut, Indie, Classical, R&B, Lo-fi). |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/features/album/AlbumPage.tsx` | Route `/album/:id`. Displays interactive 3D/2D `<Tape hoverTilt dragRotate spinning />`, sets ambient tint via `usePageTape(album.cassette.color)`, Play all, Save album (`libraryApi.saveAlbum`), Report (`ReportDialog`), `<AdminAlbumActions />`, and `<TrackList numbering="trackNumber" />`. |
| `frontend/src/features/artist/ArtistPage.tsx` | Route `/artist/:slug`. Avatar, follower count, `FollowButton` (`libraryApi.followArtist`), bio, top 5 tracks (`TrackList`), discography (`CardGrid` of `AlbumCard`). |
| `frontend/src/features/studio/AlbumsListPage.tsx` | Route `/studio/albums` (lazy). Status-filtered paginated release list + `CreateAlbumDialog` (`studioApi.createAlbum`). |
| `frontend/src/features/studio/AlbumEditorPage.tsx` | Route `/studio/albums/:id` (lazy). Combines status banners, `StatusActions`, `CoverUpload`, `<AlbumForm />`, `<TracksSection />`, and `<StatusTimeline />`. |
| `frontend/src/features/studio/AlbumForm.tsx` | Album metadata & live 3D/2D cassette designer (`albumSchema`, `Tape`, `TapeColorPicker`, `TapeStylePicker`, debounced label title). Submits only `dirtyFields` on edit and respects `canChange()`. |
| `frontend/src/features/studio/TracksSection.tsx` | Manage album tracks: reorder up/down (`swapTracks`), edit (`TrackEditDialog`), hide/unhide (`studioApi.setHidden`), replace audio (`studioApi.replaceAudio`), delete (`studioApi.deleteTrack`), single-track upload, bulk `<UploadDropzone />` (up to 10 files) with progress bar. |
| `frontend/src/features/studio/TrackEditDialog.tsx` | Modal fetching `catalogApi.track` to edit title, explicit flag, lyrics (`trackSchema`), and featured artists (`FeaturedPicker`) via `studioApi.updateTrack`. |
| `frontend/src/features/studio/FeaturedPicker.tsx` | Typeahead artist search (`browseApi.search('artists')`) picking up to 5 featured artists (excluding own artist). |
| `frontend/src/features/studio/UploadDropzone.tsx` | Drag-and-drop audio upload zone with `FilePicker` fallback and client-side validation. |
| `frontend/src/features/studio/editRules.ts` | Client mirror of backend release edit matrix: `canChange`, `ownerAction`, `STATUS_LABEL`. |
| `frontend/src/features/studio/moveTrack.ts` | `swapTracks()` performing a spare-slot (`max + 1`) 3-step `PATCH /tracks/:id` swap to avoid `[albumId, trackNumber]` unique collisions. |
| `frontend/src/components/TapeColorPicker.tsx` | 8 preset cassette shell color swatches + native `<input type="color">` custom picker. |
| `frontend/src/components/TapeStylePicker.tsx` | 4 radio cards (`CLASSIC`, `CHROME`, `METAL`, `CLEAR`). |
| `frontend/src/components/Cards.tsx` | `AlbumCard`, `ArtistCard`, `PlaylistCard`, `Avatar`, `CardGrid`. |
| `frontend/src/features/player/toTrackSummary.ts` | Adapts `AlbumDetail` + `TrackInAlbum` into `TrackSummary` for playback. |
| `frontend/src/api/endpoints/catalog.ts` | `catalogApi`: `genres`, `artist`, `album`, `track`. |
| `frontend/src/api/endpoints/studio.ts` | `studioApi`: `myAlbums`, `createAlbum`, `updateAlbum`, `deleteAlbum`, `uploadCover`, `uploadTrack`, `uploadTracks`, `updateTrack`, `replaceAudio`, `setHidden`, `deleteTrack`, plus release actions. |
| `frontend/src/lib/schemas.ts` | `albumSchema`, `trackSchema`. |

**Tests**
- Backend E2E: `backend/test/catalog.e2e-spec.ts`, `backend/test/uploads.e2e-spec.ts`.
- Frontend Vitest: `frontend/src/features/studio/AlbumForm.test.tsx`, `frontend/src/features/studio/editRules.test.ts`, `frontend/src/features/studio/moveTrack.test.ts`, `frontend/src/components/TapeColorPicker.test.tsx`, `frontend/src/components/TapeStylePicker.test.tsx`.

---

### 4. File Uploads, Media Validation & Artist Storage Quotas

**Scope & Key Rules**
- Magic-byte inspection (never trusts file extensions or client MIME headers): images (`jpeg`, `png`, `webp`), audio (`wav`, `flac`, `ogg`, `mp3`).
- Size limits: audio `20 MB` (5s–20m duration), album/playlist cover `5 MB` (min `500×500`, aspect ratio `0.9–1.1`, re-encoded to `640×640` WebP q85 with EXIF stripped), avatar `2 MB` (re-encoded to `256×256` WebP q85).
- UUID filenames on disk under `<UPLOAD_DIR>/{audio,images}`; audio is never served statically; transactional `writeThen` deletes written files on DB error.
- 500 MB (`524,288,000` bytes) per-artist quota covering album audio and covers only (avatars and playlist covers excluded). Atomic conditional `updateMany` prevents parallel-upload races; emits `storage.threshold_crossed` once at `>= 90%` and re-arms below `90%`.

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `FileAsset`, `ArtistProfile` (`storageUsedBytes`, `storageQuotaBytes`, `quotaWarnedAt`).
- Enums: `FileKind` (`AUDIO | COVER | AVATAR | PLAYLIST_COVER`).

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/files/files.module.ts` | Exports `StorageService`, `MediaService`, `QuotaService`. |
| `backend/src/files/storage.service.ts` | Manages `<UPLOAD_DIR>/{audio,images}` (`onModuleInit` mkdirs, `write`, `writeThen` write-or-rollback-unlink, `remove`, `absolute`). |
| `backend/src/files/media.service.ts` | `processImage(buffer, { size, minSize? })` (`sharp` validation, EXIF `.rotate()`, resize, WebP re-encode) and `probeAudio(buffer)` (`music-metadata` duration check `5..1200`s). |
| `backend/src/files/quota.service.ts` | `assertFits`, atomic `reserve`, `release` (`GREATEST(..., 0)`), `afterChange` (emits `storage.threshold_crossed` at 90% and re-arms below). |
| `backend/src/common/files/detect-file-type.ts` | Magic-number detector, `IMAGE_TYPES`, `AUDIO_TYPES`, `AUDIO_MIME`, `LIMITS` (`audio: 20 MB`, `cover: 5 MB`, `avatar: 2 MB`). |
| `backend/src/common/mappers/urls.ts` | `imageUrl(asset)` → `'/uploads/' + asset.storedPath` or `null`. |
| `backend/src/common/decorators/api-file.decorator.ts` | `@ApiFile('file' \| 'files', extra)` Swagger multipart schema helper. |
| `backend/src/catalog/upload-utils.ts` | `requireFile()`, `safeOriginalName()`, `titleFromFileName()`. |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/api/upload.ts` | XHR multipart uploader (`POST`/`PUT /api<path>`) with live `onprogress` (0..1), `withRefresh` 401 retry, and `fileForm()`. |
| `frontend/src/lib/uploadLimits.ts` | Client-side validation constants (`IMAGE_TYPES`, `AVATAR_MAX_BYTES`, `COVER_MAX_BYTES`, `AUDIO_TYPES`, `AUDIO_MAX_BYTES`, `BULK_MAX_FILES = 10`), `fileProblem()`, `checkFiles()`. |
| `frontend/src/lib/pickFiles.ts` | Runs `checkFiles()`, toasts errors, passes valid files to callback. |
| `frontend/src/components/FilePicker.tsx` | Hidden `<input type="file">` button using `pickFiles` + `ProgressBar`. |
| `frontend/src/features/studio/UploadDropzone.tsx` | Drag-and-drop bulk audio upload zone with `FilePicker` fallback. |
| `frontend/src/features/studio/TapeCounter.tsx` | Mechanical 3-digit rolling CSS counter (`role="meter"`) displaying storage usage percentage. |

**Tests**
- Backend E2E: `backend/test/files.e2e-spec.ts` (file detection, `MediaService`, `StorageService`, `imageUrl`, `QuotaService` warning & re-arm), `backend/test/uploads.e2e-spec.ts` (multipart endpoints, quota enforcement, disk cleanup, no `storedPath` leak).
- Frontend Vitest: `frontend/src/api/upload.test.ts`, `frontend/src/lib/uploadLimits.test.ts`, `frontend/src/components/FilePicker.test.tsx`, `frontend/src/features/studio/TapeCounter.test.tsx`.

---

### 5. Release Lifecycle, Moderation Workflow & Scheduled Publishing

**Scope & Key Rules**
- State machine (`release-rules.ts`):
  - `DRAFT → PENDING_REVIEW` (Owner; requires verified email, `confirmRights: true`, cover, ≥1 track, audio on every track — else `422` problem list).
  - `PENDING_REVIEW → PUBLISHED | REJECTED` (Admin; reject requires 10–500 char reason).
  - `REJECTED → DRAFT` (Owner reopen).
  - `PUBLISHED → TAKEN_DOWN` (Owner unpublish or Admin takedown with 10–500 char reason).
  - `TAKEN_DOWN` is terminal (can only be soft-deleted by owner).
- Future-dated approvals leave `publishedAt = null` until `ReleasePublisherJob` runs at `00:00 Asia/Jakarta` and publishes due releases. Every transition records a `ReleaseStatusLog` entry.

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `Album`, `Track`, `ReleaseStatusLog`.
- Enums: `ReleaseStatus` (`DRAFT | PENDING_REVIEW | PUBLISHED | REJECTED | TAKEN_DOWN`).

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/releases/releases.module.ts` | Exports `ReleasesService` (used by `ReleasePublisherJob`). |
| `backend/src/releases/releases.controller.ts` | Owner routes: `POST /api/albums/:id/submit`, `POST /api/albums/:id/reopen`, `POST /api/albums/:id/unpublish` (`@Roles('ARTIST')`), `GET /api/albums/:id/status-log` (`@Roles('ARTIST', 'ADMIN')`). Admin routes (`@Roles('ADMIN')`): `GET /api/admin/releases` (filter `status`, `genreId`, `from`/`to`, oldest `submittedAt` first), `POST /api/admin/releases/:id/approve`, `POST /api/admin/releases/:id/reject`, `POST /api/admin/releases/:id/takedown`. |
| `backend/src/releases/releases.service.ts` | Enforces transition matrix, submission readiness checklist (422), rights confirmation, audit log writes, immediate vs scheduled publishing, and `publishDue(now)` for cron. Emits `release.submitted`, `release.status_changed`, `release.published`. |
| `backend/src/releases/release-rules.ts` | State machine allowed transitions and actor matrix (`OWNER` / `ADMIN`). |
| `backend/src/releases/dto/release.dto.ts` | `SubmitAlbumDto`, `ReasonDto` (10–500 chars), `ReviewQueueQueryDto`. |
| `backend/src/jobs/release-publisher.job.ts` | `@Cron('0 0 * * *', { timeZone: 'Asia/Jakarta' })` calling `ReleasesService.publishDue()`. |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/features/studio/AlbumEditorPage.tsx` | Displays status banners (rejection reason, takedown, pending review lock) and Submit (with rights checkbox), Reopen, Unpublish, Delete dialogs. |
| `frontend/src/features/studio/StatusTimeline.tsx` | Reverse-chronological `ReleaseStatusLog` audit timeline (actor or "Scheduled job", timestamp, reason). |
| `frontend/src/features/studio/StudioLayout.tsx` | Exports `StatusBadge` used across studio and admin views. |
| `frontend/src/features/studio/editRules.ts` | `canChange`, `ownerAction`, `STATUS_LABEL`. |
| `frontend/src/features/admin/ReviewQueuePage.tsx` | Route `/admin/releases` (lazy). URL-synced status/genre/date filtered review queue with Approve, Reject, and Take down actions. |
| `frontend/src/features/admin/AdminAlbumActions.tsx` | Admin Approve / Reject / Take down buttons embedded inside `AlbumPage`. |
| `frontend/src/features/admin/ReasonDialog.tsx` | Shared reject/takedown reason modal (`reasonSchema`, 10–500 chars). |
| `frontend/src/api/endpoints/studio.ts` | `submit`, `reopen`, `unpublish`, `statusLog`. |
| `frontend/src/api/endpoints/admin.ts` | `releases`, `approve`, `reject`, `takedown`. |

**Tests**
- Backend E2E: `backend/test/releases.e2e-spec.ts` (validation 422, locks, queue filters, state machine, illegal 409s, scheduled publishing via `ReleasePublisherJob`, status log), `backend/test/flows.e2e-spec.ts` (Flow 1 end-to-end release lifecycle).
- Frontend Vitest: `frontend/src/features/studio/editRules.test.ts`.

---

### 6. Audio Streaming, Persistent Player, Tape Deck & Play Counting

**Scope & Key Rules**
- Audio is never served statically. `GET /api/tracks/:id/stream-url` returns a track-bound JWT (`JWT_STREAM_SECRET`, default TTL `7200s`) for authenticated users or a tokenless preview URL for guests.
- `GET /api/tracks/:id/stream?token=...` supports HTTP `Range` (`200`, `206`, `416`, `Accept-Ranges: bytes`, `Cache-Control: private, no-store`). Guests are byte-capped to `floor(size * 30 / durationSec)` when `durationSec > 30`.
- `POST /api/tracks/:id/plays` counts a play only when `listenedSec >= min(30, durationSec)` (rejects `listenedSec > durationSec + 2`), deduplicated per `listenerKey` (`u:<userId>` or daily-salted SHA256 IP `g:<hash>`) within 30s. Atomically inserts `Play`, increments `Track.playCount`, and upserts `TrackDailyStat`.
- Client uses a single persistent `HTMLAudioElement` (`playerAudio`), reversible Fisher-Yates shuffle, repeat (`off | all | one`), single auto-retry on expired stream token, Media Session OS keys, keyboard shortcuts, and optional Web Audio stereo VU metering for the 3D tape deck.

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `Track`, `Album`, `FileAsset`, `User`, `Play`, `TrackDailyStat`.

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/stream/stream.module.ts` | Imports `FilesModule`; wires `StreamController` and `StreamService`. |
| `backend/src/stream/stream.controller.ts` | `@Controller('tracks')` `@Public()` routes: `GET /api/tracks/:id/stream-url` (200), `GET /api/tracks/:id/stream` (200/206/416 byte streaming), `POST /api/tracks/:id/plays` (200 `{ counted }`). |
| `backend/src/stream/stream.service.ts` | Signs/verifies stream JWT (`sub`, `tid`), checks track visibility & user suspension, computes guest 30s byte cap, streams byte ranges, records deduplicated plays & daily rollups. |
| `backend/src/stream/range.ts` | `parseRange()` supporting `bytes=start-end`, `bytes=start-`, and `bytes=-N`. |
| `backend/src/stream/dto/play.dto.ts` | `ReportPlayDto` (`listenedSec` int `0..7200`). |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/stores/player.ts` | Singleton `playerAudio = new Audio()`, `playerStore`, and `usePlayer` hook wired to `streamApi.streamUrl` & `streamApi.reportPlay`; persists volume in `localStorage['ritmo.volume']` (default `0.8`). |
| `frontend/src/features/player/engine.ts` | Pure Zustand store factory `createPlayer(deps)`: queue, `original` order (reversible shuffle), repeat modes, `playList`, `toggle`, `stop` (eject), `seek`, `next`, `previous` (restarts after 3s), `jumpTo`, `playNext`, `addToQueue`, `remove`, `setVolume`, `toggleMute`, guest 30s cutoff, expired-token refresh retry, `loadId` race guard. |
| `frontend/src/features/player/playReporter.ts` | `PlayReporter` (`COUNT_THRESHOLD_SEC = 30`): accumulates genuine playback steps (`< 1.5s` deltas), ignores seeks, fires `reportPlay` once per playback start. |
| `frontend/src/features/player/PlayerBar.tsx` | Sticky bottom footer bar: `NowPlaying`, `Controls`, `Progress` (seek slider + guest preview login CTA), `DeckToggle` (opens `DeckPanel` & starts `startVuMeter`), queue drawer toggle, `VolumeControl`; activates `usePlayerShortcuts` and `useMediaSession`. |
| `frontend/src/features/player/DeckPanel.tsx` | Overlay panel over `<main>` when `ui.deckOpen` is true. Renders lazy 3D `<DeckView />` or 2D `<Deck2D />` in Lite mode; Esc closes and restores focus to `#deck-toggle`; includes Stop/eject DOM button. |
| `frontend/src/features/player/Deck2D.tsx` | Lite-mode 2D tape deck faceplate showing `<CassetteCard2D />` in bay, resting VU meters, and decorative transport keys. |
| `frontend/src/features/player/Queue.tsx` | Floating `glass-float` queue drawer (`jumpTo`, `remove`). |
| `frontend/src/features/player/TrackList.tsx` | Reusable track table (Home, Search, Album, Artist, Library) with batched likes (`useLikedIds`/`useToggleLike`), explicit badge, unavailable dimming, and `<details>` menu (`Play next`, `Add to queue`, `Add to mixtape…`, `Report`). |
| `frontend/src/features/player/toTrackSummary.ts` | Converts `AlbumDetail + TrackInAlbum` into `TrackSummary`. |
| `frontend/src/features/player/useMediaSession.ts` | Syncs metadata & artwork to `navigator.mediaSession` and binds OS media keys. |
| `frontend/src/features/player/usePlayerShortcuts.ts` | Keyboard shortcuts outside inputs: `Space` play/pause, `←`/`→` ±5s seek, `Shift+←`/`Shift+→` prev/next, `M` mute. |
| `frontend/src/features/player/vuMeter.ts` | `startVuMeter(audio)` & `readLevels()`: lazy Web Audio `ChannelSplitterNode(2)` + dual `AnalyserNode` stereo RMS reader driving 3D VU needles. |
| `frontend/src/api/endpoints/stream.ts` | `streamApi`: `streamUrl`, `reportPlay`. |
| `frontend/src/three/Deck3D.tsx` | 3D tape deck controller (door `Lid`, cassette lift, clickable transport buttons, backlit VU needles). |
| `frontend/src/three/DeckView.tsx` | Lazy drei `<View>` wrapper for `<Deck3D />`. |
| `frontend/src/three/models/deck.ts` | Preloads `/models/deck.glb` and validates deck nodes/buttons (`DECK_BUTTONS`, `useDeckNodes`). |

**Tests**
- Backend E2E: `backend/test/stream.e2e-spec.ts` (signed vs preview URLs, 200/206/416, guest 30s byte cap, token tampering/mismatch/suspension, play counting & daily rollups).
- Frontend Vitest: `frontend/src/features/player/engine.test.ts`, `frontend/src/features/player/playReporter.test.ts`, `frontend/src/features/player/DeckPanel.test.tsx`, `frontend/src/features/player/TrackList.test.tsx`.
- Playwright E2E: `frontend/tests/smoke.spec.ts` (plays 3s full stream verifying non-preview), `frontend/tests/layout.spec.ts` (phone `DeckPanel` + `PlayerBar` grid check).

---

### 7. Home Discovery, Unified Search, Faceted Filtering & Trending Charts

**Scope & Key Rules**
- `GET /api/search?type=all` returns top 5 results per entity (`tracks`, `albums`, `artists`, `playlists`); typed queries return paginated results (`page`, `limit 1..50`).
- Faceted filters on tracks: repeatable `genreId`, `yearFrom`/`yearTo`, `minDuration`/`maxDuration`, `explicit`, `albumType`. Per-type sorts: tracks (`popularity | newest | title | duration`), albums (`popularity | newest | title`), artists (`followers | name`), playlists (`newest | title`).
- Curated feeds: *New Releases* ordered by `publishedAt desc`, 7-day *Trending* ranked by `TrackDailyStat` sums over the last 7 `Asia/Jakarta` days.

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `Track`, `Album`, `ArtistProfile`, `Playlist`, `TrackDailyStat`, `Genre`.
- Enums: `AlbumType`, `Visibility` (`PUBLIC`).

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/search/search.module.ts` | Wires `SearchController` and `SearchService`. |
| `backend/src/search/search.controller.ts` | `@Public()` routes: `GET /api/search`, `GET /api/browse/new-releases`, `GET /api/browse/trending`. |
| `backend/src/search/search.service.ts` | Case-insensitive multi-entity search, faceted filters, per-type sorting, public visibility enforcement, paginated new releases, 7-day Jakarta trending rollup. |
| `backend/src/search/dto/search.dto.ts` | `SearchQueryDto`, `TrendingQueryDto`. |
| `backend/src/catalog/artists.controller.ts` | `GET /api/genres` (`@Public()`) used by Home chips and Search filter panel. |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/features/home/HomePage.tsx` | Route `/`. Greeting + unverified-email banner, `NewReleases` (`useInfiniteQuery`: page 1 of 12 on 3D `<TapeShelf />`, further pages as `<AlbumCard />` grid), `Trending` (top 20 in `<TrackList showPlays />`), genre chips linking to `/search`. |
| `frontend/src/features/search/SearchPage.tsx` | Route `/search`. URL-synced query input, 5 type tabs (`all`, `tracks`, `albums`, `artists`, `playlists`), sort/order controls, `<FilterPanel />` on `tracks` tab, `AllResults` or `PagedResults` with `<Pagination />`. |
| `frontend/src/features/search/FilterPanel.tsx` | Multi-genre checkboxes, release year range, duration range (minutes → seconds), album type, hide explicit checkbox, Apply / Clear. |
| `frontend/src/features/search/searchParams.ts` | `SEARCH_TYPES`, `SORTS`, `readSearch`, `writeSearch` lossless URL ↔ `SearchParams` serializer. |
| `frontend/src/features/NotFoundPage.tsx` | Route `*`. 404 screen ("Nothing on this side of the tape") with Home link. |
| `frontend/src/api/endpoints/browse.ts` | `toQuery` array serializer and `browseApi`: `search`, `newReleases`, `trending`. |
| `frontend/src/components/Cards.tsx` | `AlbumCard`, `ArtistCard`, `PlaylistCard`, `CardGrid`. |
| `frontend/src/components/TapeShelf.tsx` | 3D/2D shelf rendering page 1 of *New Releases* (max 12 tapes). |
| `frontend/src/components/Pagination.tsx` | Prev/Next page control. |

**Tests**
- Backend E2E: `backend/test/search.e2e-spec.ts`.
- Frontend Vitest: `frontend/src/features/search/searchParams.test.ts`, `frontend/src/components/Pagination.test.tsx`.
- Playwright E2E: `frontend/tests/smoke.spec.ts` (search "Rewind Morning").

---

### 8. Personal Library (Likes, Saved Albums, Follows), Listening History & My Top 5

**Scope & Key Rules**
- Idempotent `PUT`/`DELETE` mutations for track likes, album saves, and artist follows (self-follow returns `409`).
- Public tracks/albums only in collection lists; hidden/taken-down rows are kept in DB and hidden until restored.
- Batched `GET /api/me/likes/tracks/check?ids=...` (1–100 UUIDs) avoids N+1 heart lookups in track lists.
- Listening history supports inclusive `Asia/Jakarta` `from`/`to` dates and `genreId` filters; *My Top 5* aggregates the user's last 30 days of public tracks & artists.

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `TrackLike`, `AlbumSave`, `Follow`, `Play`, `Track`, `Album`, `ArtistProfile`.

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/library/library.module.ts` | Wires `LibraryController` and `LibraryService`. |
| `backend/src/library/library.controller.ts` | `@Controller('me')` Auth routes: `GET /api/me/likes/tracks/check`, `GET /api/me/likes/tracks`, `PUT`/`DELETE /api/me/likes/tracks/:trackId`, `GET /api/me/saved-albums`, `PUT`/`DELETE /api/me/saved-albums/:albumId`, `GET /api/me/following`, `PUT`/`DELETE /api/me/following/:artistId`, `GET /api/me/history`, `GET /api/me/stats/top`. |
| `backend/src/library/library.service.ts` | Idempotent likes/saves/follows, self-follow guard (409), public filtering on lists, Jakarta-date & genre history queries, 30-day Top 5 calculation. |
| `backend/src/library/library.mapper.ts` | `HistoryItem`, `TopStats` response mappers. |
| `backend/src/library/dto/library.dto.ts` | `LikedCheckQueryDto`, `HistoryQueryDto`. |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/features/library/LibraryPage.tsx` | Route `/library` (`RequireAuth`). URL-synced 5-tab view (`liked`, `albums`, `artists`, `mixtapes`, `shared`); saved albums render on `<TapeShelf />` (12/page); `mixtapes` tab includes `+ New mixtape` (`MixtapeFormDialog`). |
| `frontend/src/features/library/HistoryPage.tsx` | Route `/history` (`RequireAuth`). Date range + genre filtered listening history (`meApi.history`, playable inline) and 30-day `TopFive` sidebar (`meApi.top`). |
| `frontend/src/features/library/useLikes.ts` | `useLikedIds(trackIds)` (batched check) and `useToggleLike()` (invalidates `likedIds` and `libraryAll`). |
| `frontend/src/api/endpoints/library.ts` | `libraryApi`: `likeTrack`, `likedIds`, `saveAlbum`, `followArtist`. |
| `frontend/src/api/endpoints/me.ts` | `meApi`: `likedTracks`, `savedAlbums` (limit 12), `following`, `history`, `top`. |
| `frontend/src/components/TapeShelf.tsx` | Renders saved album cassettes in a 2×6 wooden shelf (3D) or `CardGrid` (Lite/phone). |

**Tests**
- Backend E2E: `backend/test/library.e2e-spec.ts` (likes idempotency/check/hidden filtering, saved albums, follows + self-follow 409, history Jakarta date/genre filters, Top 5, account deletion).

---

### 9. Collaborative Mixtapes (Playlists, Drag-and-Drop Reorder, Invites & Roles)

**Scope & Key Rules**
- Playlists support `PUBLIC`, `UNLISTED`, and `PRIVATE` visibility (`PUBLIC` requires verified email, `403`), custom `cassetteColor`, optional 640×640 WebP cover (not counted in artist quota), and `allowDuplicates`.
- Caps: `MAX_ENTRIES = 500` tracks, `MAX_COLLABORATORS = 20` (`PENDING + ACCEPTED`; `DECLINED` frees a seat and may be re-invited).
- Roles: `OWNER` (edit/delete/cover/collaborators/reorder/add/remove), `EDITOR` (add/reorder/remove), `VIEWER` (read private playlist). Non-collaborators/pending invitees receive `404` on private playlists.
- Tracks hidden or taken down after being added stay in the playlist marked `available: false`. Reordering rewrites positions `0..n-1` transactionally.

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `Playlist`, `PlaylistTrack`, `PlaylistCollaborator`, `Track`, `User`, `FileAsset`.
- Enums: `Visibility` (`PUBLIC | PRIVATE | UNLISTED`), `CollabRole` (`EDITOR | VIEWER`), `InviteStatus` (`PENDING | ACCEPTED | DECLINED`), `FileKind` (`PLAYLIST_COVER`).

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/playlists/playlists.module.ts` | Imports `FilesModule`; exports `PlaylistsService` (reused by `AdminModule`). |
| `backend/src/playlists/playlists.controller.ts` | `POST /api/playlists` (Auth, 201), `GET /api/me/playlists` (Auth, `scope=owned\|shared\|all`), `GET /api/playlists/:id` (`@Public()`), `PATCH /api/playlists/:id` (OWNER), `DELETE /api/playlists/:id` (OWNER, 204), `POST /api/playlists/:id/cover` (OWNER, 201), `POST /api/playlists/:id/tracks` (OWNER/EDITOR, 201), `PUT /api/playlists/:id/tracks/order` (OWNER/EDITOR), `DELETE /api/playlists/:id/tracks/:entryId` (OWNER/EDITOR), `POST /api/playlists/:id/collaborators` (OWNER, 201), `PATCH /api/playlists/:id/collaborators/:userId` (OWNER), `DELETE /api/playlists/:id/collaborators/:userId` (OWNER or self, 204), `GET /api/me/invites` (Auth), `POST /api/me/invites/:playlistId/accept` (Auth), `POST /api/me/invites/:playlistId/decline` (Auth, 204). |
| `backend/src/playlists/playlists.service.ts` | Enforces visibility, verified-email rule, 500-entry & 20-collaborator caps, duplicate rule, exact-set reorder transaction, cover upload/cleanup, collaborator lifecycle & invites. Emits `playlist.invited`. |
| `backend/src/playlists/playlists.mapper.ts` | `PlaylistRole`, `PlaylistSummary`, `PlaylistEntry`, `Collaborator`, `PlaylistDetail`, `Invite`. |
| `backend/src/playlists/dto/playlist.dto.ts` | `CreatePlaylistDto`, `UpdatePlaylistDto`, `AddTrackDto`, `ReorderDto`, `InviteDto`, `CollaboratorRoleDto`, `MyPlaylistsQueryDto`. |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/features/mixtapes/MixtapePage.tsx` | Route `/mixtape/:id`. Tints backdrop via `usePageTape(mixtape.cassetteColor)`, renders 3D/2D `<Tape handwritten hoverTilt dragRotate spinning />`, inline edit (`MixtapeForm` with live debounced 3D preview), cover upload, `CollaboratorsDialog`, delete, and report (`ReportDialog`). |
| `frontend/src/features/mixtapes/MixtapeEntries.tsx` | `@dnd-kit/core` + `@dnd-kit/sortable` vertical drag-and-drop track list with keyboard sorting, screen-reader announcements, memoized `EntryCells`, contributor avatar (`addedBy`), play, and remove. |
| `frontend/src/features/mixtapes/MixtapeFormDialog.tsx` | `MixtapeFormDialog` (create modal with live 2D `CassetteCard2D` preview) and shared `MixtapeForm` (`mixtapeSchema`, visibility radios gating `PUBLIC` on `emailVerified`, `TapeColorPicker`, `allowDuplicates`). |
| `frontend/src/features/mixtapes/AddToMixtapeDialog.tsx` | Modal from `TrackList` menu listing owned & shared mixtapes (`playlistsApi.mine('all', 1, 50)`) or chaining into `MixtapeFormDialog`. |
| `frontend/src/features/mixtapes/CollaboratorsDialog.tsx` | Owner UI to invite by username, change role (`EDITOR`/`VIEWER`), and remove collaborators; collaborator view to inspect accepted members and leave. |
| `frontend/src/features/mixtapes/InvitesPage.tsx` | Route `/invites` (`RequireAuth`). Lists pending invites with 2D cassette thumbnails, Accept (navigates to `/mixtape/:id`), and Decline. |
| `frontend/src/features/mixtapes/reorder.ts` | Pure helpers `moveEntry` (renumbers positions via `arrayMove`) and `isCollaborative`. |
| `frontend/src/features/mixtapes/useReorderEntries.ts` | Optimistic reorder mutation guarding against out-of-order responses with rollback + error toast. |
| `frontend/src/api/endpoints/playlists.ts` | `playlistsApi`: `mine`, `get`, `create`, `update`, `remove`, `uploadCover`, `addTrack`, `removeEntry`, `reorder`, `invite`, `changeRole`, `removeCollaborator`, `invites`, `accept`, `decline`. |
| `frontend/src/components/layout/AppLayout.tsx` | `InvitesLink` in sidebar displaying live pending invite count badge. |
| `frontend/src/lib/schemas.ts` | `mixtapeSchema`. |

**Tests**
- Backend E2E: `backend/test/playlists.e2e-spec.ts`, `backend/test/flows.e2e-spec.ts` (Flow 2 collaborative mixtape lifecycle).
- Frontend Vitest: `frontend/src/features/mixtapes/InvitesPage.test.tsx`, `frontend/src/features/mixtapes/MixtapeForm.test.tsx`, `frontend/src/features/mixtapes/reorder.test.ts`, `frontend/src/features/mixtapes/useReorderEntries.test.tsx`.
- Playwright E2E: `frontend/tests/smoke.spec.ts` (create mixtape → add track → verify in library → delete).

---

### 10. Artist Studio Dashboard & Analytics

**Scope & Key Rules**
- Artists scope automatically to their own profile (passing another `artistId` → `403`); Admins must pass `?artistId=` (`400` if omitted, `404` if unknown).
- Period-over-period KPIs (`day` 1d, `week` 7d, `month` 30d) for `plays`, `uniqueListeners`, `newFollowers`, and `newLikes` with % deltas, plus all-time totals and storage quota usage %.
- Zero-filled daily series (default 30d, max 366d, `Asia/Jakarta` calendar days), top tracks (owner view includes hidden tracks), album status breakdown, and automated alerts (`STORAGE` warning ≥90% / critical ≥100%, `PLAY_DROP` ≥10 prev-7d plays dropping <50%, `REJECTED` within last 30d).

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `ArtistProfile`, `TrackDailyStat`, `Play`, `Follow`, `TrackLike`, `Track`, `Album`, `ReleaseStatusLog`.
- Enums: `ReleaseStatus`.

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/analytics/analytics.module.ts` | Exports `AnalyticsService` (reused by `WeeklyReportJob`). |
| `backend/src/analytics/analytics.controller.ts` | `@Controller('artist/analytics')`, `@Roles('ARTIST', 'ADMIN')`: `GET /summary`, `GET /plays`, `GET /followers`, `GET /top-tracks`, `GET /status-breakdown`, `GET /alerts`. |
| `backend/src/analytics/analytics.service.ts` | Period KPI comparisons, zero-filled Jakarta day series, top track ranking, release status counts, `STORAGE`/`PLAY_DROP`/`REJECTED` alert generation. |
| `backend/src/analytics/analytics.mapper.ts` | `Kpi`, `AnalyticsSummary`, `DayValue`, `TopTrack`, `Alert`, `round1`, `toKpi`, `fillDays`. |
| `backend/src/analytics/dto/analytics.dto.ts` | `ArtistScopeDto`, `SummaryQueryDto`, `RangeQueryDto`, `TopTracksQueryDto`. |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/features/studio/StudioLayout.tsx` | Layout for `/studio/*` (`RequireRole(['ARTIST'])`) with sub-nav (`Dashboard`, `Releases`), `<Suspense>`, and `StatusBadge`. |
| `frontend/src/features/studio/AnalyticsPage.tsx` | Route `/studio` (lazy). Period selector (`day \| week \| month`), alert cards, 4 KPI cards with % deltas, totals + `<TapeCounter />` storage meter, range toggle (`7 \| 30 \| 90`d), `DayLineChart`, `TopTracksChart`, `StatusBreakdown`. |
| `frontend/src/features/studio/charts.tsx` | Recharts "Deck display" visualizations (`DayLineChart` glowing cyan `AreaChart`, `TopTracksChart` horizontal `BarChart` with custom segmented LED `VuBar`) wrapped in `ChartFigure` with accessible `<details>` data table. |
| `frontend/src/features/studio/TapeCounter.tsx` | Mechanical 3-digit rolling CSS counter (`role="meter"`, clamps `000–999`). |
| `frontend/src/features/studio/vuSegments.ts` | `segmentColor(share)`: green (≤70%), amber (≤90%), red (>90%). |
| `frontend/src/api/endpoints/analytics.ts` | `analyticsApi`: `summary`, `plays`, `followers`, `topTracks`, `statusBreakdown`, `alerts`. |
| `frontend/src/lazyPages.ts` | Lazy-loads Studio pages to keep Recharts out of the initial bundle. |

**Tests**
- Backend E2E: `backend/test/analytics.e2e-spec.ts`, `backend/test/flows.e2e-spec.ts` (play counting visible in artist analytics).
- Frontend Vitest: `frontend/src/features/studio/AnalyticsPage.test.tsx`, `frontend/src/features/studio/TapeCounter.test.tsx`, `frontend/src/features/studio/vuSegments.test.ts`.
- Playwright E2E: `frontend/tests/smoke.spec.ts` (artist studio dashboard KPIs & charts).

---

### 11. Admin Moderation, Content Reporting, User Suspension & Platform Metrics

**Scope & Key Rules**
- Any authenticated user can report a visible `TRACK`, `ALBUM`, or `PLAYLIST` (`COPYRIGHT | OFFENSIVE | SPAM | OTHER`; non-visible targets return `404`).
- Admins resolve open reports atomically (`DISMISSED | ACTION_TAKEN`; re-resolving returns `409`).
- Admins can search/filter users and suspend/unsuspend them (self-suspension blocked with `409`). Suspending immediately revokes all `RefreshToken`s and blocks all API access via `JwtAuthGuard`.
- Platform stats aggregate `usersByRole`, `albumsByStatus`, `openReports`, and `playsToday` (`Asia/Jakarta`).

**Database Models & Enums (`backend/prisma/schema.prisma`)**
- Models: `Report`, `User`, `RefreshToken`, `Album`, `Track`, `Playlist`, `Play`.
- Enums: `ReportTarget` (`TRACK | ALBUM | PLAYLIST`), `ReportReason` (`COPYRIGHT | OFFENSIVE | SPAM | OTHER`), `ReportStatus` (`OPEN | DISMISSED | ACTION_TAKEN`), `Role`, `ReleaseStatus`.

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/admin/admin.module.ts` | Imports `PlaylistsModule`; registers `AdminController`, `ReportsService`, `AdminUsersService`. |
| `backend/src/admin/admin.controller.ts` | `POST /api/reports` (Auth, 201), plus `@Roles('ADMIN')` routes: `GET /api/admin/reports`, `PATCH /api/admin/reports/:id`, `GET /api/admin/users`, `PATCH /api/admin/users/:id`, `GET /api/admin/stats`. |
| `backend/src/admin/reports.service.ts` | Creates reports (verifies target visibility via `PlaylistsService`/Prisma), lists/filters reports, atomic resolution update (`where status='OPEN'`). |
| `backend/src/admin/admin-users.service.ts` | Lists/filters users, suspends/unsuspends (self-suspend 409, immediate token revocation), computes `PlatformStats`. |
| `backend/src/admin/admin.mapper.ts` | `Report`, `AdminUser`, `PlatformStats` mappers. |
| `backend/src/admin/dto/admin.dto.ts` | `CreateReportDto`, `ReportQueryDto`, `ResolveReportDto`, `AdminUsersQueryDto`, `SuspendUserDto`. |

**Frontend Files**
| File | Responsibility |
| --- | --- |
| `frontend/src/features/admin/AdminLayout.tsx` | Layout for `/admin/*` (`RequireRole(['ADMIN'])`) with scrollable tab bar (`Overview`, `Review queue`, `Reports`, `Users`) and `<Suspense>`. |
| `frontend/src/features/admin/AdminStatsPage.tsx` | Route `/admin` (lazy). Platform KPI cards and role / album-status breakdown tables (`adminApi.stats`). |
| `frontend/src/features/admin/ReviewQueuePage.tsx` | Route `/admin/releases` (lazy). Pending/filtered release moderation queue. |
| `frontend/src/features/admin/ReportsPage.tsx` | Route `/admin/reports` (lazy). Status/reason filtered reports, `TargetLink` (resolves track's album via `catalogApi.track`), and `ResolveDialog` (`resolveSchema`). |
| `frontend/src/features/admin/UsersPage.tsx` | Route `/admin/users` (lazy). Search/role/suspended filtered users with `SuspendDialog` (prevents self-suspend in UI). |
| `frontend/src/features/admin/AdminAlbumActions.tsx` | Admin Approve / Reject / Take down buttons on `AlbumPage`. |
| `frontend/src/features/admin/ReasonDialog.tsx` | Shared reject/takedown reason modal (`reasonSchema`). |
| `frontend/src/features/report/ReportDialog.tsx` | Reusable modal reporting a `TRACK`, `ALBUM`, or `PLAYLIST` via `reportsApi.create`. |
| `frontend/src/api/endpoints/admin.ts` | `adminApi`: `stats`, `releases`, `approve`, `reject`, `takedown`, `reports`, `resolve`, `users`, `setSuspended`. |
| `frontend/src/api/endpoints/reports.ts` | `reportsApi`: `create`. |
| `frontend/src/lazyPages.ts` | Lazy-loads Admin pages. |
| `frontend/src/lib/schemas.ts` | `reasonSchema`, `resolveSchema`. |

**Tests**
- Backend E2E: `backend/test/admin.e2e-spec.ts` (report visibility, resolution idempotency 409, user search/filtering, suspend/unsuspend & immediate revocation, platform stats).

---

### 12. Event-Driven Email Notifications (E1–E9) & Scheduled Cron Jobs

**Scope & Key Rules**
- Business services never call `MailService` directly; they emit typed events via `EventEmitter2` (`emitAsync`).
- `MailListeners` wraps every listener in `safely()` so SMTP errors never fail HTTP requests.
- `templates.ts` HTML-escapes every dynamic value (`esc()`) and sends multipart HTML + plain text.
- `ScheduleModule` is disabled in `NODE_ENV === 'test'`; every cron provider exposes `run()` for direct E2E verification.

**Database Models (`backend/prisma/schema.prisma`)**
- `Album`, `Follow`, `Playlist`, `User` (`emailPrefs`, `suspendedAt`), `ArtistProfile`, `RefreshToken`, `EmailToken`.

**Email Catalog (E1–E9)**
| ID | Template | Trigger | Recipients / Filtering | Deep Link |
| --- | --- | --- | --- | --- |
| E1 | `verifyEmail` | Event `auth.verify_email` | Registering/resending user | `/verify-email?token=...` |
| E2 | `resetPassword` | Event `auth.password_reset` | User requesting reset | `/reset-password?token=...` |
| E3 | `releaseSubmitted` | Event `release.submitted` | Active admins | `/admin/releases` |
| E4 | `releaseDecision` | Event `release.status_changed` (`PUBLISHED`, `REJECTED`, `TAKEN_DOWN`) | Album artist | `/studio/albums/:id` |
| E5 | `newRelease` | Event `release.published` | Non-suspended followers with `emailPrefs.newReleases !== false` (chunks of 50) | `/album/:id` |
| E6 | `playlistInvite` | Event `playlist.invited` | Invited collaborator | `/library` |
| E7 | `storageAlmostFull` | Event `storage.threshold_crossed` | Artist crossing ≥90% quota | `/studio` |
| E8 | `weeklyReport` | `WeeklyReportJob` (Mon `08:00 Asia/Jakarta`) | Non-suspended artists with `emailPrefs.weeklyReport !== false` | `/studio` |
| E9 | `adminDigest` | `AdminDigestJob` (Daily `07:00 Asia/Jakarta`) | Active `ADMIN`s (only when `pendingReviews > 0 \|\| openReports > 0`) | `/admin` |

**Backend Files**
| File | Responsibility |
| --- | --- |
| `backend/src/common/events.ts` | `EVENTS` constants and payload interfaces for all 7 domain events. |
| `backend/src/mail/mail.module.ts` | `@Global()` module exporting `MailService`. |
| `backend/src/mail/mail.service.ts` | Nodemailer SMTP transporter wrapper (mocked in E2E tests). |
| `backend/src/mail/mail.listeners.ts` | `@OnEvent` handlers for E1–E7, `safely()` error isolation, `wants()` preference check, batched follower queries. |
| `backend/src/mail/templates.ts` | HTML-escaped (`esc()`) + plain-text email templates for E1–E9. |
| `backend/src/jobs/jobs.module.ts` | Registers the 4 cron providers. |
| `backend/src/jobs/release-publisher.job.ts` | `@Cron('0 0 * * *', { timeZone: 'Asia/Jakarta' })` → `ReleasesService.publishDue()`. |
| `backend/src/jobs/cleanup.job.ts` | `@Cron('0 3 * * *', { timeZone: 'Asia/Jakarta' })` → prunes expired `RefreshToken`s, tokens revoked >7d ago (keeps 7d for reuse detection), and expired `EmailToken`s. |
| `backend/src/jobs/admin-digest.job.ts` | `@Cron('0 7 * * *', { timeZone: 'Asia/Jakarta' })` → sends E9 when moderation items await review. |
| `backend/src/jobs/weekly-report.job.ts` | `@Cron('0 8 * * 1', { timeZone: 'Asia/Jakarta' })` → sends E8 7-day KPI summary + top 3 tracks. |

**Tests**
- Backend E2E: `backend/test/mail-jobs.e2e-spec.ts` (E1–E9 templates, error resilience, preference/suspension filtering, HTML escaping, all 4 jobs' `run()`), `backend/test/releases.e2e-spec.ts` (scheduled release publishing).

---

## Platform & Visual Subsystems

### 13. 3D Cassette / Tape Deck / Shelf Engine, Procedural GLB Models & 2D Lite Mode

**Scope & Key Rules**
- Single persistent R3F `<Canvas frameloop="demand" dpr={[1, 1.75]}>` with drei `<View>` portals so multiple 3D regions share one WebGL context without starving browser limits.
- Self-hosted Draco decoder (`/draco/`) and procedural Draco-compressed GLB models (`/models/*.glb`) — zero external CDNs or HDR downloads.
- Strict node validation (`useModelNodes`) throws into `ThreeBoundary` on mismatch, automatically degrading to 2D Lite mode for the visit with a single toast.
- Lite mode activates when `!hasWebGL() || failed || (choice ?? prefersReducedMotion)`; preserves full app functionality via SVG `CassetteCard2D`, `Deck2D`, and `CardGrid`.
- Dynamic J-card canvas textures (`useLabelTexture`) are cached in a 48-entry LRU cache with GPU disposal and stale-while-redraw `WeakMap` so live editing never blanks or suspends.

**3D Scene & Model Files (`frontend/src/three/`)**
| File | Responsibility |
| --- | --- |
| `frontend/src/three/SceneRoot.tsx` | Single persistent fixed (`z-index: -1`) R3F `<Canvas>` hosting `<View.Port />`, `RedrawOnScroll`, `LiteOnContextLoss`, and dev-only `?perf` `r3f-perf` overlay. |
| `frontend/src/three/StudioLights.tsx` | Ambient/directional lights + procedural `<Environment>` with `<Lightformer>` strips (for `CHROME` reflections). |
| `frontend/src/three/CompileFirst.tsx` | Uses `gl.compileAsync` (`KHR_parallel_shader_compile`) so scenes stay hidden until shaders finish compiling without frame freezes. |
| `frontend/src/three/materials.ts` | `shellMaterial(color, style)` (`CLASSIC`, `CHROME`, `METAL`, `CLEAR`) and `labelMaterial(texture, style)`. |
| `frontend/src/three/useLabelTexture.ts` | Draws 1024×640 cassette J-card `CanvasTexture` after awaiting fonts & cover image; 48-entry `LruCache` + stale-while-redraw `WeakMap`. |
| `frontend/src/three/Cassette3D.tsx` | Renders `cassette.glb` with damped hover-tilt, drag-to-rotate spring-back, auto-sway, spinning reels (`ReelL`/`ReelR`), and playback-proportional tape packs (`TapeL`/`TapeR`). |
| `frontend/src/three/TapeView.tsx` | Lazy drei `<View>` wrapping `<Cassette3D />`. |
| `frontend/src/three/Deck3D.tsx` | Renders `deck.glb` with hinged door `Lid`, lifting `Cassette3D`, clickable transport keys (`BtnRew`, `BtnPlay`, `BtnFF`, `BtnStop`, `BtnEject`), backlit `VuFace`, and live stereo needles (`VuLeft`/`VuRight`). |
| `frontend/src/three/DeckView.tsx` | Lazy drei `<View>` wrapping `<Deck3D />`. |
| `frontend/src/three/Shelf3D.tsx` | Renders `shelf.glb` with up to 12 `Cassette3D` instances at `SlotAnchor_00`..`SlotAnchor_11`, pull-out hover/focus animation, and click-to-open. |
| `frontend/src/three/ShelfView.tsx` | Lazy drei `<View>` wrapping `<Shelf3D />` aligned to `SHELF_VIEW`/`SHELF_CAMERA_Z`. |
| `frontend/src/three/models/useModelNodes.ts` | `DRACO_PATH` (`'/draco/'`) and strict `useModelNodes()` mesh/anchor validator. |
| `frontend/src/three/models/cassette.ts` | Preloads `/models/cassette.glb`; exports `useCassetteNodes` (`Shell`, `Window`, `Label`, `ReelL`, `ReelR`, `TapeL`, `TapeR`, `Screws`). |
| `frontend/src/three/models/deck.ts` | Preloads `/models/deck.glb`; exports `DECK_BUTTONS`, `DeckButton`, `useDeckNodes`. |
| `frontend/src/three/models/shelf.ts` | Preloads `/models/shelf.glb`; exports `SLOT_ANCHORS` (`SlotAnchor_00`..`11`), `useShelfNodes`. |

**2D / Lite Mode Bridge & Layout Math**
| File | Responsibility |
| --- | --- |
| `frontend/src/stores/lite.ts` | `useLiteStore`, `resolveLite`, `useLite`, `useReducedMotion`, `LITE_KEY` (`'ritmo.lite'`). |
| `frontend/src/lib/webgl.ts` | Standalone WebGL2/WebGL1 probe (`hasWebGL()`) kept outside `src/three/` so Lite mode never bundles Three.js. |
| `frontend/src/lib/shelfLayout.ts` | Shared geometry constants (`SHELF_SLOTS = 12`, `SHELF_COLUMNS = 6`, `SHELF_VIEW`, `SHELF_CAMERA_Z`) and `slotLabelBox(index)` projection matching `make-shelf.mjs`. |
| `frontend/src/lib/lru.ts` | Generic `LruCache<K, V>` with `onEvict` disposal hook. |
| `frontend/src/lib/useMediaQuery.ts` | `useMediaQuery` (`useSyncExternalStore`) and `useWideScreen()` (`min-width: 48rem`). |
| `frontend/src/components/Tape.tsx` | Switches between lazy 3D `<TapeView />` (hidden while `deckOpen`) and `<CassetteCard2D />`. |
| `frontend/src/components/TapeShelf.tsx` | Switches between lazy 3D `<ShelfView />` (paired with accessible DOM `<Link>` rail labels) and 2D `CardGrid` in Lite mode or narrow phone screens. |
| `frontend/src/components/CassetteCard2D.tsx` | Pure SVG cassette supporting all 4 styles, cover art, Caveat label, and CSS-spinning reels. |
| `frontend/src/components/ThreeBoundary.tsx` | React error boundary calling `useLiteStore.getState().fail()` on WebGL/GLTF errors. |
| `frontend/src/features/player/Deck2D.tsx` | Lite-mode 2D tape deck faceplate. |

**Procedural GLB Generators & Static Assets**
- Scripts: `frontend/scripts/gltf.mjs` (shared `@gltf-transform/core` + `draco3dgltf` builder), `frontend/scripts/make-cassette.mjs`, `frontend/scripts/make-deck.mjs`, `frontend/scripts/make-shelf.mjs`.
- Models: `frontend/public/models/cassette.glb`, `frontend/public/models/deck.glb`, `frontend/public/models/shelf.glb`, `frontend/public/models/CREDITS.md`.
- Draco decoder (self-hosted): `frontend/public/draco/draco_decoder.js`, `frontend/public/draco/draco_decoder.wasm`, `frontend/public/draco/draco_wasm_wrapper.js`.

**Tests**
- Frontend Vitest: `frontend/src/stores/lite.test.ts`, `frontend/src/lib/lru.test.ts`, `frontend/src/lib/shelfLayout.test.ts`, `frontend/src/components/Tape.test.tsx`, `frontend/src/components/TapeShelf.test.tsx`.

---

### 14. Design System, App Shell, Ambient Backdrop & Liquid Glass UI

**Layout, Theming & Fonts**
| File | Responsibility |
| --- | --- |
| `frontend/src/index.css` | Self-hosted `@font-face` (`Bricolage Grotesque`, `Caveat`), Tailwind v4 `@theme` tokens (`ink`, `shelf`, `shelf-line`, `paper`, `muted`, `accent`, `ok`, `warn`, `danger`), `@property --page-tape`, `--lg-*` vars, frosted utilities (`glass`, `glass-raised`, `glass-float`, `glass-row`) with fallbacks, `@keyframes reel-spin`, `.chart-display`. |
| `frontend/src/components/layout/AppLayout.tsx` | Responsive shell: `AppBackdrop`, `SkipLink`, `Sidebar` (compact tablet rail / full desktop nav, role-gated Studio/Admin links, live pending `InvitesLink`), `TopBar` (mobile `PhoneMenu`, search form, `AccountMenu`), `<main id="main">` (`inert` when `deckOpen`), `<DeckPanel />`, `<PlayerBar />`, `<Toaster />`; sets `data-lg-backdrop="#app-backdrop"`. |
| `frontend/src/components/layout/AuthLayout.tsx` | Centered auth card layout with `AppBackdrop` and ambient `<Tape />`. |
| `frontend/src/components/layout/AppBackdrop.tsx` | Fixed `-z-2` `#app-backdrop` layer mixing `useUiStore.pageTape` into radial lights for liquid-glass refraction. |
| `frontend/src/components/layout/usePageTape.ts` | Sets `useUiStore.pageTape` on mount and resets on unmount. |
| `frontend/src/stores/ui.ts` | `useUiStore` + `toast()` helper: auto-dismissing `toasts` (4s), `deckOpen`, `pageTape`. |
| `frontend/public/fonts/bricolage-grotesque-latin-standard-normal.woff2` | Self-hosted variable display/body font. |
| `frontend/public/fonts/bricolage-grotesque-OFL.txt` | SIL OFL license for Bricolage Grotesque. |
| `frontend/public/fonts/caveat-latin-wght-normal.woff2` | Self-hosted handwritten cassette-label font. |
| `frontend/public/fonts/caveat-OFL.txt` | SIL OFL license for Caveat. |
| `frontend/public/fonts/CREDITS.md` | Font attribution & licensing notes. |
| `frontend/public/favicon.svg` | App SVG favicon. |

**Liquid Glass Primitives & Vendored Engine**
| File | Responsibility |
| --- | --- |
| `frontend/src/components/glass/optics.ts` | Centralized refraction presets (`BUTTON_OPTICS`, `SEGMENT_OPTICS`, `THUMB_OPTICS`, `PANEL_OPTICS`) + `opticsAttributes()`. |
| `frontend/src/components/glass/useSurface.ts` | React hook attaching vendored `Surface` behind any host element with press-squish pointer delta. |
| `frontend/src/components/glass/glass.css` | `.lg-surface*` CSS rules with `prefers-reduced-transparency` fallback. |
| `frontend/src/components/glass/glass.d.ts` | JSX intrinsic element declarations for `<lg-segmented>`, `<lg-switch>`, `<lg-slider>`. |
| `frontend/src/components/glass/GlassButton.tsx` | Native `<button>` wrapped with `useSurface` capsule refraction. |
| `frontend/src/components/glass/GlassPanel.tsx` | Floating surface panel (`PANEL_OPTICS`, 24px radius). |
| `frontend/src/components/glass/GlassSegmented.tsx` | Controlled React wrapper around `<lg-segmented>`. |
| `frontend/src/components/glass/GlassSlider.tsx` | Controlled React wrapper around `<lg-slider>`. |
| `frontend/src/components/glass/GlassSwitch.tsx` | Controlled React wrapper around `<lg-switch>`. |
| `frontend/src/vendor/liquidglass/liquid-glass.js` | Vendored `gentpan/liquidglass` v1.0.0 refraction engine (SVG displacement). |
| `frontend/src/vendor/liquidglass/components.js` | Custom elements registration (`Surface`, `lg-switch`, `lg-slider`, `lg-segmented`). |
| `frontend/src/vendor/liquidglass/components.d.ts` | TypeScript declarations for vendored liquidglass exports. |
| `frontend/src/vendor/liquidglass/LICENSE` | MIT license for vendored liquidglass. |
| `frontend/src/vendor/liquidglass/SOURCE.md` | Upstream version & SHA-256 provenance note. |
| `frontend/src/features/dev/GlassSpikePage.tsx` | Dev-only route `/dev/glass` (`import.meta.env.DEV`, tree-shaken in prod) demonstrating liquid glass over dark gradients, test stripes, and 3D `TapeView`. |

**Shared UI Primitives (`frontend/src/components/`)**
- `frontend/src/components/Button.tsx` (`Button` with `primary` → `GlassButton`, `ghost`, `danger`; exports `GHOST_BUTTON`)
- `frontend/src/components/Cards.tsx` (`AlbumCard`, `ArtistCard`, `PlaylistCard`, `Avatar`, `CardGrid`)
- `frontend/src/components/Dialog.tsx` (native `<dialog>` modal with `useSurface` glass body & nested Escape guard)
- `frontend/src/components/FilePicker.tsx` (`FilePicker` + `ProgressBar`)
- `frontend/src/components/FormAlert.tsx` (`role="alert"` error formatter for `ApiError.messages`)
- `frontend/src/components/Pagination.tsx`
- `frontend/src/components/QueryState.tsx` (unified loading / 404 / error boundary for queries)
- `frontend/src/components/RequireAuth.tsx` (`RequireAuth`, `RequireRole`)
- `frontend/src/components/Skeleton.tsx` (`Bone`, `CardGridSkeleton`, `TrackListSkeleton`, `TableSkeleton`, `FiguresSkeleton`, `PageSkeleton`)
- `frontend/src/components/Splash.tsx`
- `frontend/src/components/TextField.tsx`
- `frontend/src/components/Toaster.tsx`

**Tests**
- Frontend Vitest: `frontend/src/components/layout/AppLayout.test.tsx`, `frontend/src/components/glass/glass.test.tsx`, `frontend/src/components/Dialog.test.tsx`, `frontend/src/components/FilePicker.test.tsx`, `frontend/src/components/Pagination.test.tsx`, `frontend/src/components/QueryState.test.tsx`.

---

### 15. Backend Static Developer Console & Email Landing Pages

Served from `backend/public/` with Express static (`extensions: ['html']`) and strict CSP (no inline scripts/handlers, `textContent` only, access token in JS memory only).

| File | Responsibility |
| --- | --- |
| `backend/public/index.html` | Dev console shell at `/`, links to `/api/docs` and Mailpit (`:8025`), persistent `<audio>` footer player. |
| `backend/public/console.js` | Vanilla JS API tester across 9 tabs (`Auth`, `Studio`, `Admin`, `Browse`, `Player`, `Playlists`, `Library`, `Analytics`, `Raw`), auto-refresh on 401, real listening-time play reporter, SVG analytics bar charts. |
| `backend/public/console.css` | Shared styling for the console and email landing pages. |
| `backend/public/verify-email.html` | Email verification landing page (`/verify-email?token=`). |
| `backend/public/reset-password.html` | Password reset landing page (`/reset-password?token=`). |
| `backend/public/email-links.js` | CSP-safe script handling POSTs for `verify-email.html` and `reset-password.html`. |

**Tests**
- Backend E2E: `backend/test/console.e2e-spec.ts` (CSP headers, static serving, zero inline scripts/handlers, no `innerHTML`/`eval`/`localStorage`, API route precedence).

---

## Core Plumbing, Database, Testing Infrastructure, Tooling & Docs

### 16. Backend Core, Common Utilities, Prisma, Health & Test Harness

**Bootstrap, Config, Prisma & Health**
| File | Responsibility |
| --- | --- |
| `backend/src/main.ts` | Entrypoint: creates `NestExpressApplication`, calls `configureApp(app)`, mounts Swagger at `/api/docs`, listens on `PORT` (3000). |
| `backend/src/configure-app.ts` | Shared prod/test setup: `trust proxy: loopback`, global prefix `/api`, Helmet + CSP (disabled on `/api/docs`), `cookieParser()`, strict CORS, global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, no implicit conversion), `AllExceptionsFilter`, `SanitizeResponseInterceptor`, static `/uploads/images/` (no audio static serving), static `public/`. |
| `backend/src/app.module.ts` | Root module wiring `ConfigModule`, `ThrottlerModule` (skipped in `test`), `EventEmitterModule`, `ScheduleModule` (omitted in `test`), global `JwtModule`, all feature modules, and 3 `APP_GUARD`s (`ThrottlerGuard` → `JwtAuthGuard` → `RolesGuard`). |
| `backend/src/config/env.validation.ts` | `validateEnv()`: enforces required env vars and ≥32-char JWT secrets. |
| `backend/src/prisma/prisma.module.ts` | `@Global()` Prisma module. |
| `backend/src/prisma/prisma.service.ts` | `PrismaService extends PrismaClient` with lifecycle hooks. |
| `backend/src/health/health.module.ts` | Health module. |
| `backend/src/health/health.controller.ts` | `GET /api/health` (`@Public()`) → `{ status: 'ok' }`. |

**Common Filters, Interceptors, Pagination & Utilities**
- `backend/src/common/filters/all-exceptions.filter.ts` (maps `HttpException` & Prisma `P2002→409`, `P2025→404`, `P2003→400` to normalized JSON error shape; strips query string from `path`)
- `backend/src/common/interceptors/sanitize-response.interceptor.ts` (recursively strips `passwordHash`, `tokenHash`, lockout fields, `listenerKey`, `storedPath`)
- `backend/src/common/pagination/pagination.ts` (`PaginationQueryDto`, `Paginated<T>`, `skipTake()`, `paginate()`)
- `backend/src/common/utils/dates.ts` (`Asia/Jakarta` UTC+7 helpers: `jakartaDateKey`, `dateKeyToDate`, `addDays`, `jakartaDayStartUtc`, `daysBetweenInclusive`, `toDateKey`)
- `backend/src/common/utils/sanitize.ts` (`cleanText()` strips all HTML via `sanitize-html` then decodes safe text entities)
- `backend/src/common/utils/slugify.ts` (NFKD accent strip, lowercase hyphenated max 80 chars, fallback `'untitled'`)
- `backend/src/common/utils/transforms.ts` (`@Lowercase()`, `@CleanText()` decorators)
- `backend/src/common/utils/unique-slug.ts` (`uniqueSlug(base, taken)` collision suffixer)
- `backend/src/common/validators/is-date-key.ts` (`@IsDateKey()` calendar-valid `YYYY-MM-DD`)

**Database Schema, Migrations, Seed & Demo Script**
- `backend/prisma/schema.prisma` (20 models: `User`, `RefreshToken`, `EmailToken`, `ArtistProfile`, `Genre`, `Album`, `Track`, `TrackArtist`, `ReleaseStatusLog`, `Playlist`, `PlaylistTrack`, `PlaylistCollaborator`, `Play`, `TrackDailyStat`, `TrackLike`, `AlbumSave`, `Follow`, `Report`, `FileAsset`, `CodeCounter`; 12 enums)
- `backend/prisma/migrations/migration_lock.toml`
- `backend/prisma/migrations/20261216010129_init/migration.sql`
- `backend/prisma/seed.ts` (idempotent synthetic seed using `mulberry32(42)`: 10 genres, 4 accounts, 7 albums with generated WebP covers & sine-tone WAVs, 1 collaborative mixtape, ~600 plays + daily stats)
- `backend/scripts/make-demo-files.ts` (generates 6 valid + 4 intentionally invalid upload demo files in `backend/demo-files/`)

**Backend Test Harness & Cross-Cutting Specs**
- `backend/test/jest-e2e.json` (`ts-jest`, 30s timeout, 70% lines/statements coverage threshold)
- `backend/test/setup-env.ts` (loads `.env.test`, sets `NODE_ENV=test`)
- `backend/test/fixtures/make-fixtures.ts` (`makeWav`, `makePng`, `fakeMp3`, `oversized` — zero binary fixtures)
- `backend/test/utils/app.ts` (`createTestApp`, `resetDb` with `ritmo_test` guard, `closeTestApp`, `createUser`)
- `backend/test/utils/catalog.ts` (`albumInput`, `createAlbum`, `uploadTrack`, `uploadCover`, `setStatus`)
- `backend/test/utils/factories.ts` (`createPublishedAlbum`)
- `backend/test/health.e2e-spec.ts` (`/api/health`, public guard invalid-token tolerance, 404 error shape, Helmet, CORS)
- `backend/test/flows.e2e-spec.ts` (multi-module Flow 1 release→stream→analytics & Flow 2 collaborative mixtape)

**Backend Tooling & Configs**
- `backend/package.json`, `backend/pnpm-lock.yaml`, `backend/.env.example`, `backend/.env.test`, `backend/.gitignore`, `backend/.prettierrc`, `backend/eslint.config.mjs`, `backend/nest-cli.json`, `backend/tsconfig.json`, `backend/tsconfig.build.json`, `backend/README.md`.

---

### 17. Frontend Core, API Foundation, Shared Utilities & Test Harness

**Bootstrap & Routing**
- `frontend/src/main.tsx` (React 19 root mount, imports `index.css` and `vendor/liquidglass/components.js` once)
- `frontend/src/App.tsx` (`QueryClient`, `onSessionExpired` navigation, mount `refreshSession()`, `<Splash />`, `<RouterProvider />`, lazy `<Scene3D />` when `!useLite()`)
- `frontend/src/router.tsx` (`createBrowserRouter` route tree with auth/main/studio/admin layouts and dev-only `/dev/glass`)
- `frontend/src/lazyPages.ts` (`React.lazy` wrappers for Studio and Admin pages)

**API Foundation (`frontend/src/api/`)**
- `frontend/src/api/client.ts` (`ApiError`, `onSessionExpired`, `refreshSession`, `withRefresh`, `request`)
- `frontend/src/api/client.test.ts`
- `frontend/src/api/upload.ts` (`upload`, `fileForm`, `OnProgress`)
- `frontend/src/api/upload.test.ts`
- `frontend/src/api/queryKeys.ts` (centralized TanStack Query key factory)
- `frontend/src/api/types.ts` (frozen API contract TypeScript types matching `docs/ARCHITECTURE.md` §8)

**General Utilities (`frontend/src/lib/`)**
- `frontend/src/lib/cn.ts` (class name joiner)
- `frontend/src/lib/dates.ts` + `frontend/src/lib/dates.test.ts` (`Asia/Jakarta` `todayKey`, `addDays`, `lastDays`)
- `frontend/src/lib/format.ts` + `frontend/src/lib/format.test.ts` (`formatDuration`, `formatLength`, `formatDate`, `formatCount`, `plural`, `formatDateTime`, `formatMegabytes`)
- `frontend/src/lib/useDebouncedValue.ts`

**Frontend Test Harness & Playwright E2E**
- `frontend/src/test/setup.ts` (`jest-dom/vitest`, RTL cleanup, canvas `getContext` stub, jsdom mock for `liquidglass/components.js`)
- `frontend/tests/helpers.ts` (seed credentials + `logIn()` helper)
- `frontend/tests/smoke.spec.ts` (Lite-mode listener & artist end-to-end smoke tests)
- `frontend/tests/layout.spec.ts` (phone `390×844` `DeckPanel` + `PlayerBar` grid check)

**Frontend Tooling & Configs**
- `frontend/index.html`, `frontend/vite.config.ts`, `frontend/playwright.config.ts`, `frontend/eslint.config.js`, `frontend/package.json`, `frontend/pnpm-lock.yaml`, `frontend/tsconfig.json`, `frontend/tsconfig.app.json`, `frontend/tsconfig.node.json`, `frontend/.prettierrc`, `frontend/.prettierignore`, `frontend/.gitignore`.

---

### 18. Repository Root, Docker & Project Documentation

**Root & Docker**
| File | Responsibility |
| --- | --- |
| `README.md` | Project overview, features, architecture diagram, tech stack, setup steps, seed accounts, scripts, env vars. |
| `CLAUDE.md` | Repository conventions, workflow rules, hard constraints, and testing requirements. |
| `docker-compose.yml` | Local `postgres:16-alpine` (`127.0.0.1:5433`, volume `pgdata`) and `axllent/mailpit` (SMTP `:1025`, UI `:8025`). |
| `docker/postgres-init.sql` | Creates the isolated `ritmo_test` database on first container boot. |

**Project Documentation (`docs/`)**
| File | Responsibility |
| --- | --- |
| `docs/PRODUCT_SPEC.md` | Product vision, cassette metaphor, roles, permissions, upload limits, edit rules, user stories US-01..US-12. |
| `docs/ARCHITECTURE.md` | Frozen backend↔frontend contract: architecture, modules, REST endpoints (§7), response shapes (§8). |
| `docs/BACKEND_PLAN.md` | Step-by-step backend plan (B0–B12), verbatim Prisma schema, pitfalls, gates. |
| `docs/FRONTEND_PLAN.md` | Iterative frontend plan (F0–F8), 3D model naming contracts, single-canvas & Lite-mode design, test strategy. |
| `docs/FRONTEND_ITERATIVE.md` | UI refinement plan (R0–R7): three-panel layout, liquid glass design tokens/surfaces, visual audit. |
| `docs/IMPLEMENTATION_PLAN.md` | Cross-phase roadmap and definition of done. |
| `docs/USER_FLOWS.md` | Role-based Mermaid diagrams tracing user journeys, endpoints, and error codes. |
| `docs/DECISIONS.md` | Architecture Decision Record log (ADR-001..ADR-078+). |
| `docs/PROGRESS.md` | Status tracker for B0–B12, F0–F8, and R0–R7 steps. |
| `docs/SECURITY_COMPLIANCE.md` | Threat model, security controls, privacy/licensing rules, pre-submission checklist. |
| `docs/OPEN_QUESTIONS.md` | Unresolved items, defaults, and known limitations. |
| `docs/DEMO_SCRIPT.md` | Live demo video walkthrough script covering US-01..US-12. |
| `docs/REF/` | Visual reference image (`image.png`) and R0 baseline responsive screenshots (`baseline-r0/` across desktop, tablet, and phone). |

---

## Quick-Lookup Indexes

### Frontend Route Table

| Route | Layout / Guard | Page Component File | Feature |
| --- | --- | --- | --- |
| `/login` | `AuthLayout` (Public) | `frontend/src/features/auth/LoginPage.tsx` | §1 |
| `/register` | `AuthLayout` (Public) | `frontend/src/features/auth/RegisterPage.tsx` | §1 |
| `/verify-email` | `AuthLayout` (Public) | `frontend/src/features/auth/VerifyEmailPage.tsx` | §1 |
| `/forgot-password` | `AuthLayout` (Public) | `frontend/src/features/auth/ForgotPasswordPage.tsx` | §1 |
| `/reset-password` | `AuthLayout` (Public) | `frontend/src/features/auth/ResetPasswordPage.tsx` | §1 |
| `/` | `AppLayout` (Public) | `frontend/src/features/home/HomePage.tsx` | §7 |
| `/search` | `AppLayout` (Public) | `frontend/src/features/search/SearchPage.tsx` | §7 |
| `/album/:id` | `AppLayout` (Public; extra owner/admin controls) | `frontend/src/features/album/AlbumPage.tsx` | §3, §5, §11 |
| `/artist/:slug` | `AppLayout` (Public) | `frontend/src/features/artist/ArtistPage.tsx` | §3 |
| `/mixtape/:id` | `AppLayout` (Public for PUBLIC/UNLISTED; auth for PRIVATE) | `frontend/src/features/mixtapes/MixtapePage.tsx` | §9 |
| `/library` | `AppLayout` + `RequireAuth` | `frontend/src/features/library/LibraryPage.tsx` | §8 |
| `/history` | `AppLayout` + `RequireAuth` | `frontend/src/features/library/HistoryPage.tsx` | §8 |
| `/invites` | `AppLayout` + `RequireAuth` | `frontend/src/features/mixtapes/InvitesPage.tsx` | §9 |
| `/settings` | `AppLayout` + `RequireAuth` | `frontend/src/features/settings/SettingsPage.tsx` | §2 |
| `/studio` | `AppLayout` + `RequireRole(['ARTIST'])` + `StudioLayout` (lazy) | `frontend/src/features/studio/AnalyticsPage.tsx` | §10 |
| `/studio/albums` | `AppLayout` + `RequireRole(['ARTIST'])` + `StudioLayout` (lazy) | `frontend/src/features/studio/AlbumsListPage.tsx` | §3 |
| `/studio/albums/:id` | `AppLayout` + `RequireRole(['ARTIST'])` + `StudioLayout` (lazy) | `frontend/src/features/studio/AlbumEditorPage.tsx` | §3, §5 |
| `/admin` | `AppLayout` + `RequireRole(['ADMIN'])` + `AdminLayout` (lazy) | `frontend/src/features/admin/AdminStatsPage.tsx` | §11 |
| `/admin/releases` | `AppLayout` + `RequireRole(['ADMIN'])` + `AdminLayout` (lazy) | `frontend/src/features/admin/ReviewQueuePage.tsx` | §5, §11 |
| `/admin/reports` | `AppLayout` + `RequireRole(['ADMIN'])` + `AdminLayout` (lazy) | `frontend/src/features/admin/ReportsPage.tsx` | §11 |
| `/admin/users` | `AppLayout` + `RequireRole(['ADMIN'])` + `AdminLayout` (lazy) | `frontend/src/features/admin/UsersPage.tsx` | §11 |
| `/dev/glass` | `AppLayout` (dev-only `import.meta.env.DEV`, lazy) | `frontend/src/features/dev/GlassSpikePage.tsx` | §14 |
| `*` | `AppLayout` (Public) | `frontend/src/features/NotFoundPage.tsx` | §7 |

### Backend REST API Route Table

| Method | Endpoint | Auth / Role | Controller File | Feature |
| --- | --- | --- | --- | --- |
| `GET` | `/api/health` | `@Public()` | `backend/src/health/health.controller.ts` | §16 |
| `POST` | `/api/auth/register` | `@Public()` | `backend/src/auth/auth.controller.ts` | §1 |
| `POST` | `/api/auth/login` | `@Public()` (10/min) | `backend/src/auth/auth.controller.ts` | §1 |
| `POST` | `/api/auth/refresh` | `@Public()` | `backend/src/auth/auth.controller.ts` | §1 |
| `POST` | `/api/auth/logout` | `@Public()` | `backend/src/auth/auth.controller.ts` | §1 |
| `GET` | `/api/auth/me` | Authenticated | `backend/src/auth/auth.controller.ts` | §1 |
| `POST` | `/api/auth/verify-email` | `@Public()` | `backend/src/auth/auth.controller.ts` | §1 |
| `POST` | `/api/auth/resend-verification` | Authenticated | `backend/src/auth/auth.controller.ts` | §1 |
| `POST` | `/api/auth/forgot-password` | `@Public()` (10/min) | `backend/src/auth/auth.controller.ts` | §1 |
| `POST` | `/api/auth/reset-password` | `@Public()` | `backend/src/auth/auth.controller.ts` | §1 |
| `PATCH` | `/api/me` | Authenticated | `backend/src/users/users.controller.ts` | §2 |
| `DELETE` | `/api/me` | Authenticated | `backend/src/users/users.controller.ts` | §2 |
| `POST` | `/api/me/avatar` | Authenticated | `backend/src/users/users.controller.ts` | §2, §4 |
| `POST` | `/api/me/artist-profile` | `LISTENER`, `ARTIST` | `backend/src/users/users.controller.ts` | §2 |
| `GET` | `/api/genres` | `@Public()` | `backend/src/catalog/artists.controller.ts` | §3, §7 |
| `GET` | `/api/artists/:slug` | `@Public()` | `backend/src/catalog/artists.controller.ts` | §3 |
| `GET` | `/api/me/albums` | `ARTIST` | `backend/src/catalog/albums.controller.ts` | §3 |
| `POST` | `/api/albums` | `ARTIST` | `backend/src/catalog/albums.controller.ts` | §3 |
| `GET` | `/api/albums/:id` | `@Public()` | `backend/src/catalog/albums.controller.ts` | §3 |
| `PATCH` | `/api/albums/:id` | `ARTIST` | `backend/src/catalog/albums.controller.ts` | §3 |
| `DELETE` | `/api/albums/:id` | `ARTIST` | `backend/src/catalog/albums.controller.ts` | §3 |
| `POST` | `/api/albums/:id/cover` | `ARTIST` | `backend/src/catalog/albums.controller.ts` | §3, §4 |
| `POST` | `/api/albums/:id/tracks` | `ARTIST` | `backend/src/catalog/tracks.controller.ts` | §3, §4 |
| `POST` | `/api/albums/:id/tracks/bulk` | `ARTIST` | `backend/src/catalog/tracks.controller.ts` | §3, §4 |
| `GET` | `/api/tracks/:id` | `@Public()` | `backend/src/catalog/tracks.controller.ts` | §3 |
| `PATCH` | `/api/tracks/:id` | `ARTIST` | `backend/src/catalog/tracks.controller.ts` | §3 |
| `PUT` | `/api/tracks/:id/audio` | `ARTIST` | `backend/src/catalog/tracks.controller.ts` | §3, §4 |
| `PATCH` | `/api/tracks/:id/visibility` | `ARTIST` | `backend/src/catalog/tracks.controller.ts` | §3 |
| `DELETE` | `/api/tracks/:id` | `ARTIST` | `backend/src/catalog/tracks.controller.ts` | §3 |
| `POST` | `/api/albums/:id/submit` | `ARTIST` | `backend/src/releases/releases.controller.ts` | §5 |
| `POST` | `/api/albums/:id/reopen` | `ARTIST` | `backend/src/releases/releases.controller.ts` | §5 |
| `POST` | `/api/albums/:id/unpublish` | `ARTIST` | `backend/src/releases/releases.controller.ts` | §5 |
| `GET` | `/api/albums/:id/status-log` | `ARTIST`, `ADMIN` | `backend/src/releases/releases.controller.ts` | §5 |
| `GET` | `/api/admin/releases` | `ADMIN` | `backend/src/releases/releases.controller.ts` | §5, §11 |
| `POST` | `/api/admin/releases/:id/approve` | `ADMIN` | `backend/src/releases/releases.controller.ts` | §5, §11 |
| `POST` | `/api/admin/releases/:id/reject` | `ADMIN` | `backend/src/releases/releases.controller.ts` | §5, §11 |
| `POST` | `/api/admin/releases/:id/takedown` | `ADMIN` | `backend/src/releases/releases.controller.ts` | §5, §11 |
| `GET` | `/api/tracks/:id/stream-url` | `@Public()` | `backend/src/stream/stream.controller.ts` | §6 |
| `GET` | `/api/tracks/:id/stream` | `@Public()` (signed/preview) | `backend/src/stream/stream.controller.ts` | §6 |
| `POST` | `/api/tracks/:id/plays` | `@Public()` | `backend/src/stream/stream.controller.ts` | §6 |
| `GET` | `/api/search` | `@Public()` | `backend/src/search/search.controller.ts` | §7 |
| `GET` | `/api/browse/new-releases` | `@Public()` | `backend/src/search/search.controller.ts` | §7 |
| `GET` | `/api/browse/trending` | `@Public()` | `backend/src/search/search.controller.ts` | §7 |
| `GET` | `/api/me/likes/tracks/check` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `GET` | `/api/me/likes/tracks` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `PUT` | `/api/me/likes/tracks/:trackId` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `DELETE` | `/api/me/likes/tracks/:trackId` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `GET` | `/api/me/saved-albums` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `PUT` | `/api/me/saved-albums/:albumId` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `DELETE` | `/api/me/saved-albums/:albumId` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `GET` | `/api/me/following` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `PUT` | `/api/me/following/:artistId` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `DELETE` | `/api/me/following/:artistId` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `GET` | `/api/me/history` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `GET` | `/api/me/stats/top` | Authenticated | `backend/src/library/library.controller.ts` | §8 |
| `POST` | `/api/playlists` | Authenticated | `backend/src/playlists/playlists.controller.ts` | §9 |
| `GET` | `/api/me/playlists` | Authenticated | `backend/src/playlists/playlists.controller.ts` | §9 |
| `GET` | `/api/playlists/:id` | `@Public()` | `backend/src/playlists/playlists.controller.ts` | §9 |
| `PATCH` | `/api/playlists/:id` | OWNER | `backend/src/playlists/playlists.controller.ts` | §9 |
| `DELETE` | `/api/playlists/:id` | OWNER | `backend/src/playlists/playlists.controller.ts` | §9 |
| `POST` | `/api/playlists/:id/cover` | OWNER | `backend/src/playlists/playlists.controller.ts` | §9, §4 |
| `POST` | `/api/playlists/:id/tracks` | OWNER / EDITOR | `backend/src/playlists/playlists.controller.ts` | §9 |
| `PUT` | `/api/playlists/:id/tracks/order` | OWNER / EDITOR | `backend/src/playlists/playlists.controller.ts` | §9 |
| `DELETE` | `/api/playlists/:id/tracks/:entryId` | OWNER / EDITOR | `backend/src/playlists/playlists.controller.ts` | §9 |
| `POST` | `/api/playlists/:id/collaborators` | OWNER | `backend/src/playlists/playlists.controller.ts` | §9 |
| `PATCH` | `/api/playlists/:id/collaborators/:userId` | OWNER | `backend/src/playlists/playlists.controller.ts` | §9 |
| `DELETE` | `/api/playlists/:id/collaborators/:userId` | OWNER or self | `backend/src/playlists/playlists.controller.ts` | §9 |
| `GET` | `/api/me/invites` | Authenticated | `backend/src/playlists/playlists.controller.ts` | §9 |
| `POST` | `/api/me/invites/:playlistId/accept` | Authenticated | `backend/src/playlists/playlists.controller.ts` | §9 |
| `POST` | `/api/me/invites/:playlistId/decline` | Authenticated | `backend/src/playlists/playlists.controller.ts` | §9 |
| `GET` | `/api/artist/analytics/summary` | `ARTIST`, `ADMIN` | `backend/src/analytics/analytics.controller.ts` | §10 |
| `GET` | `/api/artist/analytics/plays` | `ARTIST`, `ADMIN` | `backend/src/analytics/analytics.controller.ts` | §10 |
| `GET` | `/api/artist/analytics/followers` | `ARTIST`, `ADMIN` | `backend/src/analytics/analytics.controller.ts` | §10 |
| `GET` | `/api/artist/analytics/top-tracks` | `ARTIST`, `ADMIN` | `backend/src/analytics/analytics.controller.ts` | §10 |
| `GET` | `/api/artist/analytics/status-breakdown` | `ARTIST`, `ADMIN` | `backend/src/analytics/analytics.controller.ts` | §10 |
| `GET` | `/api/artist/analytics/alerts` | `ARTIST`, `ADMIN` | `backend/src/analytics/analytics.controller.ts` | §10 |
| `POST` | `/api/reports` | Authenticated | `backend/src/admin/admin.controller.ts` | §11 |
| `GET` | `/api/admin/reports` | `ADMIN` | `backend/src/admin/admin.controller.ts` | §11 |
| `PATCH` | `/api/admin/reports/:id` | `ADMIN` | `backend/src/admin/admin.controller.ts` | §11 |
| `GET` | `/api/admin/users` | `ADMIN` | `backend/src/admin/admin.controller.ts` | §11 |
| `PATCH` | `/api/admin/users/:id` | `ADMIN` | `backend/src/admin/admin.controller.ts` | §11 |
| `GET` | `/api/admin/stats` | `ADMIN` | `backend/src/admin/admin.controller.ts` | §11 |
