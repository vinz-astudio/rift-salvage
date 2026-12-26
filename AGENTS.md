# Repository Guidelines for AI Agents (`rift-salvage`)

## Art–Mechanics Decoupling & In-Place Pixel Replacement (v13.36+)
- **In-place pixel replacement is the default for visual tweaks**: Any pure art adjustment (contrast, saturation, color grade, outline weight, or same-cell redraw) MUST replace pixels in place inside existing `art/*` files while keeping the exact filename, sheet dimensions, cell grid, character foot line (`y=195`), and native facing.
- **Zero code / version coupling**: Do NOT edit `data.js`, `app.js`, `iso-scene.js`, `adventure.js`, `sw.js`, or `index.html` for pure art edits, and do NOT hardcode `?v=` query strings on `./art/*` URLs in CSS or JS. Art and gameplay work proceed in parallel without blocking each other.
- **When mechanics sync IS required**: Only update gameplay code, `sw.js`, and `docs/art/attribution.json` when adding a new asset filename, changing sheet grid/cell dimensions, or changing an item's native facing or `pair` index.
- **Isometric geometry standard**: Restaurant & outdoor assets use `2:1` isometric projection (`26.57°`).
- **Required verification after any art change**:
  1. `python tests/art.py`
  2. `python tests/angles.py`
  3. `python tests/art-consistency.py`
- After any change in `art/`, run `python tools/art-sums.py` (writes `art-sums.json`). Phones fetch only pictures whose fingerprint changed; without it players keep the old picture. `tests/art.py` checks it.
- **Canonical art spec & tooling**: See `docs/art/style-card.md` and `tools/harmonize-art.py`.
- **Style and tools**: read the first section of `docs/art/style-card.md` before making any picture. Never draw art with code (SVG, canvas, PIL): use an image generation tool, and tell Vinz when none is available. Items look the same everywhere: `itemIco(def)`, not `def.ico`.
- **Controls**: no `<select>`, no field, switch or slider in the look of the browser. Use `PICK` (app.js) for drop-downs and the shared classes in `styles.css` ("One look for the controls"). Rows of search, drop-downs or filters stand on the shared copper board (`.filter-plate`, `.filter-bar`, `.work-filters`, `.store-view`), never on the bare page. `node tests/controls.cjs` checks it.
