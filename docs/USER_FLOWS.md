# Ritmo: User Flows

What each role can do, step by step, drawn from `PRODUCT_SPEC.md` (roles, permission matrix, user stories) and `ARCHITECTURE.md` (endpoints, status codes). This file adds no new behaviour: if it disagrees with those documents, they win. Screen routes come from `FRONTEND_PLAN.md` section 6.

Diagrams are Mermaid (GitHub renders them). Arrows are labelled with the action; boxes show the screen or result, with the endpoint and error codes where useful. All paths are under `/api`.

## 1. Roles at a glance

```mermaid
flowchart LR
  G["Guest<br/>(not logged in)"] -->|"register"| L["Listener"]
  L -->|"POST /me/artist-profile"| A["Artist"]
  G -.->|"register with artistName"| A
  S["Seed only"] --> AD["Admin"]
  L -.->|"admin suspends"| X["Suspended<br/>403 on every request"]
  A -.->|"admin suspends"| X
  X -.->|"admin unsuspends"| L
```

- Artists can do everything listeners can. Admins can do everything listeners can, plus moderation, but cannot create albums or tracks (403).
- Playlists add per-playlist roles (`OWNER`, `EDITOR`, `VIEWER`) on top of the global role; see section 6.
- Private resources the caller cannot see answer **404**; visible but forbidden actions answer **403**.

## 2. Guest

```mermaid
flowchart TD
  Start(["Open Ritmo"]) --> Home["/ Home<br/>new releases, trending, genres"]
  Home --> Search["/search<br/>query, filters, tabs, pagination"]
  Home --> Album["/album/:id<br/>published only, else 404"]
  Home --> Artist["/artist/:slug"]
  Search --> Album
  Search --> Artist
  Search --> Mix["/mixtape/:id<br/>public or unlisted only"]
  Album --> Play["Play a track"]
  Artist --> Play
  Mix --> Play
  Play --> Url["GET /tracks/:id/stream-url<br/>previewOnly: true, no token"]
  Url --> Preview["Hear about the first 30 s<br/>(Range requests, 206)"]
  Preview --> Count["POST /tracks/:id/plays<br/>counted as an anonymous play"]

  Album -->|"like, save, report"| NeedAuth["401: log in first"]
  Artist -->|"follow"| NeedAuth
  Home -->|"create mixtape"| NeedAuth
  NeedAuth --> Auth

  Home --> Auth["/login or /register"]
  Auth -->|"register"| Reg["POST /auth/register<br/>201, verification email E1<br/>400 invalid, 409 duplicate"]
  Auth -->|"log in"| LoginFlow["See 3.1"]
  Auth -->|"forgot password"| Forgot["POST /auth/forgot-password<br/>always 202, email E2 if the account exists"]
  Forgot --> Reset["/reset-password<br/>POST /auth/reset-password, link valid 1 h<br/>revokes all refresh tokens"]
  Reset --> LoginFlow
  Reg --> LoginFlow
```

## 3. Listener

### 3.1 Account lifecycle

```mermaid
flowchart TD
  Login["/login<br/>POST /auth/login"] -->|"200"| In["Logged in<br/>15-min access token in memory<br/>7-day refresh cookie ritmo_rt"]
  Login -->|"401"| Wrong["Wrong email or password"]
  Wrong -->|"5 failures in 15 min"| Locked["429 locked for 15 min"]
  Login -->|"403"| Susp["Suspended account"]

  In -->|"access token expires"| Refresh["POST /auth/refresh<br/>rotates the refresh token"]
  Refresh -->|"200"| In
  Refresh -->|"401: expired, unknown,<br/>or reused (family revoked)"| Login

  In --> Verify{"Email verified?"}
  Verify -->|"no"| Limited["Can stream, like, make private mixtapes<br/>Cannot make mixtapes public (403)<br/>Cannot submit releases (403)"]
  Limited -->|"click link in E1 (24 h)"| VerifyEp["/verify-email<br/>POST /auth/verify-email"]
  Limited -->|"link lost"| Resend["POST /auth/resend-verification<br/>202, 409 if already verified"]
  Resend --> VerifyEp
  VerifyEp --> Full["Fully verified"]
  Verify -->|"yes"| Full

  In --> Settings["/settings"]
  Settings -->|"PATCH /me"| Profile["Display name, bio, email prefs"]
  Settings -->|"POST /me/avatar"| Avatar["Avatar, max 2 MB<br/>stored 256x256 WebP"]
  Settings -->|"POST /me/artist-profile"| BecomeArtist["Becomes Artist<br/>409 if artist name taken"]
  Settings -->|"DELETE /me with password"| Delete["204: user, mixtapes, tokens, files removed<br/>plays kept as anonymous<br/>403 wrong password"]

  In -->|"POST /auth/logout"| Out["204, cookie cleared"]
```

### 3.2 Listening and library

```mermaid
flowchart TD
  Find["Home, search, album, artist, mixtape"] --> Play["Play / Play next / Add to queue"]
  Play --> Url["GET /tracks/:id/stream-url<br/>2-hour token bound to track and user"]
  Url --> Stream["Full track, seek via Range (206)<br/>player survives navigation"]
  Stream -->|"listened >= 30 s<br/>(or whole track if shorter)"| Count["POST /tracks/:id/plays<br/>counted: true"]
  Stream -->|"same track again within 30 s"| NoCount["counted: false"]

  Find -->|"PUT/DELETE /me/likes/tracks/:id"| Like["Like / unlike track (204)"]
  Find -->|"PUT/DELETE /me/saved-albums/:id"| Save["Save / unsave album (204)"]
  Find -->|"PUT/DELETE /me/following/:artistId"| Follow["Follow / unfollow artist (204)<br/>new releases email E5 if newReleases on"]
  Find -->|"POST /reports"| Report["Report track, album or mixtape<br/>COPYRIGHT, OFFENSIVE, SPAM, OTHER"]

  Like --> Lib["/library tape shelf<br/>liked tracks, saved albums, followed artists,<br/>my mixtapes, shared with me"]
  Save --> Lib
  Follow --> Lib
  Count --> Hist["/history<br/>GET /me/history (date range, genre)<br/>GET /me/stats/top (my top 5, 30 days)"]
```

### 3.3 Mixtapes (as owner)

```mermaid
flowchart TD
  New["Create mixtape<br/>POST /playlists"] -->|"visibility PUBLIC while unverified"| Unv["403"]
  New -->|"201"| Edit["/mixtape/:id"]
  Edit -->|"PATCH /playlists/:id"| Meta["Title, description, visibility,<br/>cassette colour, allow duplicates"]
  Edit -->|"POST /playlists/:id/cover"| Cover["Cover, max 5 MB"]
  Edit -->|"POST /playlists/:id/tracks"| Add{"Track publicly visible?"}
  Add -->|"no"| A404["404"]
  Add -->|"already in list, duplicates off"| A409["409"]
  Add -->|"list has 500 tracks"| A422["422"]
  Add -->|"yes"| Added["Entry added, records who added it"]
  Edit -->|"DELETE /playlists/:id/tracks/:entryId"| Removed["Entry removed"]
  Edit -->|"drag and drop<br/>PUT /playlists/:id/tracks/order"| Reorder["New order saved"]
  Edit -->|"invite, change role, remove"| Collab["See section 6"]
  Edit -->|"DELETE /playlists/:id"| Del["204: entries and cover removed"]
```

Tracks that later become hidden or taken down stay in the mixtape but are marked unavailable.

## 4. Artist

Everything in section 3, plus the studio.

### 4.1 Release manager

```mermaid
flowchart TD
  Studio["/studio/albums<br/>GET /me/albums"] -->|"POST /albums"| Draft["DRAFT album<br/>visible to artist and admins only"]
  Draft -->|"POST /albums/:id/cover"| Cover["Cover: JPEG/PNG/WebP, max 5 MB,<br/>min 500x500, ratio 0.9-1.1"]
  Draft -->|"POST /albums/:id/tracks<br/>or /tracks/bulk (1-10)"| Tracks["Tracks: MP3/FLAC/WAV/OGG, max 20 MB,<br/>5 s to 20 min, code RTM-YYYY-NNNNNN"]
  Cover --> Quota{"Fits 500 MB quota?"}
  Tracks --> Quota
  Quota -->|"no"| Q413["413 with remaining bytes"]
  Quota -->|"crosses 90%"| E7["Email E7, alert on dashboard"]
  Quota -->|"yes"| Ready["Album being prepared"]

  Ready -->|"PATCH /albums/:id"| Design["Cassette designer<br/>colour + style, live tape preview"]
  Ready -->|"PATCH /tracks/:id"| TrackEdit["Title, explicit, lyrics,<br/>track number, featured artists"]
  Ready -->|"PUT /tracks/:id/audio"| Replace["Replace audio (DRAFT only)<br/>old file deleted, quota updated"]
  Ready -->|"PATCH /tracks/:id/visibility"| Hide["Hide / unhide track"]

  Ready -->|"POST /albums/:id/submit<br/>confirmRights: true"| Check{"Verified email, cover,<br/>at least one track?"}
  Check -->|"unverified"| S403["403"]
  Check -->|"missing items"| S422["422 listing each one"]
  Check -->|"ok"| Pending["PENDING_REVIEW<br/>email E3, locked for edits (409)"]
  Pending --> Admin["Admin decides, see 5.1"]
```

### 4.2 Release lifecycle

```mermaid
stateDiagram-v2
  [*] --> DRAFT: artist creates album
  DRAFT --> PENDING_REVIEW: artist submits
  PENDING_REVIEW --> PUBLISHED: admin approves (E4)
  PENDING_REVIEW --> REJECTED: admin rejects with reason (E4)
  REJECTED --> DRAFT: artist reopens
  PUBLISHED --> TAKEN_DOWN: artist unpublishes (E4)
  PUBLISHED --> TAKEN_DOWN: admin takes down with reason (E4)
  DRAFT --> [*]: hard delete
  REJECTED --> [*]: hard delete
  TAKEN_DOWN --> [*]: soft delete
```

- Approval with a release date today or earlier publishes immediately. A future date stays hidden until the 00:00 Asia/Jakarta `ReleasePublisherJob`, which then emails followers (E5).
- Any other transition answers 409. Every transition is written to the status log (`GET /albums/:id/status-log`) and shown as a timeline.
- What can be edited in each status is the edit-rules table in `PRODUCT_SPEC.md` US-07.

### 4.3 Dashboard

```mermaid
flowchart LR
  Dash["/studio"] --> Sum["KPIs: plays, unique listeners,<br/>new followers, new likes<br/>day / week / month vs previous"]
  Dash --> Series["Plays per day, followers per day<br/>(up to 366 days)"]
  Dash --> Top["Top 10 tracks"]
  Dash --> Status["Albums per status"]
  Dash --> Alerts["Alerts: storage >= 90%,<br/>falling track, recent rejection"]
  Weekly(["Monday 08:00"]) -->|"weeklyReport on"| E8["Weekly report email E8"]
```

All analytics endpoints use the artist's own id; passing another artist's `artistId` answers 403.

## 5. Admin

Everything in section 3 (except studio uploads), plus the admin area.

### 5.1 Release review

```mermaid
flowchart TD
  Queue["/admin review queue<br/>GET /admin/releases<br/>oldest first, filter genre and date"] --> Open["Open album, listen, read status log"]
  Open -->|"POST /admin/releases/:id/approve"| Date{"Release date <= today?"}
  Date -->|"yes"| Pub["PUBLISHED and visible<br/>E4 to artist, E5 to followers"]
  Date -->|"no"| Wait["Approved, hidden until the 00:00 job"]
  Open -->|"POST /admin/releases/:id/reject<br/>reason 10-500 chars"| Rej["REJECTED, E4 to artist"]
  Pub -.->|"later: POST /admin/releases/:id/takedown<br/>reason 10-500 chars"| Down["TAKEN_DOWN, E4 to artist"]
  Open -->|"wrong status"| C409["409"]
```

### 5.2 Reports, users, platform

```mermaid
flowchart TD
  Admin["/admin"] --> Reports["Reports<br/>GET /admin/reports (status, reason)"]
  Reports -->|"PATCH /admin/reports/:id"| Resolve["DISMISSED or ACTION_TAKEN with note<br/>409 if already resolved"]
  Resolve -.->|"if the album must go"| Takedown["Take down release, see 5.1"]

  Admin --> Users["Users<br/>GET /admin/users (q, role, suspended)"]
  Users -->|"PATCH /admin/users/:id<br/>suspended: true"| Susp["Suspended: refresh tokens revoked,<br/>next request 403"]
  Users -->|"suspended: false"| Unsusp["Unsuspended"]
  Users -->|"own account"| Self["409"]

  Admin --> Stats["GET /admin/stats<br/>users by role, albums by status,<br/>open reports, plays today"]
  Admin --> Analytics["Any artist's analytics<br/>?artistId= required (400 without)"]
  Daily(["Daily 07:00"]) --> E9["Admin digest email E9"]
```

## 6. Mixtape collaboration (any logged-in role)

```mermaid
sequenceDiagram
  actor O as Owner
  participant API as Ritmo API
  actor I as Invitee
  O->>API: POST /playlists/:id/collaborators {username, role}
  Note right of API: 404 unknown user, 409 already invited, 422 over 20
  API-->>I: email E6 + in-app invite
  I->>API: GET /me/invites
  alt accept
    I->>API: POST /me/invites/:playlistId/accept
    Note right of I: now EDITOR or VIEWER, mixtape in "shared with me"
  else decline
    I->>API: POST /me/invites/:playlistId/decline (204)
  end
  O->>API: PATCH /playlists/:id/collaborators/:userId {role}
  O->>API: DELETE /playlists/:id/collaborators/:userId (remove)
  I->>API: DELETE /playlists/:id/collaborators/:userId (leave, self)
```

| Playlist role | View private | Add, remove, reorder tracks | Edit details | Manage collaborators | Delete |
| --- | --- | --- | --- | --- | --- |
| Owner | Yes | Yes | Yes | Yes | Yes |
| Editor (accepted) | Yes | Yes | 403 | 403 | 403 |
| Viewer (accepted) | Yes | 403 | 403 | 403 | 403 |
| Anyone else, including pending invitees | Public or unlisted only, else 404 | 403 | 403 | 403 | 403 |
