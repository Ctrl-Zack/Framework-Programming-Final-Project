# Liquid Glass for the Web (vendored)

Copied unchanged from https://github.com/gentpan/liquidglass (MIT, see `LICENSE`), ADR-075.

| File | From | SHA-256 |
| --- | --- | --- |
| `liquid-glass.js` | `lib/liquid-glass.js` | `9176c0ccd5b6fc1d7f662d7706c5ce5ef80fb9b360638c01edff8989463e54b1` |
| `components.js` | `lib/components.js` | `954254094bc8451b45d465e8f8d4713328af428ff0c2ab73d03d270d410d96d8` |

Commit `d5db099ef00828496aa2733e4f35542c05a0b1f8` (2026-11-11), version 1.0.0 in the file headers.

Rules:

- Do not edit these files. Types are in `components.d.ts`; behaviour we need differently goes in our wrappers (`src/components/glass/`).
- Updating means copying a newer commit on purpose, reading the diff, and updating this table.
- Reviewed before copying (2026-12-19): no network requests, no `eval`, no storage. It adds one hidden `<svg>` with filters to `<body>`, one `<style>` to `<head>`, and window `scroll` / `resize` and document `pointerdown` listeners. Displacement maps are `data:` PNG URLs, so a Content-Security-Policy for the app must allow `img-src data:`.
