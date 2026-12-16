# Ritmo: Security and Compliance

Maps the brief's Section 2.1 requirements to concrete mechanisms, lists threats and mitigations for backend and 3D frontend, covers privacy and licensing, and ends with the checklist to run before submission.

## 1. Requirement mapping

| Brief requirement | Implementation |
| --- | --- |
| Secure registration with validation | `RegisterDto` with `class-validator`; strong-password rule (8-64, upper, lower, digit, symbol); unique email, username, artist name (409) |
| Secure password hashing | argon2id via `@node-rs/argon2` (19 MiB, 2 iterations) |
| JWT login, expiration | Access JWT `{ sub }`, HS256, 900 s, secret from env (min 32 chars, validated at start-up) |
| Refresh tokens | 7-day random token in httpOnly cookie, stored as SHA-256, rotated each use, family revoked on reuse |
| Secure client storage | Access token in memory only; refresh token unreadable by JavaScript; nothing in `localStorage` |
| RBAC and guards | Global `JwtAuthGuard` + `RolesGuard`; `@Public()` explicit; ownership and playlist roles in services |
| 401 / 403 | 401 missing, invalid or expired token; 403 wrong role, non-owner, suspended, unverified for gated actions; 404 for private resources |
| CORS | Explicit origin list from `CORS_ORIGINS`, `credentials: true`, explicit methods |
| Validate and sanitise input | Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`, no implicit conversion); `sanitize-html` with no tags on every free-text field |
| SQL injection | Prisma query builder; raw SQL only as tagged templates (`$queryRaw`); the one `$executeRawUnsafe` is in test cleanup with table names read from the catalog |
| XSS | Stored text stripped of HTML; React escapes output; console uses `textContent`; CSP via helmet; no `dangerouslySetInnerHTML` |
| File upload safety | Signature check, size limits (413), image re-encoding, UUID names, no original names on disk, audio never static |

## 2. Threat model

| Threat | Mitigation |
| --- | --- |
| Brute-force login | Per-account lockout (5 in 15 min -> 429), IP throttling, argon2id cost |
| Credential stuffing user enumeration | Same 401 message for unknown email and wrong password; forgot-password always 202 |
| Stolen refresh token | Rotation + family revocation; cookie httpOnly and path-scoped |
| XSS stealing tokens | No tokens in storage; CSP; output escaping; input stripping |
| CSRF | Refresh cookie `SameSite=Strict` on `/api/auth` only; every other state change needs the Bearer header, which other sites cannot set |
| Privilege escalation | Admin role seed-only; no endpoint grants ADMIN; guard reads role from the database each request |
| IDOR on albums, tracks, playlists | Ownership and collaborator checks in services; tests cover other-user access |
| Suspended user keeps access | Guard checks `suspendedAt` per request; refresh tokens revoked on suspension |
| Malicious upload (disguised executable, decompression bomb, path traversal) | Signature allow-list, sharp re-encode with size limits, UUID paths, memory limits |
| Storage exhaustion | 500 MB per-artist quota enforced atomically; per-file and per-request limits |
| Audio scraping | Audio only through the stream endpoint; preview cap for guests; tokens bound to user and track |
| Stream token leakage | Separate secret, 2-hour expiry, bound to one track; query strings never logged or echoed in error bodies |
| Play-count inflation | Threshold, 30 s dedupe per listener, upper bound on `listenedSec`, throttling |
| Sensitive data in responses | Mappers + interceptor strip hashes, lockout fields, listener keys, file paths |
| Email token abuse | Hashed, single-use, 24 h (verify) and 1 h (reset); reset revokes sessions; cleanup job |
| Dependency vulnerabilities | Lockfile committed; `pnpm audit` before submission |
| Malicious 3D asset | Models are authored or CC0 from known sources; loaded only from same origin; no user-uploaded models |

## 3. Frontend-specific controls

- Access token in a Zustand store (memory); refresh on start-up; one shared refresh promise.
- Development uses the Vite proxy (same origin). If the app is ever served from another origin, add a CSP that allows: `script-src 'self' 'wasm-unsafe-eval'` (Draco WASM), `worker-src 'self' blob:`, `img-src 'self' data: blob:`, `media-src 'self' blob:`, `connect-src 'self'`.
- Draco decoder, fonts, models and environment textures are self-hosted; no CDN at runtime.
- Images drawn onto label canvases come only from the same origin with `crossOrigin = 'anonymous'`.
- User-provided text rendered into canvas textures (titles) is plain text; no HTML parsing.
- `rel="noopener noreferrer"` on external links; no user-provided URLs are rendered as links.

## 4. Privacy and data protection

| Data | Handling |
| --- | --- |
| Email, username, display name | Email visible only to the user and admins; username and display name public |
| Password | argon2id hash only, never returned or logged |
| Listening history | Visible only to the user; artists see aggregates, never identities |
| IP addresses | Used only to build a daily-salted hash for guest play counting; raw IPs are not stored |
| Uploads | Stored locally; deleted with the album, playlist, avatar or account |
| Reports | Visible to the reporter (on creation) and admins |

Account deletion removes the user, profile, tokens, playlists, artist content and files; plays are kept with `userId` removed and a random listener key, so statistics stay correct without identifying the person.

Logging: never log passwords, tokens, cookies, `Authorization` headers or full URLs of stream requests.

Regulation notes (informational, not legal advice): Indonesia's Personal Data Protection Law (UU PDP, Law 27/2022) expects a lawful basis, minimisation, and access and deletion rights; GDPR would matter only for EU users. The controls above cover the basics for a local coursework system; a public deployment would also need terms, a privacy notice and an age statement.

## 5. Content, copyright and licensing

- Submitting a release requires `confirmRights: true`, stored as `rightsConfirmedAt`.
- Users can report `COPYRIGHT` and `OFFENSIVE` content; admins can take down any release with a recorded reason.
- Demo and test audio is generated sine tones or music the author owns or that is clearly licensed for reuse. No commercial recordings in seeds, fixtures or the video.
- 3D models: authored by the author or CC0; sources listed in `frontend/public/models/CREDITS.md`. No real cassette or player brand names, logos or distinctive trade dress.
- Fonts: OFL-licensed, self-hosted, licence files kept next to them.

## 6. Configuration and secrets

- `.env` git-ignored; `.env.example` and `.env.test` contain only development values.
- Start-up validation fails fast if required variables are missing or JWT secrets are shorter than 32 characters.
- `COOKIE_SECURE=true` whenever the app is served over HTTPS.
- Seed admin password comes from `SEED_ADMIN_PASSWORD`; change it for any shared environment.

## 7. Pre-submission checklist

- [ ] `git log -p | grep -i secret` shows no real secrets; `.env` never committed
- [ ] Every controller route has an explicit decision: `@Public()`, authenticated default, or `@Roles(...)`
- [ ] Every body and query has a DTO; unknown fields return 400
- [ ] CORS origins match exactly the local origins in use
- [ ] Refresh cookie seen in browser devtools with HttpOnly, SameSite=Strict, Path=/api/auth
- [ ] E2E tests cover 401, 403 and 404 for each protected resource type
- [ ] Upload tests cover wrong type, disguised file, too small image, oversize (413), over quota (413), no auth (401)
- [ ] Login lockout (429) and suspension (403) tested
- [ ] Responses contain no `passwordHash`, `tokenHash`, `storedPath`, `listenerKey` (grep a few responses)
- [ ] helmet headers present; console and Swagger load without CSP errors
- [ ] `pnpm audit` has no unresolved high or critical issues
- [ ] Server logs during a demo run show no tokens or passwords
- [ ] Only `uploads/images` is served statically
- [ ] Model and font credits present; demo audio licence-safe
