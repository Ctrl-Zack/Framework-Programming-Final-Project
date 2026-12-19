# Ritmo: Frontend Refinement Plan (R0-R7)

A refinement pass on the finished F0-F7 frontend. It changes the look and the layout, not the features: every user story (US-01..US-12) keeps working, every 3D interaction keeps its DOM twin, Lite mode keeps full functionality, and the backend and API contract stay untouched.

Status: **approved 2026-12-19**, R0 to R2 done, R3 next. The decisions (section 9) are ADR-073 to ADR-078 (ADR-079 and ADR-080 record how R1 and R2 were built); iterations are tracked in `PROGRESS.md`; `FRONTEND_PLAN.md` points here where this plan supersedes it. Section 11 is the visual audit of the running app (2026-12-19) that this plan answers; its phased plan (11.5) orders the work inside R0-R7.

Commit prefix: `r0:` ... `r7:` (for example `r2: add the three-panel layout`).

## 1. Goals

1. **Three panels, like the reference** (`docs/REF/image.png`): a library panel on the left, the page in the middle, a "Now playing" panel on the right, a player bar along the bottom, a slim top bar with home and search.
2. **Liquid glass UI**: frosted, glossy, translucent panels over a dark, slightly cold background with soft depth (ADR-073).
3. **Realistic lighting on the 3D assets**: physically based materials, a proper studio environment, soft shadows, tone mapping.
4. **Vertical tape lists**: the horizontal shelf (two rows of six, ADR-069) goes away. Lists are vertical, like the reference's track list, and **the cassettes are the rows**: each row is a tape seen edge-on, stacked in a rack.

## 2. Mood reference

The image prompt below is the target mood, kept here verbatim as the reference for colour, material and composition decisions:

> mobile app UI, liquid glass aesthetic, frosted and glossy surfaces, soft lighting with blue tones, smooth gradients, dynamic composition with depth, modern and sleek mood, digital rendering technique
>
> Negative: low contrast, harsh shadows, cluttered layout, pixelation, watermark, overly saturated colors, flat design, jagged edges
>
> Parameters: --ar 9:16 --style raw --stylize 250

What it means for Ritmo:

| Prompt | In the app |
| --- | --- |
| liquid glass, frosted and glossy | Panels with `backdrop-filter: blur + saturate`, a translucent fill, a bright 1 px top edge (specular), a soft inner glow |
| soft lighting with blue tones | Dark neutral background with a slight cool tint and faint, blurred cool light blobs (ADR-073: "dark, a little cold", not navy); cool key light in 3D |
| smooth gradients, depth | Layered surfaces: background -> glass panels -> raised glass (menus, player) -> 3D tapes in front |
| modern and sleek | Fewer borders, more spacing, large sentence-case hero titles (reference: "My Chemical Romance") |
| --ar 9:16 | The phone layout is a first-class target (section 7), not a squeezed desktop |
| Negative: low contrast | Glass is never so clear that text drops below WCAG AA (4.5:1 body, 3:1 large) |
| Negative: harsh shadows | Large, soft, low-opacity shadows only; soft contact shadows under 3D tapes |
| Negative: overly saturated | Muted blues for the chrome; the only strong colours are the tapes' own `cassetteColor` |
| Negative: flat design, jagged edges | Every 3D view antialiased at DPR up to 1.75; rounded radii everywhere (12-28 px) |

## 3. The reference layout, mapped to Ritmo

| Reference (`image.png`) | Ritmo |
| --- | --- |
| Top: home button, centred search pill, account on the right | Glass top bar: logo, home button, centred search pill (same `role="search"` form), invites bell with count, avatar menu (settings, studio / admin, log out) |
| Left: "Your Library" with Create, filter chips, search-in-list, sort, list of items | **Collection panel**: title "Your tapes", Create mixtape button, chips `Mixtapes` `Albums` `Artists` `Liked`, filter-in-list field, sort (recent / A-Z), rows for saved albums, my and shared mixtapes, followed artists, Liked tracks pinned on top |
| Centre: hero with a big title over artwork, play / shuffle / follow / more row, "Popular" track list | **Main panel** (the routed page): glass hero with a large title over a blurred, tape-coloured gradient of the cover; action row (big round play, shuffle, save / follow, more); the vertical **tape rack** for tracks |
| Right: artist image, current track, lyrics preview, about the artist | **Now playing panel**: the current tape in 3D (reels spin, packs follow progress), title and artist, like button, "About the artist" (avatar, bio, followers: from `GET /artists/:slug`), "Next in queue" (first few queue items, a link opens the full queue). No lyrics: the API has none |
| Bottom: now playing, transport and progress, volume and extras | **Player bar** in raised glass: same controls as today (queue, deck, volume, shuffle, repeat), plus a toggle for the Now playing panel |

The tape deck panel (ADR-067) stays: the deck button in the player bar or in the Now playing panel opens it over the main panel, as today.

## 4. Liquid glass design system (R1)

### 4.1 Tokens

The token spec is in section 11.4 (it came out of the visual audit and replaces the first draft that was here).

### 4.2 The library: Liquid Glass for the Web (liquidglass.dev)

The glass comes from **Liquid Glass for the Web** (https://liquidglass.dev, repo `gentpan/liquidglass`, MIT). What its site and README say (read 2026-12-19):

- Two dependency-free ES modules: `liquid-glass.js` (the refraction engine: `createGlass(element, options)`, `createSpring`, `renderLensMap`) and `components.js` (custom elements built on it). An optional third, `glass-webgl.js`, draws the same lenses in WebGL.
- Elements: `<lg-button>`, `<lg-panel>`, `<lg-switch>`, `<lg-slider>`, `<lg-segmented>`, `<lg-navbar>`, `<lg-menubar>` / `<lg-menu>`, `<lg-dock>`, `<lg-lens>`, plus a `toast()` function.
- Optics attributes on every glass element: `refraction` (0-60 px), `bezel` (0.1-1), `curvature` (2-6), `ior` (1.3-2), `chroma` (0-0.3), `blur` (0-8 px), `specular` (0-1), `specular-width` (1-4), `light-angle` (-180..180, -90 = from the top). Default values are not documented; we set them explicitly.
- Theme through CSS custom properties: `--lg-accent`, `--lg-on`, `--lg-surface`, `--lg-track`, `--lg-tint`, `--lg-tint-strong`, `--lg-indicator`, `--lg-text`, `--lg-on-glass`, `--lg-shadow-1/2`, `--lg-fallback` (default `blur(16px) saturate(1.6)`), `--lg-toast-top`.
- **How it works**: an SVG `feDisplacementMap` applied with a plain CSS `filter` bends an aligned **copy of the backdrop** (a container marked `data-lg-backdrop`: its CSS background, or an image inside it). That refracts the same in Chromium, Safari and Firefox. Bending *arbitrary* DOM behind the glass (`backdrop-filter: url()`) works in Chromium only; elsewhere it falls back to the frosted `--lg-fallback`. SVG filters cannot read `<canvas>` content.
- Accessibility built in: switches, sliders and segmented controls are native inputs or radios with an `aria-hidden` glass copy on top; menus and segmented controls follow the usual keyboard patterns; `prefers-reduced-motion` makes springs jump; `prefers-reduced-transparency` makes glass an opaque tint; toasts use a polite live region.
- WebKit caps the size of a filter's input: big glass areas may break into tiles. Keep refracting areas small.

Not stated anywhere, so R0 checks it in a short spike before anything depends on it: an npm package (there is none listed), React usage (the docs' React section is empty), attribute vs property binding under React 19, TypeScript types, a version number or release (the repo is young: 5 commits), and the `glass-webgl.js` API.

### 4.3 Two tiers of glass

The library's refraction suits **small controls** over a **known backdrop**; it does not suit the large panels, which sit over the 3D canvas and would hit the WebKit size cap. So Ritmo uses two tiers that share one look (same tint, edge highlight, light angle from the top):

| Tier | Made with | Used for |
| --- | --- | --- |
| **Liquid** (refracting) | `lg-*` elements through React wrappers | Buttons (big play button, action row, primary buttons), filter chips and tabs (`lg-segmented`: collection chips, library tabs, search type, analytics 7/30/90), switches (Lite mode, email preferences), the volume slider (`lg-slider`), the avatar and track menus (`lg-menu`), the phone tab bar (`lg-navbar`), the floating mini player (`lg-panel`), dialogs (`lg-panel`) |
| **Frosted** (CSS) | Our own utilities in `index.css`, matching the library's `--lg-fallback` | The large surfaces: top bar, collection panel, main panel, Now playing panel, player bar, the deck panel, cards, rows |

Frosted utilities (`@utility` in `index.css`, replacing `bg-shelf border-shelf-line`):

- `glass`: translucent fill (`--lg-tint` on the Night base), `backdrop-filter: blur(16px) saturate(1.6)` (the library's fallback, so both tiers frost the same), 1 px stroke, inset top highlight, a faint top-to-bottom gradient (light from above), soft outer shadow (`0 20px 60px rgb(0 0 0 / 0.35)`).
- `glass-raised`: stronger tint, for the player bar and popovers that are not `lg-*`.
- `glass-row`: clear at rest, tinted on hover and for the current row.
- Fallbacks: `@supports not (backdrop-filter: blur(1px))` and `prefers-reduced-transparency: reduce` give opaque Case-coloured panels, as the library does for its tier.

### 4.4 Integration rules

- **Vendored, never loaded from a CDN.** The two modules (and `glass-webgl.js` only if R0 shows we need it) are copied into `frontend/src/vendor/liquidglass/` with their `LICENSE` and a `SOURCE.md` naming the commit they came from. Updating means copying a newer commit on purpose. Credited with the other third-party assets.
- **React wrappers** in `src/components/glass/` (`GlassButton`, `GlassSegmented`, `GlassSwitch`, `GlassSlider`, `GlassMenu`, `GlassNavbar`, `GlassPanel`): each renders the `lg-*` element, sets properties and attaches event listeners through a ref (`addEventListener('change', ...)`), so it does not depend on how React maps props to custom elements, and exposes a normal typed React API (`value`, `onChange`, `disabled`, ...). A `glass.d.ts` declares the elements for JSX. Pages use the wrappers, never `lg-*` directly. One file (`components/glass/optics.ts`) holds our optics values, so the look is tuned in one place.
- `components.js` is imported once, on the client, in `main.tsx`.
- **The backdrop** is the app's background layer (section 4.5), marked `data-lg-backdrop` with an empty value (its own CSS background). That is why the background is drawn as one CSS `background` (layered radial gradients), not as child elements.
- **Theme**: `--lg-*` set on `:root` for the dark, slightly cold look: `--lg-text` and `--lg-on-glass` light, `--lg-tint` a dark Case tint so white text stays AA, `--lg-accent` = our accent, `--lg-fallback` as above.
- **Tests**: jsdom cannot run SVG filters, so Vitest mocks the vendor module; the wrappers' tests check that values and events pass through. Playwright runs the real elements (Chromium) and still finds the native inputs inside them by role and label.
- **Escape hatch**: if the library fails the R0 spike or breaks a control, the wrapper renders our frosted CSS version of that control instead; pages do not change.

### 4.5 Layers and background

Glass over a WebGL canvas needs a layer order the current layout does not have (today the canvas sits behind an opaque page). With frosted panels, a tape drawn behind the main panel would be blurred too. So the frame is built in four layers:

1. **Background** (`data-lg-backdrop`): the dark cool base (`#0f1115`) with three large, faint radial gradients (cool grey-blue, steel, a trace of violet) drifting slowly through `background-position` (still with reduced motion). The gradient nearest the main panel takes the **current page's tape colour**, mixed 20% into the base so it never gets loud, fading over 600 ms on page change.
2. **Glass surfaces**: the frosted panel backgrounds only, drawn in a fixed grid with the same areas as the layout.
3. **3D canvas**: the one `<Canvas>` (FRONTEND_PLAN 5.4), now above the surfaces, so tapes sit sharp *on* the glass, still clipped to their panel (R2).
4. **Content**: the panels' text and controls, transparent, above the canvas; the canvas keeps `pointer-events: none` with events from `#root`, as today.

The liquid-tier controls refract layer 1 only, not the canvas (SVG filters cannot read it). Over a tape they show the frosted fallback, which is acceptable: controls rarely sit on top of a tape.

### 4.6 Components to restyle

`Button` (on `GlassButton`), `TextField`, `Dialog` (on `GlassPanel`; keeps our focus trap), `Toaster` (keeps our store and live region; styled as a glass panel, not the library's `toast()`, so there is one announcer), `Cards`, `Pagination`, `Skeleton` (glass shimmer), `FilePicker`, `TapeColorPicker`, `TapeStylePicker`, the track menu, the studio charts (the amber "deck display" of ADR-071 becomes a cyan display on dark glass; the "VU lamps" keep green / amber / red), status chips, the admin tables.

### 4.7 Typography

See section 11.4. In short: one variable family for display and UI (Bricolage Grotesque, OFL), sentence case everywhere, Caveat only where a hand would write on a tape. Inter and Oswald go (the audit's detector flags Inter as overused; Oswald's all-caps headings are the loudest generic tell in the current UI).

## 5. Realistic lighting for the 3D assets (R4)

Today (`three/StudioLights.tsx`, `three/materials.ts`): an ambient light, one directional light, a 64 px environment of two `Lightformer`s **built again in every View** (each one runs the PMREM prefilter, the 1.4 s first-visit stall noted in ADR-072), and `MeshStandardMaterial` for most surfaces.

### 5.1 Renderer

- Tone mapping `AgXToneMapping` (three 0.182), exposure tuned once (start 1.0); output in sRGB (already the default).
- Physically based light units are already the default in three 0.182; light intensities are re-tuned for them.
- Shadows on, `PCFSoftShadowMap`, only for the lights that cast them (section 5.3).

### 5.2 One shared environment

- A procedural **studio environment** built once per visit: three.js `RoomEnvironment` (shipped with three, no download, no licence question) plus our own softboxes, prefiltered once with `PMREMGenerator`, stored in a module-level cache and given to every View with `<Environment map={...} />`. This replaces the per-View `Environment` and removes the repeated prefilter.
- Softboxes (as `Lightformer`s inside the one environment): a large cool-white key above and in front (the long strip that gives CHROME its streak), a blue rim from behind-left to match the UI, a faint warm fill from below-right so the plastic does not look dead.
- Optional later: a self-hosted CC0 studio HDRI (1k, under 1.5 MB) if the procedural room still looks synthetic. Not in this plan unless asked (Q7).

### 5.3 Lights and shadows

- No ambient light (the environment does that job). One directional key light with a soft shadow map (1024 px, small radius) for self-shadowing on the deck (lid, buttons) and the single large tapes.
- `ContactShadows` (drei, rendered once, `frames={1}`) under the single tapes (album hero, Now playing, studio designer, auth) and under the deck.
- The rack (section 6) gets no real-time shadows; each row has a baked soft shadow quad under its tape.

### 5.4 Materials (`three/materials.ts`, the cassette and deck scripts)

| Surface | Now | After |
| --- | --- | --- |
| Shell CLASSIC | Standard, roughness 0.7 | Physical: roughness 0.55, `clearcoat 0.2` (moulded plastic sheen), `ior 1.49`, a faint procedural micro-bump (canvas noise normal map, 256 px, generated at runtime) |
| Shell CHROME | Physical, metalness 0.6 | Physical: metalness 1, roughness 0.12, clearcoat 1; colour as the metal tint |
| Shell METAL | Standard, smoked | Physical: dark tinted, metalness 0.8, roughness 0.3, `anisotropy 0.6` (brushed look) |
| Shell CLEAR | Opacity 0.35 | Physical `transmission 1`, `thickness 0.4`, `roughness 0.08`, `ior 1.49`, `attenuationColor` = the tape colour, on the single large tapes only; the rack keeps the cheap opacity version (Q8) |
| Window | From the GLB | Physical transmission glass on large tapes, opacity on the rack |
| Label | Standard, roughness 0.9 | Physical: roughness 0.85, `sheen 0.3` (paper fibre); METAL keeps its sheen |
| Screws, reel hubs | From the GLB | Physical metal, roughness 0.35 |
| Tape packs | From the GLB | Dark brown, roughness 0.4 (magnetic tape has a soft gloss) |
| Deck body / buttons | From the GLB | Brushed metal panel (anisotropy), rubber buttons (roughness 0.9), glass VU windows |

All materials keep `envMapIntensity` tuned against the shared environment. Materials that the model scripts write (`scripts/make-cassette.mjs`, `make-deck.mjs`) are changed there and the models rebuilt with `pnpm models`; node names (FRONTEND_PLAN 4.1) do not change.

### 5.5 Costs and guards

- Transmission adds a render pass per View that has it: at most two such Views on screen (album hero and Now playing). Low-power GPUs (`renderer.capabilities` / a quick frame-time probe on the first draws) fall back to the opacity versions.
- `CompileFirst` keeps hiding a View until its shaders are compiled; the shared environment makes the second and later Views appear almost at once.
- Budgets of FRONTEND_PLAN 4.2 still hold: 60 fps on an integrated GPU at DPR 1.75, draw calls under 150.

## 6. Vertical tape lists: the cassette rack (R5)

### 6.1 The idea

Lists are vertical, like the reference's "Popular" list. Each row **is a cassette**, stacked like tapes in a vertical rack, seen edge-on: a long, thin tape body (the spine, in the tape's `cassetteColor` and `cassetteStyle`) with a paper spine strip that carries the row's text.

```
 ┌───────────────────────────────────────────────────────────────┐
 │ ▕ 1 ▏  Blue Hour Static             · Kaset Biru     3:41  ♡ ⋯│  <- tape spine, colour of its album
 ├───────────────────────────────────────────────────────────────┤
 │ ▕ 2 ▏  Paper Moon Drive             · Kaset Biru     2:41  ♡ ⋯│
 ├──────────────────────────────────────────────────────────────┐│
 │ ▕ ▶ ▏  Now Playing Track  (pulled out 8 px, glowing edge)      │  <- current track slides out of the rack
 ├──────────────────────────────────────────────────────────────┘│
 │ ▕ 4 ▏  …                                                       │
 └───────────────────────────────────────────────────────────────┘
```

- **Rest**: tapes sit flush in the rack, lit from above, each with a soft shadow on the one below.
- **Hover / focus**: the tape slides out toward the viewer a little and tilts up a few degrees, so its top face catches the light (the vertical version of today's shelf pull-out).
- **Playing**: the current tape stays pulled out, its edge glows in its own colour, and a small equaliser (DOM) replaces the number. Reduced motion: no slide, the state shows by the glow and the icon.
- **Click**: same action as today's row (track: play from here; album / mixtape: open it).

### 6.2 What becomes a rack

Recommendation (Q2):

| List | Row = | Where |
| --- | --- | --- |
| Tracks | One tape per track, in its album's colour and style | Album page, mixtape page (with drag reorder: the tape moves with the row), artist top tracks, home "Trending" |
| Albums | One tape per album | Home "New releases" (replaces the shelf), library Albums, artist discography |
| Mixtapes | One tape per mixtape | Library Mixtapes |
| Collection panel (left) | Small 2D CSS spines, not 3D | Too many rows and too narrow for 3D; same look in flat form |
| Search, history, admin, studio tables | Glass rows without 3D | Speed (FRONTEND_PLAN 6 already says "None (speed)" for search) |

### 6.3 How it is built

- **Geometry**: a new scripted model `spine.glb` (`scripts/make-spine.mjs`, like the other models) with three parts so a row of any width never looks stretched: `SpineCapL`, `SpineMid` (scaled on X to the row width), `SpineCapR`, plus `SpineLabel` (the paper strip, UV 0-1). The caps carry the ridges and screw heads of a real tape edge. Added to the naming contract in FRONTEND_PLAN 4.1.
- **One View per list**, not per row. An **orthographic camera** where 1 unit = 1 CSS pixel, slightly rotated (a few degrees down) for depth: row positions come straight from the DOM rows' `getBoundingClientRect`, so the 3D tapes line up exactly under the DOM text (the same "DOM twin on top" idea as the shelf rails, ADR-069, without the percentage maths).
- **Instancing**: one `InstancedMesh` per part and style (4 styles x 4 parts = at most 16 draw calls for the whole list), colour per instance. Only rows inside the viewport plus a small overscan get an instance; long lists (50 mixtape entries) stay cheap.
- **Text stays DOM**: number, title, artist, album, plays, duration, like and more buttons are the real row (keyboard, screen readers, links, menus unchanged). The spine label in 3D is a plain paper strip; no per-row texture.
- **Lite mode, phones without 3D, before the 3D chunk loads**: the same rows with a CSS spine (gradient body in `cassetteColor`, paper strip, ridged caps as pseudo-elements). The layout does not jump when 3D arrives because the DOM rows are identical.
- `TrackList` keeps its API; it gains a `rack` prop (on by default where the table above says so). `TapeShelf` is replaced by `TapeRack` for album and mixtape lists.

### 6.4 What is removed

`shelf.glb`, `scripts/make-shelf.mjs`, `three/Shelf3D.tsx`, `three/ShelfView.tsx`, `three/models/shelf.ts`, `lib/shelfLayout.ts` (and its test), `components/TapeShelf.tsx` (and its test). A new ADR supersedes ADR-069. The "12 visible 3D cassettes" budget (FRONTEND_PLAN 4.2) is replaced by "one rack View per list, instanced, up to 40 visible tapes".

## 7. Responsive behaviour

| Width | Layout |
| --- | --- |
| 1280 px and up | Three panels: collection (280-340 px, resizable later if wanted) / main / Now playing (320-380 px, can be closed) |
| 1024-1279 px | Collection + main; Now playing opens as a glass overlay panel from the right (toggle in the player bar) |
| 768-1023 px | Collection collapses to an icon rail of tape spines (like ADR-072's icon sidebar); Now playing as overlay |
| Under 768 px (the 9:16 target) | One column. A floating glass mini player above a glass bottom tab bar (Home, Search, Your tapes, more). Tapping the mini player opens Now playing as a full-screen sheet with the 3D tape large, the transport and the deck button. The rack stays (2D spines by default on phones, Q2) |

The skip link, focus order, the Menu dialog's accessibility (ADR-072) and the deck panel carry over.

## 8. Iterations

Each iteration: build, check against its acceptance list, run Vitest and the Playwright smoke tests, look at it in the browser (wide, tablet, phone), stop for review.

### R0. Decisions and baseline (0.5 day)
- Answer the questions in section 9; write the ADRs; update `FRONTEND_PLAN.md` (sections 3, 4, 5.4, 6) and add R0-R7 rows to `PROGRESS.md`.
- Capture "before" screenshots of Home, Album, Mixtape, Library, Studio, Deck at the three widths, and note Lighthouse accessibility and the Perf panel numbers, to compare against at the end.
- **Liquid glass spike** (section 4.2, the unknowns): vendor the modules at a pinned commit; one `GlassButton` and one `GlassSegmented` wrapper on a scratch route; check in Chrome, Edge and Firefox (and Safari if a Mac or iPhone is available): refraction over the background, keyboard use, screen reader names, reduced motion and transparency, React 19 property and event binding, Vite build, and the CSP of the built app.
- **Accept:** documents agree with each other; baseline recorded; spike result written down (keep the library, or fall back to frosted CSS for some controls).

**R0 result (2026-12-19): keep the library.**

- Baseline: screenshots in `docs/REF/baseline-r0/` (Home, Library, Mixtape, Album while playing, Deck, Studio at 1440, 768 and 390 px wide, all on the cool palette). Lighthouse accessibility on the production build, signed in: Home 100, Album 100, Studio 100. One unweighted audit, `label-content-name-mismatch`, fails on Home and Album: the row play buttons are named "Play <title>" but show only the row number. R3 fixes it with the new rows. The Perf panel (`?perf`) showed only zeros in headless Chromium, so the draw-call numbers must be read in a normal browser window at the start of R1.
- Spike page `/dev/glass` (development only; not in the production bundle, checked in `dist/`). Wrappers: `GlassButton` uses the library's `Surface` class on our own `<button>`, because `<lg-button>` moves its children, which React cannot update. `GlassSegmented` renders `<lg-segmented>` with React-rendered `<button>` options.
- Results in Chromium, Edge and Firefox (Playwright; Safari not available):
  - Click, Enter and Space press the button. Disabled stays disabled.
  - The segmented control has role `radiogroup` with its name and three `radio`s, and a single tab stop. The arrow keys move the choice and focus, a click selects, and React receives `change`. A value set from outside moves the pill without emitting `change`.
  - Over a `data-lg-backdrop` background the glass refracts in every engine (copy mode); a striped test strip shows the bend at the rim. Over the WebGL canvas, Chromium refracts the tape through `backdrop-filter`; the others get frosted glass.
  - Reduced motion: the pill jumps straight to its place. No page errors.
- Build and checks: `pnpm build`, lint, Vitest 133/133, Playwright 3/3.
- React 19 notes for R1:
  - Set the first value with `aria-checked`, not a `value` prop. React would set `value` as a property, and the element's setter fails before the element is built.
  - A changed option list needs a new element (`key`).
  - The library injects its CSS only when one of its own elements connects, so `glass.css` copies the `Surface` rules.
- CSP: the built app sets no Content-Security-Policy today (only the backend console has one). If one is added, it needs `img-src data:` for the displacement maps.
- Not verified: Safari / WebKit, a real screen reader (only the accessibility tree was checked), and `prefers-reduced-transparency` (no browser here supports emulating it).

### R1. Liquid glass foundation (1-1.5 days)
- Vendor folder, `glass.d.ts`, the wrappers in `components/glass/`, `optics.ts`, the `--lg-*` theme (4.2-4.4).
- Tokens and frosted utilities (4.1, 4.3), the background layer as the `data-lg-backdrop` (4.5), fallbacks, typography (4.7).
- Restyle the shared components (4.6). The current two-column layout stays for now, so this can be checked on its own (the four-layer order arrives with R2).
- Vitest for the wrappers (value in, event out, disabled) with the vendor module mocked.
- **Accept:** every text and control meets AA on glass (checked with the browser's contrast tool on Home, Album, Studio and a dialog); the liquid controls refract the background in Chromium and Firefox and work by keyboard alone; reduced transparency and no-`backdrop-filter` show opaque glass; no layout shifts; Lighthouse accessibility stays 100 on Home, Album and Studio; no request leaves for liquidglass.dev (Network tab).

### R2. Three-panel shell (1-1.5 days)
- The four layers of 4.5: background, glass surfaces, the 3D canvas moved above them, content.
- New `AppLayout`: glass top bar (home, search pill, invites bell, avatar menu), collection panel, main panel, Now playing panel, player bar (section 3).
- Collection panel: chips, filter-in-list, sort, rows from the existing library endpoints (saved albums, mixtapes, shared mixtapes, followed artists, liked tracks); 2D spines; pagination by "Show more" at the bottom. The Library page stays for the full view (Q5).
- Now playing panel: 3D tape (existing `TapeView` with `spinning` and `progress`), title, artist, like, About the artist (`GET /artists/:slug`, cached), Next in queue, deck button; empty state when nothing plays; close / reopen remembered in the `ui` store.
- 3D Views are clipped to the panel that holds them, so a tape scrolling out of the main panel does not draw behind the glass top bar or the side panels.
- **Accept:** every route renders in the new frame; the collection panel reaches every saved item by keyboard; Now playing follows the queue; Esc and focus behave as before; smoke tests green.

### R3. Page restyles and hero headers (1 day)
- Hero header component (big title, subtitle, meta line, tinted from the tape colour) on Album, Artist, Mixtape, Library and Home; action row with the large round play button.
- Studio and admin pages in glass; charts re-themed.
- **Accept:** each page matches the reference structure (hero, action row, list); no missing actions compared with before (checked against the US-01..US-12 walkthrough).

### R4. Realistic lighting (1-1.5 days)
- Section 5: renderer settings, shared environment, lights, contact shadows, materials, model script updates and `pnpm models`.
- Low-power fallback for transmission.
- **Accept:** side-by-side screenshots of each style (CLASSIC, CHROME, METAL, CLEAR) in the album hero and the deck show soft, believable reflections and shadows without blown highlights; the first-visit stall is shorter than the baseline (one prefilter instead of one per View); 60 fps while reels spin on an integrated GPU; no console errors; draw calls under 150.

### R5. The cassette rack (2 days)
- Section 6: `spine.glb` and its script, `three/Rack3D.tsx`, `three/RackView.tsx`, `components/TapeRack.tsx`, the CSS spine, `TrackList` `rack` prop, the mixtape drag reorder with tapes following the rows.
- Replace the home shelf and the library shelf; remove the shelf files (6.4).
- Unit tests: row-to-instance mapping, visible-range culling, CSS spine fallback rendering; existing `TrackList` tests still pass unchanged.
- **Accept:** keyboard alone reaches and plays every row; hover / focus / playing states as in 6.1; reorder of 50 entries stays smooth with the tapes following; scrolling a 50-row list stays at 60 fps; Lite mode shows the same list in 2D with no missing action.

### R6. Phones and tablets (1 day)
- Section 7: overlay Now playing, icon rail, phone bottom tab bar, floating mini player, full-screen Now playing sheet.
- **Accept:** at 390 x 844 every user story still works; tap targets at least 44 px; the sheet traps and returns focus; no horizontal scrolling.

### R7. Quality pass (0.5-1 day)
- Re-run the F7 checks: keyboard-only walk, screen reader labels, contrast, reduced motion and reduced transparency, Lighthouse, bundle size (3D chunk stays lazy; main bundle stays under 250 kB gzip), WebGL context loss when navigating fast.
- "After" screenshots next to the R0 baseline.
- **Accept:** Lighthouse accessibility at least 90 (target 100) on Home, Album and Studio; all Vitest and Playwright green; `PROGRESS.md` updated.

After R7, continue with F8 (demo readiness) so the demo shows the new look.

## 9. Decisions

Answered by the user on 2026-12-19: every recommendation below was accepted (Q1: edge-on rack; Q4: Bricolage Grotesque). Recorded as ADR-073 (colour), ADR-074 (plan, frame, Q5, Q6, Q10), ADR-075 (liquid glass, Q11-Q14), ADR-076 (type, Q4), ADR-077 (lighting, Q7, Q8) and ADR-078 (rack, Q1, Q2, Q9).

| # | Question | Decision |
| --- | --- | --- |
| Q1 | Rack row form: (A) tapes seen **edge-on**, stacked like a rack, text on the spine, or (B) small tapes **face-on** at the start of each row, like the reference's cover thumbnails, overlapping slightly as a stack? | **A.** It makes the cassette the row itself, which is what you asked for; B is closer to the reference but the tape becomes a thumbnail again |
| Q2 | Which lists become 3D racks? | Track lists on Album, Mixtape, Artist and Home; album / mixtape lists on Home, Library and Artist. Collection panel, search, history, admin and studio tables in 2D (6.2). Phones: 2D spines |
| Q3 | Colour direction: drop the warm "late-80s bedroom" palette (FRONTEND_PLAN 3) for the cool blue glass one? | **Yes.** Tapes keep their own colours, which now stand out more; Caveat on labels keeps some tape character |
| Q4 | Type: replace Inter and Oswald with one variable family (Bricolage Grotesque) in sentence case, Caveat kept for tape labels (11.4)? | **Yes.** Inter is flagged as overused, uppercase Oswald flattens the hierarchy (F3); one family with real weight and size steps gives a clearer hierarchy than two that compete |
| Q5 | With the collection panel always visible, keep the `/library` page? | **Keep it** as the full, tabbed view with pagination; the panel is the quick list |
| Q6 | Now playing panel: no lyrics (the API has none). Contents: 3D tape, title / artist, like, About the artist, Next in queue, deck button. OK? | **Yes.** Adding lyrics would need a backend change and an ADR, so it is out |
| Q7 | Environment: procedural studio (`RoomEnvironment` + our softboxes), or a downloaded CC0 HDRI? | **Procedural**: no download, no licence to track, one prefilter; HDRI only if it still looks synthetic after R4 |
| Q8 | CLEAR tapes: real glass (transmission) instead of plain opacity? FRONTEND_PLAN 3 says opacity "to stay cheap" | **Transmission on the single large tapes only** (album hero, Now playing, studio designer), opacity in the rack; opacity everywhere on low-power GPUs |
| Q9 | The home shelf (ADR-069) and its files are removed, replaced by the rack. OK? | **Yes** (6.4); new ADR supersedes ADR-069 |
| Q10 | Do R0-R7 before F8? | **Yes**, so the demo recording shows the final look |
| Q11 | Background tint from the current page's tape colour (4.5)? | **Yes**, mixed 30% into blue, faded on page change, still with reduced motion |
| Q12 | liquidglass.dev has no npm package: vendor its two MIT modules into `src/vendor/liquidglass/` at a pinned commit? | **Yes.** No CDN at run time (same rule as Draco), the version cannot change under us, and the licence travels with the code |
| Q13 | Use the library's refraction only on small controls and keep the large panels frosted CSS (4.3)? | **Yes.** Its refraction cannot see the 3D canvas, and WebKit tiles large filtered areas; both tiers share one tint and highlight, so they read as one material |
| Q14 | Replace our track menu (`<details>`) and avatar menu with `lg-menu`, and our tabs with `lg-segmented`? | **Yes**, through the wrappers, keeping the F7 focus fixes (focus returns to the trigger) |

## 10. Risks

| Risk | Mitigation |
| --- | --- |
| `backdrop-filter` over a WebGL canvas costs GPU time (the browser re-blurs whenever the canvas redraws) | Blur only on panels, not on rows; frames are on demand, so the canvas is mostly still; opaque fallback for reduced transparency; measure in R1 and R5 |
| liquidglass.dev is young (5 commits, no releases, no React docs, no types) | Vendored at a pinned commit; R0 spike before anything depends on it; pages only use our wrappers, which can switch any control to frosted CSS |
| Its refraction cannot read the WebGL canvas; Safari and Firefox cannot refract arbitrary DOM | Liquid tier only over the CSS backdrop (4.3, 4.5); frosted fallback elsewhere, which looks consistent by design |
| Frosted panels would blur the 3D tapes behind them | Four-layer order (4.5): surfaces below the canvas, content above it |
| Glass lowers text contrast | Contrast check is an R1 gate; muted text is tuned against the darkest and the brightest background blob |
| DOM rows and 3D tapes drift apart while scrolling | Positions read from the rows each frame the View draws (it already redraws on scroll); orthographic camera, so no projection maths |
| Realistic materials make the deck or CLEAR tapes too slow | Transmission limited to two Views; low-power fallback; Perf panel check in R4 |
| The rework touches almost every screen | Iterations are separable: R1 restyles inside the current layout, R2 changes the frame, R5 changes the lists; each one ends green and reviewable |
| Scope creep from the reference (lyrics, podcasts, friends' activity) | Not built: they are not in the product spec or the API (Q6) |

## 11. Visual audit of the running app (2026-12-19)

An anti-slop design critique of the F7 build, done before any R-iteration code. No application code was changed for it.

### 11.1 Loaded design skills and rubric

| Skill | What it contributed |
| --- | --- |
| `impeccable` 4.13.16 (`critique`, `audit` playbooks, critique rubric) | Nielsen's ten heuristics scored 0-4, P0-P3 severity per finding, design-specificity verdict ("authored for this product, or could any app use it?"), cognitive load, persona walk-throughs, and its deterministic `detect` scan |
| `frontend-design` (Anthropic) | The list of generated-design tells to avoid: tinted near-black with one vermilion or acid accent; terracotta near `#D97757`; ALL-CAPS labels and eyebrows; meta strings joined with middle dots; identical rounded cards; gradient washes as decoration. Plus: spend boldness in one place, type as an active element, every structural device (numbers, dividers, labels) must carry information |

Principles enforced: **the brief wins** (the liquid glass, blue tones, three panels and vertical cassette rows of sections 1-3 are pinned; the audit judges how well they are executed, not whether to have them); **redesign replaces** (the warm shelf look is treated as evidence, not as something to polish); **one memorable element** (the cassette, nothing else competes with it); **structure is information** (no decoration that encodes nothing).

Method notes: single-context review (the skill prefers two isolated sub-agents; this session only spawns agents when the user asks for them). Detector: `impeccable detect --json frontend/src` (all `.tsx` and `index.css`). The in-page overlay was not injected (screenshots came from a read-only Playwright script). PRODUCT.md does not exist; product truth came from `PRODUCT_SPEC.md`.

### 11.2 Screenshots and first impression

Captured with Playwright against the running dev servers (`:5173` and `:3000`, seed data), signed in as the seed listener and the seed artist, at 1440x900, 768x1024 and 390x844, above the fold and scrolled: login, home, search (`tape`), album (idle and playing), deck, artist, mixtape, library, history, settings, studio dashboard, studio releases, phone menu. 47 images, kept outside the repo in the session scratchpad (not committed).

**First impression.** Functionally complete and accessible, visually generic. Take away the cassettes and it is a stock dark music template: a 224 px sidebar holding five links and empty space, condensed ALL-CAPS headings on every block, a warm near-black page, and one orange-red accent used for everything (active nav, primary buttons, likes, tabs, chips, progress, the playing row). The one authored idea, the tape, is either an empty brown box (home shelf), a small 3D object floating beside a heading (album), or a flat SVG icon that looks like a different product (cards). The biggest opportunity: make the tape the list itself, and quiet everything else.

**Design specificity verdict.** Mostly category-interchangeable. Product-specific: the 3D tapes and their labels, the deck with VU meters, the tape-counter storage gauge, the handwritten mixtape titles. Interchangeable: the frame, the type system, the palette, the track rows, the cards, the tabs, the dashboard grid.

**Detector.** 1 finding: `overused-font` (Inter, `frontend/src/index.css:11`). It does not judge layout, so the manual findings below carry the weight.

### 11.3 Detailed critique

#### Heuristic scores

| # | Heuristic | Score | Key issue (findings that earn the next point) |
| --- | --- | --- | --- |
| 1 | Visibility of system status | 3 | Idle player bar is one grey sentence; playing state shows only in a tinted row (F5 -> 4) |
| 2 | Match with the real world | 3 | Tape metaphor strong in 3D, broken by flat 2D cassette icons and a mostly empty shelf (F2, F13 -> 4) |
| 3 | User control and freedom | 3 | Deck closes by Esc and X; on phones the deck panel is unusable (F1 -> 4) |
| 4 | Consistency and standards | 2 | Two cassette languages, three tab styles, three row anatomies, two range toggles on one page (F10, F11, F13, F16 -> 3) |
| 5 | Error prevention | 2 | Delete and Report sit beside Play with the same weight; Log out is one tap next to Settings (F7, F18 -> 3) |
| 6 | Recognition rather than recall | 3 | Saved albums and mixtapes are two clicks away in Library tabs; the reference keeps them in view (F22 -> 4) |
| 7 | Flexibility and efficiency | 3 | Keyboard shortcuts and skip link exist; no quick access to the collection (F22 -> 4) |
| 8 | Aesthetic and minimalist design | 2 | All-caps everywhere, one accent for every meaning, dot-joined meta on every row, repeated artist names (F3, F4, F8, F9 -> 3) |
| 9 | Error recovery | 3 | Inline and toast errors are good since F7; empty states are plain sentences without a next step (F5 -> 4) |
| 10 | Help and documentation | 2 | No hints for the tape metaphor (what the deck, Lite mode or "Clear" style mean) beyond labels (F12 -> 3) |
| | **Total** | **26/40** | **Acceptable**: solid function, significant visual work needed |

#### Findings

Severity: P0 blocks a task, P1 major, P2 minor, P3 polish. H = heuristic number.

| ID | P | H | Where | What is wrong | Fix |
| --- | --- | --- | --- | --- | --- |
| F1 | P0 | 3 | `components/layout/AppLayout.tsx`, `features/player/DeckPanel.tsx` (phone, 390 px) | Opening the deck on a phone breaks the grid: `<main>` and the deck panel both claim `row-start-2` with no column on phones, so the grid makes an implicit second column. The deck is squeezed into a 180 px strip, the player bar jumps to the top right, the top bar is cut off | Give both the same explicit grid area on every breakpoint (named `grid-template-areas`); in R2 the deck becomes a full-screen sheet on phones. Fix in R0 as a standalone bug fix so the current build is demo-safe |
| F2 | P1 | 2, 8 | Home "New releases", `components/TapeShelf.tsx`, `three/Shelf3D.tsx` | The 12-slot shelf holds the 4 seed albums: two thirds of the largest element above the fold is an empty brown box, and the bottom row is bare wood. The shelf's flat brown material reads as a placeholder | Replace with the vertical rack (section 6); a list never looks half empty |
| F3 | P1 | 8 | `index.css` (`h1-h3` uppercase), 13 uppercase uses in `.tsx` | Every heading is Oswald in capitals: "WELCOME BACK, DEMO LISTENER", "NEW RELEASES", "TRENDING THIS WEEK", "PLAYS PER DAY". Page title and section titles shout equally, so nothing leads | Sentence case; one hero size per page, section titles two steps smaller (11.4 type scale) |
| F4 | P1 | 8, 4 | `index.css` `--color-accent: #e4572e` | Near-black `#15120e` plus one vermilion accent is a textbook generated palette, and `#e4572e` sits close to the well-known terracotta tell. The accent means "active", "primary", "liked", "playing", "selected filter" and "progress" at once | Accent from the current tape's colour for the page; one neutral "signal" colour for focus and progress only; likes in the paper colour, filled (11.4) |
| F5 | P1 | 1, 9 | `features/player/PlayerBar.tsx` idle state | Idle: a 52 px full-width band with "Nothing playing. Pick a track to start the tape." in muted grey. Dead space with no action | Idle player shows the empty Now playing slot (an empty tape outline) and the last played tape with a play button when there is history |
| F6 | P1 | 2 | Album and mixtape hero (`features/album/AlbumPage.tsx`, `features/mixtapes/MixtapePage.tsx`) | The 3D tape is 260 px wide, top-left, unrelated to the title block; the album cover is only visible as a 30 px square inside the tape label. The reference makes the art the hero | Hero: cover blurred and tinted as the background of the glass hero, the tape large and lit, the title over it (R3) |
| F7 | P1 | 5 | Album actions (Play, Saved, Report); mixtape actions (Play, Edit, Cover, Collaborators, Delete) | Report and Delete have the same size and border as Play; five equal buttons on the mixtape are more than four visible options at one decision point | One big round Play; Save / Follow as an icon toggle; Edit, Cover, Collaborators, Report, Delete in the "more" menu, Delete last and separated |
| F8 | P2 | 8 | `features/player/TrackList.tsx` on single-artist albums | "Pita Kaset" is repeated under every track of an album by Pita Kaset; every row also carries plays, heart, duration and a menu | `showArtist={false}` when every track has the album's artist (featured artists still shown); plays only on charts and artist top tracks |
| F9 | P2 | 8 | 24 middle-dot joins in `.tsx` | "Pita Kaset · 26 Nov 2026 · 5 tracks · 5 min", "EP · ELECTRONIC", "Static Rain · Pita Kaset · Chrome Weather". A template tell, and on phones it truncates into "Pita K… · Chrome We…" | Structured meta: separate spans with spacing, the year alone, the most important item first; on phones drop the album name from track rows |
| F10 | P2 | 4 | `features/studio/AnalyticsPage.tsx` | Two range toggles on one screen (Today / 7 days / 30 days for the numbers, 7 / 30 / 90 days for the charts); the "Dashboard" tab is repeated as the H1; the second row of KPI cards is half empty (a "2" in a 140 px card) | One range control for the whole dashboard; drop the duplicate H1; all-time numbers as a compact line under the period numbers |
| F11 | P2 | 4 | `features/library/LibraryPage.tsx` tabs on phones | Five tabs wrap into three rows on a phone instead of scrolling sideways as ADR-072 intended | `lg-segmented` or a horizontally scrolling row; in R2 most of this moves into the collection panel chips |
| F12 | P2 | 4, 10 | `features/settings/SettingsPage.tsx` | Native blue checkboxes clash with the palette; a listener sees "Weekly report (artists)", which does nothing for them; Lite mode is below the fold with no explanation of what it changes | `GlassSwitch`; hide artist-only preferences from listeners; one sentence under Lite mode ("2D tapes, no animation, same features") |
| F13 | P2 | 2, 4 | `components/CassetteCard2D.tsx` (search, artist discography, studio releases, phone grids) | The 2D cassette is a flat icon (solid reels, cut-out window) next to realistic 3D tapes: two different objects for one concept | CSS spine rows (section 6) for lists; where a face-on 2D tape remains (Lite mode, dialogs), redraw it to match the 3D model's proportions and label |
| F14 | P2 | 8 | `features/player/DeckPanel.tsx`, `three/Deck3D.tsx` | Heading "TAPE DECK", a caption joined with dots, and a separate Stop button that repeats the deck's own Stop key and the player bar. The deck is a flat grey slab and its cream VU faces are the brightest thing on screen | Remove the heading and the extra Stop button (keep the accessible names on the 3D keys' DOM twins); realistic lighting (section 5); dim the VU faces |
| F15 | P2 | 8 | `components/layout/AuthLayout.tsx` | Tape and form are on different centre lines, the wordmark sits above the form only, and the form is a bordered card on a blank page | Glass form panel over the tinted background with the tape behind and partly under it (one composition); wordmark top-left |
| F16 | P2 | 4 | `features/library/HistoryPage.tsx` | Rows start with a play triangle where every other list starts with a number; native date inputs plus an accent "Filter" button; the Top 5 list repeats numbers ("1.") already implied by order | Same row anatomy as other lists; date range as a glass popover; Top 5 as a short ranked list without the "1." text |
| F17 | P3 | 8 | `features/mixtapes/MixtapeEntries.tsx` | "added by Demo Listener" with an avatar on four rows in a row; drag handles always visible | Show "added by" only when it changes from the row above, or only on collaborative mixtapes; handles on hover and focus (always on touch) |
| F18 | P3 | 5 | Top bar on phones | Search placeholder truncated ("Search tracks, albums, ar"); Log out is a one-tap icon beside Settings | Placeholder "Search"; Log out inside the avatar menu |
| F19 | P3 | 8 | `index.css` fonts | Inter is flagged as overused (detector); Oswald condensed caps reads as generic "retro" | One variable family (11.4) |
| F20 | P2 | 2 | `three/StudioLights.tsx`, `three/materials.ts` | Tapes and deck look like untextured CG: even ambient light, no contact shadow, the shelf a flat brown box | Section 5 (shared studio environment, physical materials, soft shadows) |
| F21 | P3 | 8 | `features/studio/AlbumsListPage.tsx` | "IN REVIEW" chip wraps to two lines; "ep · 5 tracks" wraps in narrow cards | Chips never wrap (`white-space: nowrap`); release list as rows (rack) instead of cards |
| F22 | P1 | 6, 7 | `AppLayout` sidebar | A 224 px column for five links, the rest empty, while saved albums and mixtapes are two clicks away | The collection panel of section 3; navigation moves into the top bar (home, search) and the avatar menu |

#### Cognitive load and emotional journey

- Decision points over four options: mixtape actions (5 buttons, F7), library tabs (5), studio dashboard (two toggles of 3 plus tabs, F10).
- Peak: pressing Play and seeing the reels turn in the deck. Valleys: the empty shelf on first sight (F2), the dead idle bar (F5), the broken phone deck (F1). The end of a session has no moment at all; the Now playing panel can carry it.

#### Persona red flags

- **First-time listener (guest, laptop).** Lands on "WELCOME TO RITMO" and a half-empty shelf; the only way to understand the app is to scroll to Trending. Fix: F2, F3, F6.
- **Phone listener.** Opens the deck and the page falls apart (F1); track rows truncate into fragments (F9); tabs wrap (F11).
- **Keyboard and screen-reader user.** Well served today (skip link, labelled controls, focus return). Risk ahead: the glass controls and the rack must keep this; the R1 and R5 acceptance lists guard it.
- **Artist checking numbers.** Two range toggles and half-empty KPI cards (F10); status chips that wrap (F21).

#### What is working

- The DOM-twin rule: every 3D interaction has a real control, so the accessibility base is strong (Lighthouse 100 in F7).
- The tape labels drawn at run time with the cover, title and handwriting are the most product-specific asset; they should be seen larger and more often.
- The storage tape counter and the hi-fi chart display show the right instinct: product objects instead of generic widgets.

### 11.4 Design direction and token spec

Direction in one line: **dark, slightly cold liquid glass as a quiet frame, cassettes as the only colourful, physical things in it.** The chrome has no colour of its own; each page takes its colour from its tape.

The blue-glass look is itself a common generated style, so it is made specific in three ways: the background tint comes from the tape on screen, the lists are tapes, and the glass is the material of a tape case (clear polycarbonate) rather than a generic frosted card.

#### Colour

| Name | Hex | Role |
| --- | --- | --- |
| Night | `#0f1115` | Base of the background: near-black with a slight cool tint (ADR-073, already live) |
| Case | `#181b22` | Glass tint at 55-70% alpha over Night; the surface colour panels are judged against (the current `--color-shelf`) |
| Paper | `#e8ecf3` | Primary text and icons (16.0:1 on Night); a liked track is a filled Paper heart |
| Haze | `#9aa3b2` | Secondary text: 7.4:1 on Night, 6.8:1 on Case; R1 re-checks it over the brightest background blob |
| Signal | `#6cb4ee` | Focus ring, progress fill, slider thumb (the current `--color-accent`, 8.5:1 on Night). In R1 it stops being the general accent |
| Tape | per page | The current album's `cassetteColor`, used for the hero tint, the playing row's edge glow and the big Play button; text on it is Night or Paper, whichever passes 4.5:1 (computed) |

Status keeps today's hues, desaturated 15%: ok `#6fc28a`, warn `#e9b949`, danger `#ef6b6b`. No other colours in the chrome; no gradients except the background and the hero tint.

#### Type

- **Bricolage Grotesque** (variable, OFL, self-hosted like the current fonts): display at the large optical size and condensed width for heroes, the small optical size for UI. One family, so the hierarchy comes from size, weight and width, not from two fonts arguing. R1 checks it has tabular figures for durations and counters; if not, Schibsted Grotesk (OFL) is the fallback choice.
- **Caveat** stays only where a hand writes on a tape: labels, spine strips, mixtape titles.
- Scale (ratio 1.25, 16 px base): 12 / 14 / 16 / 20 / 25 / 31 / 39, hero `clamp(48px, 7vw, 96px)` at weight 750, tracking -0.03em. Body 16/1.5, rows 15/1.35, meta 13/1.35.
- Sentence case everywhere. No eyebrows, no all-caps labels, no middle-dot meta strings.
- Line length at most 72 characters for any running text (bios, descriptions).

#### Space, radius and elevation

- Spacing on a 4 px grid: 4, 8, 12, 16, 24, 32, 48, 72. Panels pad 24 (16 on phones); rows pad 12 horizontally, 8 vertically; sections are 48 apart.
- Radius is concentric: panel 24, anything inside a panel = 24 - its padding (rows and inner cards 12, at 12 px inset), chips and buttons as capsules, tapes keep their model's own corners.
- Elevation, four levels and nothing in between:

| Level | Surface | Blur | Tint alpha | Edge | Shadow |
| --- | --- | --- | --- | --- | --- |
| 0 | Background | none | none | none | none |
| 1 | Panels (collection, main, Now playing) | 16 px | 55% | 1 px `rgb(255 255 255 / .08)`, top 1 px highlight `/.22` | none |
| 2 | Player bar, hero, mini player | 24 px | 65% | top highlight `/.30` | `0 16px 48px rgb(3 6 18 / .45)` |
| 3 | Menus, dialogs, toasts | 24 px | 75% | top highlight `/.30` | `0 24px 64px rgb(3 6 18 / .55)`, plus a 40% Night scrim for dialogs |

- Rows have no borders or dividers; rhythm comes from spacing and the tape spines.

#### Elements to delete

The home tagline under the hero ("press play, flip the tape." moves onto the idle tape's label, where handwriting belongs); every all-caps heading; the "EP · ELECTRONIC" eyebrow; the page-level H1s that repeat the active tab ("Dashboard"); the deck's heading, caption and extra Stop button; the duplicate dashboard range toggle; the sidebar; the always-visible Log out icon; repeated artist names on single-artist albums; the empty shelf.

### 11.5 Phased implementation plan (for approval)

Each phase lands inside the R iterations of section 8; the R acceptance lists still apply.

**P0: critical fixes and slop removal** (R0 fix, then R1-R2)

| Item | Files | Outcome |
| --- | --- | --- |
| F1 phone deck layout bug | `components/layout/AppLayout.tsx`, `features/player/DeckPanel.tsx` (+ a Playwright check at 390 px) | Deck opens full width on phones; ships first, on its own, as `r0: fix the deck panel layout on phones` |
| F3, F9, F19 type reset | `index.css`, `public/fonts/` (Bricolage Grotesque), every page heading | Sentence-case hierarchy with one hero per page; no all-caps, no dot-joined meta |
| F4 palette | `index.css` tokens (11.4), `components/Button.tsx`, `TrackList.tsx`, `PlayerBar.tsx` | Signal for focus and progress only; tape colour per page; likes in Paper |
| F22, F5 frame | `AppLayout.tsx` rebuilt (R2), new `features/collection/CollectionPanel.tsx`, `features/player/NowPlayingPanel.tsx` | Three panels, idle player with an empty tape slot instead of a grey sentence |
| F2 shelf removal | `features/home/HomePage.tsx`, the shelf files of 6.4 | No empty box above the fold (the rack arrives in R5; until then the home list uses glass rows) |
| F7 action rows | `AlbumPage.tsx`, `MixtapePage.tsx`, `ArtistPage.tsx`, new `components/ActionRow.tsx` | One Play, one toggle, everything else in "more"; Delete last and apart |

**P1: system and components** (R1, R3, R4)

| Item | Files | Outcome |
| --- | --- | --- |
| Glass system | `index.css` utilities, `src/vendor/liquidglass/`, `components/glass/*` (section 4) | Every surface on one of the four elevation levels |
| Shared components | `Button`, `TextField`, `Dialog`, `Toaster`, `Pagination`, `Skeleton`, `FilePicker`, `TapeColorPicker`, `TapeStylePicker` | One radius rule, one focus style, glass controls |
| F6 heroes | new `components/Hero.tsx` used by album, mixtape, artist, library, home | Cover-tinted glass hero with the lit tape, title over it |
| F8 rows | `TrackList.tsx` | No repeated artist, plays only where they rank something |
| F10, F21 studio | `AnalyticsPage.tsx`, `AlbumsListPage.tsx`, `charts.tsx` | One range control, compact all-time line, chips that never wrap |
| F12 settings | `SettingsPage.tsx` | Glass switches, role-aware preferences, Lite mode explained |
| F14, F20 3D | `three/*`, `scripts/make-*.mjs` (section 5) | Lit, physical tapes and deck; quiet deck panel |

**P2: polish and responsive craft** (R5-R7)

| Item | Files | Outcome |
| --- | --- | --- |
| F13 tape language | `Rack3D.tsx`, `RackView.tsx`, `TapeRack.tsx`, CSS spine, `CassetteCard2D.tsx` redraw | One cassette language across 3D, 2D and Lite |
| F11, F18 phones | `LibraryPage.tsx`, top bar, phone tab bar and sheet (section 7) | No wrapped tabs, no truncated placeholder, Log out in the avatar menu |
| F15 auth | `AuthLayout.tsx` | One composition: tape behind a glass form |
| F16, F17 lists | `HistoryPage.tsx`, `MixtapeEntries.tsx` | Same row anatomy everywhere; "added by" only when it changes |
| Motion | the rack pull-out, the hero tint fade, the reels | Motion only in answer to an action, plus the reels while playing; nothing else animates on load |
| Re-audit | `impeccable critique` and `detect` again, the R0 screenshots side by side | Target: heuristics 32/40 or more, no P0 or P1 left, detector clean |
