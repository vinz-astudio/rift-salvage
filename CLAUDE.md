# Claude Code Project Instructions (`rift-salvage`)

See `AGENTS.md` for the full repository contract. Key non-negotiable rule for art work:

## Clean up after yourself
Before you finish, follow "Clean up after yourself" in `AGENTS.md`: delete what you made and nobody needs any more, also after a failed test. Never delete what is not yours, uncommitted, or the only copy.

## Art–Mechanics Decoupling & In-Place Pixel Replacement (v13.36+)
- Pure visual adjustments (contrast, saturation, color grade, outline weight, or same-cell redraw) MUST replace pixels in place inside existing `art/*` files — keep the exact filename, sheet dimensions, cell grid, character foot line (`y=195`), and native facing.
- Do NOT edit `data.js`, `app.js`, `iso-scene.js`, `adventure.js`, `sw.js`, or `index.html` for pure art edits, and NEVER hardcode `?v=` on `./art/*` URLs.
- Only sync code + `sw.js` + `docs/art/attribution.json` when adding a new filename, changing grid/cell dimensions, or changing native facing / `pair` index.
- Always run `python tests/art.py`, `python tests/angles.py`, and `python tests/art-consistency.py` after any art change. Canonical spec: `docs/art/style-card.md`.
- After any change in `art/`, run `python tools/art-sums.py` (writes `art-sums.json`). Phones fetch only pictures whose fingerprint changed; without it players keep the old picture. `tests/art.py` checks it.
- Read the first section of `docs/art/style-card.md` before making any picture. Never draw art with code (SVG, canvas, PIL): use an image generation tool, and tell Vinz when none is available.
- Items look the same everywhere: show them with `itemIco(def)` (app.js, picture from `art/pack.webp`), not with `def.ico`.
