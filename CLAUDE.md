# Claude Code Project Instructions (`rift-salvage`)

See `AGENTS.md` for the full repository contract. Key non-negotiable rule for art work:

## Art–Mechanics Decoupling & In-Place Pixel Replacement (v13.36+)
- Pure visual adjustments (contrast, saturation, color grade, outline weight, or same-cell redraw) MUST replace pixels in place inside existing `art/*` files — keep the exact filename, sheet dimensions, cell grid, character foot line (`y=195`), and native facing.
- Do NOT edit `data.js`, `app.js`, `iso-scene.js`, `adventure.js`, `sw.js`, or `index.html` for pure art edits, and NEVER hardcode `?v=` on `./art/*` URLs.
- Only sync code + `sw.js` + `docs/art/attribution.json` when adding a new filename, changing grid/cell dimensions, or changing native facing / `pair` index.
- Always run `python tests/art.py`, `python tests/angles.py`, and `python tests/art-consistency.py` after any art change. Canonical spec: `docs/art/style-card.md`.
