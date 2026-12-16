# Ritmo: Open Questions

Every item has a default, so no item blocks the backend. When an answer arrives, record it in `DECISIONS.md`, update the affected document, and delete the row here.

## A. Ask the lecturer (before or during day 1)

| # | Question | Default used | If the answer differs |
| --- | --- | --- | --- |
| Q1 | Is Prisma acceptable, or does the course expect TypeORM? | Prisma 6 | Data access code changes; contract and tests stay |
| Q2 | Is this custom project accepted at Advanced-equivalent complexity, and which bonus applies? | Treated as Advanced-equivalent with innovation bonus potential | Scope may be trimmed using the cut lines |
| Q3 | Is a React + Three.js frontend acceptable for the presentation, and is a 2D fallback needed for grading machines? | Yes; Lite mode exists anyway | None |
| Q4 | Must the project use `pnpm`? (The brief mentions `pnpm test:cov`.) | pnpm 10 | Script names stay the same with npm |
| Q5 | Is Docker allowed for PostgreSQL and Mailpit during grading? | Yes | README adds native install steps |
| Q6 | Deadline and maximum video length? | Unknown | Adjust frontend iteration count |

## B. Product and design decisions still open (frontend phase)

| # | Question | Default |
| --- | --- | --- |
| Q7 | Guest preview cap is approximate for variable-bitrate files. Acceptable? | Accept; mention in the video. Alternative later: pre-cut 30 s preview files with ffmpeg at upload |
| Q8 | Where do the 3D models come from: authored in Blender, or CC0 bases modified? | Blockout first, then authored; CC0 only with credits |
| Q9 | Which fonts (display, body, handwriting)? | OFL fonts chosen in F0, for example a condensed sans for display, a neutral sans for body, a marker-style hand for labels |
| Q10 | Should liked tracks also appear as an automatic "Liked songs" mixtape? | No, separate list |
| Q11 | Should unlisted mixtapes get a shareable short link? | No, the normal URL is enough |
| Q12 | Do we show VU meters (Web Audio analyser) in the deck? | Optional in F3, off in Lite mode |
| Q13 | Sound effects (tape click, eject)? | Off by default, toggle in settings, only if time allows |

## C. Known limitations accepted for this project

| # | Limitation | Reason |
| --- | --- | --- |
| L1 | Request waits for SMTP because events are awaited | Deterministic tests; Mailpit is instant locally |
| L2 | Search uses `ILIKE`-style `contains`, no full-text ranking | Enough for demo scale |
| L3 | Bulk upload is not atomic across files | Simpler; behaviour documented in Swagger |
| L4 | One extra database query per authenticated request | Immediate suspension and role changes |
| L5 | No email change flow | Out of scope |
| L6 | Admin cannot edit artists' metadata, only approve, reject, take down | Clear separation of roles |

## D. How to resolve

1. Ask Q1-Q3 first; they can change what is built.
2. Settle B-items during frontend iterations F0-F2.
3. Record the answer as an ADR, update documents, delete the row.
