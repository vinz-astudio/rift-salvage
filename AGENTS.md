# Repository Guidelines for AI Agents (`rift-salvage`)

Start with [INDEX.md](INDEX.md) for scope, dependencies and preflight checks.

## Code: where things are, and what must pass
- **`app.js` is made, not written.** Edit the parts in `src/app/`, then run `node tools/parts.mjs`. The parts share one function scope and run in name order; `tests/code.cjs` fails when `app.js` was edited by hand.
- **Check only what the change touches** (the owner's rule; find it with [INDEX.md](INDEX.md) and [docs/impact/checks.md](docs/impact/checks.md)). For a small change or a local fix run the checks of the parts you changed, plus `tests/i18n.cjs`, `tests/code.cjs` and `tests/version.cjs`; for a screen change, take pictures of the changed pages only. Documentation only: `code` and `impact`. Art only: the art checks. Never rerun the whole suite out of habit.
- **The whole suite** (`node tools/check.mjs --full`) is only for changes to cloud sync and to the shared test tools (the `FULL_ONLY` list in `tools/impact.mjs`) and for big version releases. Changes to numbers or save conversions (`DATA_SAVE` there) run every unit test, the art checks and the old saves (`tools/smoke-saves.mjs`), without the browser playthroughs.
- **Every check runs on one side, once** (the owner's rule, 2027-01-02). While you work, run only the checks you need by name: `node tools/check.mjs tests/radar.cjs`; what passed on the same files is skipped. The list before a merge is run by GitHub on the pull request (`.github/workflows/check.yml`) and must be green; do not run it here as well. `node tools/check.mjs --focus` here only prints that list.
- **What the checks are.** The whole suite ends with four browser playthroughs, which a focused run leaves out: when your change touches what one of them covers, run that one by itself.
  - `tests/code.cjs`: names that exist nowhere, inner names that hide a CONSTANT, functions declared twice.
  - `tools/smoke.mjs`: plays the game in Chrome (every page, one fight) and loads old saves from `tests/saves`. Any script error, missing file or missing key fails, and so does a save that lost something.
  - `tools/screens/guide-play.mjs`: plays the whole main quest by touch. It fails when the thing the guide points at is cut off, when a press would hit something else, or when the quest stops. After changing the guide, a page it leads to, or a sticky bar, run it, also at `320x568` and in `en`, and look at the pictures.
  - `tools/screens/guest-check.mjs`: a guest taps every feature that needs an account, signs in, and must end up in that feature with the right progress. A new feature behind an account gets a page in `JOIN` (social.js) and a line there.
  - `tools/screens/stay-open.mjs`: opens every page, sheet, fold and list by touch in a busy diner. It fails when one shuts by itself or never opens.
- **Changing what is saved** (`05-defaults-migration.js`, `loadState`): add a save written by the version before the change to `tests/saves/v<version>.json`. Never delete one.
- **Changing `firestore.rules`**: run `tests/rules/duel.mjs` and `tests/rules/duel-game.mjs` on the Firestore emulator (how: first lines of `duel.mjs`). New rules go live before the game version that needs them.
- **A fixed bug gets a check** that fails without the fix. If a release is bad: `git revert <commit>`, raise the version number, release again.

| Part of `src/app` | What is in it |
|---|---|
| `00` `05` `10` `15` `20` | screen fit; default save and its upgrades; ambush; save, load and sync marks; helpers and daily tasks |
| `25` `30` | camera; scan, rift holes and silhouettes |
| `35` `40` | ring and its effects; the fight: score, pause, rapid taps, end |
| `45` `50` `55` | box grid, loot and trader; bag and field crafting; kitchen tools and walls |
| `60` | dish lab |
| `65` `70` `75` `80` | kitchen and orders; shifts, wages and books; guests and the diner's clock; buying food |
| `85` `90` `92` `95` | staff pages; menu, info, upgrades and market pages; stock page; codex and daily page |
| `A0` `A5` `B0` | layout mode; clock and top bar; factory |
| `A7` | cruise quests on screen (rules in `quests.js`; a new quest is only written in `talk-stories.js`) |
| `B5` `C0` `C5` `D0` `D5` | modes and windows; account and GM; cloud sync; looks and the live view; red dots and the interface for the other files |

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
