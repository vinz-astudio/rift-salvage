// Run from the game root: node tests/drag.cjs
// No page may be dragged sideways (only the difficulty cards, the storage box, the sliding rows and what a finger holds on purpose).
// A box with overflow-y:auto has overflow-x:auto as well, and iOS lets a finger drag it left and right (it springs back) as soon as one pixel of
// content sticks out. So: every box that scrolls up and down must clip the x axis, and nothing else may scroll sideways except the list below.
// Static check of styles.css. The real cause was found in the fight screen's .stage (see the comment at the end of styles.css).
const assert = require('node:assert/strict'), fs = require('node:fs');
const css = fs.readFileSync('styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

// Rules in file order, also inside @media (the inner rules match; their headers do not).
const rules = []; { const re = /([^{}]+)\{([^{}]*)\}/g; let m; while ((m = re.exec(css))) {
  if (m[1].trim().startsWith('@')) continue;
  const decl = new Map(); for (const d of m[2].split(';')) { const i = d.indexOf(':'); if (i > 0) decl.set(d.slice(0, i).trim().toLowerCase(), d.slice(i + 1).replace(/!important/, '').trim().toLowerCase()); }
  rules.push({ sel: splitTop(m[1]), decl, at: rules.length });
} }
function splitTop(text) { const out = []; let depth = 0, cur = ''; for (const ch of text) { if ('([' .includes(ch)) depth++; if (')]'.includes(ch)) depth--; if (ch === ',' && !depth) { out.push(cur.trim().replace(/\s+/g, ' ')); cur = ''; } else cur += ch; } if (cur.trim()) out.push(cur.trim().replace(/\s+/g, ' ')); return out; }
// The two axes of a rule, in the order the declarations come.
function axes(decl) {
  let x, y;
  for (const [k, v] of decl) {
    if (k === 'overflow') { const [a, b = a] = v.split(/\s+/); x = a; y = b; } else if (k === 'overflow-x') x = v; else if (k === 'overflow-y') y = v;
  }
  return { x, y };
}
const moves = v => v === 'auto' || v === 'scroll' || v === 'overlay', clips = v => v === 'hidden' || v === 'clip';

// What may move sideways on purpose.
const SIDEWAYS = new Map([
  ['.sim-strip', 'strip of chips'], ['.bag-scroll', 'the storage box, up to 32 columns wide'], ['.lab-tray', 'the lab tray, items to pick'],
  ['.exp-table', 'a table wider than the screen, nothing else reaches it'], ['#raidSlides', 'the difficulty cards'], ['.slot-strip', 'the slot tabs']
]);
// The block at the end of the file clips x for every selector it names (same selector text as the rule that sets the overflow, so the same weight, and it comes last).
const block = [...rules].reverse().find(r => r.sel.includes('.stage') && r.decl.get('overflow-x') === 'hidden');
assert(block, 'the block that clips x is gone');
assert.equal(block.decl.get('overscroll-behavior-x'), 'none');
assert(block.at > rules.length - 8, 'the clip block belongs at the end of styles.css, after every rule it has to win over');
const seen = new Set(), up = [];
for (const r of rules) {
  const { x, y } = axes(r.decl);
  for (const sel of r.sel) {
    const viaBlock = block.sel.includes(sel) && block.at > r.at, nowX = viaBlock ? 'hidden' : x;
    if (moves(nowX)) { assert(SIDEWAYS.has(sel), `${sel} scrolls sideways (overflow-x:${nowX}); only ${[...SIDEWAYS.keys()].join(' ')} may`); seen.add(sel); }
    // Every box that scrolls up and down (y is auto or scroll) clips x: x left alone would be auto.
    if (moves(y)) { assert(clips(nowX), `${sel} scrolls up and down but does not clip x: add it to the block at the end of styles.css`); up.push(sel); }
  }
}
for (const sel of SIDEWAYS.keys()) assert(seen.has(sel), sel + ' is on the list but no longer scrolls sideways: remove it from the list');
assert(up.length >= 12, 'the audit found too few scrollers: ' + up.length);
// The fight screen (the stage) is one of them, whatever else changes.
for (const sel of ['.stage', '#app.ar-settling .stage', '.adv-card', '.field-scroll', '.drawer-scroll', '.merchant-scroll']) assert(block.sel.includes(sel), sel);

// The stage only moves up and down; on a phone on its side the page's axes are swapped, so nothing is forbidden there (and the clip stays).
const touch = rules.filter(r => r.decl.has('touch-action'));
const panY = touch.filter(r => /pan-y/.test(r.decl.get('touch-action')) && !/pan-x/.test(r.decl.get('touch-action')) && !/manipulation|auto/.test(r.decl.get('touch-action')));
const stage = panY.find(r => r.sel.includes('.stage'));
assert(stage && stage.sel.includes('#app.ar-settling .stage'), 'the fight stage must be pan-y');
// A pan-y on a box is inherited by everything in it: nothing that slides sideways may sit in one.
for (const r of panY) for (const sel of r.sel) assert(!/bag-scroll|raidSlides|slot-strip|lab-tray|field-scroll|drawer-scroll|merchant-scroll/.test(sel), sel + ' holds a sliding row, pan-y would stop it');
// (The volume slider has its own pan-y: its thumb moves sideways, and it is a function, not a page.)
for (const r of panY.filter(r => r.sel.some(s => /stage/.test(s)))) for (const sel of r.sel) {
  const turned = touch.find(t => t.at > r.at && t.sel.some(s => s.startsWith('html.turned') && s.includes(sel)));
  assert(turned && /^manipulation$/.test(turned.decl.get('touch-action')), sel + ': pan-y needs the rule for a turned phone (html.turned) with touch-action:manipulation');
}
// The things a finger holds keep their own touch-action.
for (const sel of ['#advCanvas', '#restCanvas', '.tray-card.ready', '.bag-map']) assert(touch.some(r => r.sel.includes(sel) && r.decl.get('touch-action') === 'none'), sel + ' lost touch-action:none');
// The storage box scrolls only for columns that do not fit. The add-column key is not inside it (74px of key beside 8 columns made the box 12px too wide at 390
// and 50px at 320, a drag for nothing), and the frame hugs the columns. The starting box (8 columns of 31, 35 or 41px) fits at 320 wide: 8 * 31 = 248 < 272 of room.
{ const html = fs.readFileSync('index.html', 'utf8'), scroll = html.slice(html.indexOf('id="bagScroll"'), html.indexOf('class="bag-item bag-lift"'));
  assert(scroll.includes('id="bagGrid"') && !scroll.includes('btnAddCol'), 'the add-column key stays out of #bagScroll');
  assert(/<div class="bag-foot">[\s\S]*id="bagMap"[\s\S]*id="btnAddCol"[\s\S]*<\/div>\s*<div class="filter-note"/.test(html), 'the key stands beside the map');
  const bag = rules.find(r => r.sel.includes('.bag-scroll') && r.decl.has('display')); assert(bag.decl.get('width') === 'fit-content' && bag.decl.get('max-width') === '100%', 'the frame hugs the columns');
  const cells = rules.filter(r => r.sel.some(s => /\.bag-case$/.test(s)) && r.decl.has('--cell')).map(r => parseInt(r.decl.get('--cell')));
  // Room in the box = screen width - 20 (page) - 24 (case padding and borders) - 4 (frame border): 272 at 320 wide, 342 at 390. The 31px cell is for screens under 731px tall, the 35px one for 375 and wider.
  assert(cells.length === 3 && Math.min(...cells) * 8 <= 320 - 48 && 35 * 8 <= 375 - 48, 'the starting 8 columns fit with the page and case padding: ' + cells); }
// The page itself never scrolls.
const root = rules.find(r => r.sel.includes('html') && r.sel.includes('body') && r.decl.has('position'));
assert(root.decl.get('overflow') === 'hidden' && root.decl.get('overscroll-behavior') === 'none' && root.decl.get('position') === 'fixed', 'html and body stay fixed, clipped, with no bounce');
// New rules count in --vw and --dvh, not in raw vw units (a turned phone swaps them): the block above uses none.
assert(!/\d(vw|vh|dvh|dvw)\b/.test(fs.readFileSync('styles.css', 'utf8').split('No page is dragged sideways')[1] || ''), 'raw vw/vh units in the drag block');
// The pointer writes its style on every frame. A :has() that reads a style attribute makes the whole page be matched again each time (two thirds of a frame's work, v13.79).
assert(!/:has\([^{]*\[style/.test(fs.readFileSync('styles.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')), ':has() must not read [style]');
console.log(`Drag passed: ${up.length} boxes that scroll up and down clip x, ${seen.size} sideways scrollers are on the list`);
