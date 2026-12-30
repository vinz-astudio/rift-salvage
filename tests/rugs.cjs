// Run from the game root: node tests/rugs.cjs
// Rugs are the bottom layer of the floor (owner, 2026-12-29): other pieces stand on them, two rugs never overlap, a rug never blocks
// a path, a seat, the door, a post or the desk, each design counts once, old saves keep their patchwork rug where it lies,
// and the diner draws the new rugs flat from rugs.webp, under every other piece.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const sceneBoot = require('./scene.cjs');
const noop = () => {}, KEY = 'rift_bistro_v7', read = f => fs.readFileSync(f, 'utf8'), plain = x => JSON.parse(JSON.stringify(x));
function boot(db = {}) {
  const els = {}, list = () => [];
  const make = () => ({ hidden: false, innerHTML: '', textContent: '', scrollTop: 0, classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: list, setAttribute: noop, addEventListener: noop, appendChild: noop, append: noop, insertAdjacentHTML: noop, getContext: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
  const get = id => els[id] ??= make();
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: make, querySelector: () => null, querySelectorAll: list, addEventListener: noop, activeElement: null, body: make(), documentElement: make() },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app', 'guide', 'lessons']) {
    let src = read(f + '.js');
    if (f === 'app') src = src.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, getLayoutBonuses, decorSum, pieceAt, postFree, doorFree, cashierOk, furnOpen, furnitureIcon, furnPicHtml, codexFurniture };\n})();');
    vm.runInContext(src, c, { filename: f + '.js' });
  }
  return { G: c.game, D: c.window.RIFT_DATA, L: c.window.RIFT_LESSONS, db };
}
const a = boot(), { D, G } = a, s = G.state;

// ---- The kind, the ids, the sizes.
const NEW = ['f_rug_sack', 'f_rug_tyre', 'f_rug_flour', 'f_rug_road', 'f_rug_flower', 'f_rug_army', 'f_rug_red', 'f_rug_hide', 'f_rug_grand'];
const SIZE = { f_carpet_rug: [2, 2], f_rug_sack: [1, 1], f_rug_tyre: [1, 1], f_rug_flour: [1, 2], f_rug_road: [1, 3], f_rug_flower: [2, 2], f_rug_army: [2, 3], f_rug_red: [1, 4], f_rug_hide: [2, 2], f_rug_grand: [3, 3] };
const GOLD = { f_rug_sack: 60, f_rug_tyre: 90, f_rug_flour: 130, f_rug_road: 220, f_rug_flower: 280, f_rug_army: 340, f_rug_red: 420, f_rug_hide: 480, f_rug_grand: 800 };
const def = id => D.FURNITURE.find(f => f.id === id), ids = D.FURNITURE.map(f => f.id);
assert.deepEqual(plain(D.FURNITURE.filter(f => f.cat === 'rug').map(f => f.id).sort()), Object.keys(SIZE).sort(), 'the rugs');
assert.deepEqual(plain(ids.slice(-9)), NEW, 'new rugs come last: the atlas cells of older pieces stay');
assert.equal(ids.indexOf('f_carpet_rug'), 17, 'the patchwork rug keeps furn.png cell 17');
const carpet = def('f_carpet_rug');
assert.deepEqual([carpet.goldCost, carpet.patienceBonus, carpet.repBonus, JSON.stringify(carpet.craftCost)], [240, 0.1, 1, '{"old_cloth":3,"tough_leather":1}'], 'the patchwork rug keeps price and bonus');
NEW.forEach((id, k) => { assert.equal(def(id).rug, k, id + ' cell'); assert.equal(def(id).goldCost, GOLD[id], id + ' gold'); assert(def(id).craftCost && Object.keys(def(id).craftCost).every(m => D.ITEMS[m]), id + ' materials'); });
assert(D.isRug('f_carpet_rug') && D.isRug({ id: 'f_rug_grand' }) && !D.isRug('f_cactus') && !D.isRug({ x: 1, y: 1 }) && !D.isRug(null) && !D.isRug('f_counter'));
for (const [id, [w, h]] of Object.entries(SIZE)) for (let rot = 0; rot < 4; rot++) assert.deepEqual(Array.from(D.footprint({ id, rot })), rot % 2 ? [h, w] : [w, h], id + ' rot ' + rot);
// Modest: a rug costs no floor, so it brings less than an ordinary piece of its price.
const worth = f => f.patienceBonus * 100 + f.speedBonus * 200 + f.repBonus * 2;
for (const id of NEW) { const f = def(id), peers = D.FURNITURE.filter(x => !D.isRug(x) && x.cat !== 'stove' && !x.rare && Math.abs(x.goldCost - f.goldCost) <= 120);
  if (peers.length) assert(worth(f) < Math.max(...peers.map(worth)), id + ' is modest'); assert(f.bonusText.includes('同款只算一次'), id + ' says how it counts'); }

// ---- Layers. A floor of 8 x 6, the desk at the back with its cashier at (1,0), the door at the right.
const fl = D.FLOORS[7], front = { door: .5, doorSide: 'R', style: 0 }, door = D.roomDoor(fl, front);
const ct = { uid: 1, id: 'f_counter', x: 0, y: 0, rot: 2, wide: 1 }, cash = D.cashierTile(ct);
const at = (id, x, y, rot = 0, uid = 9) => ({ uid, id, x, y, rot });
const grand = at('f_rug_grand', 2, 1, 0, 2), table = at('f_scrap_table', 3, 2, 0, 3);
assert.deepEqual(plain([cash.x, cash.y]), [1, 0]);
assert(D.roomFits(table, fl, [ct, grand], {}, front), 'a piece stands on a rug');
assert(D.roomFits(grand, fl, [ct, table], {}, front), 'a rug slides under a piece');
assert(D.roomFits(grand, fl, [ct, grand, table], {}, front, grand), 'a rug moved over its own cells');
assert(!D.roomFits(at('f_rug_flower', 4, 3), fl, [ct, grand], {}, front), 'two rugs never overlap');
assert(!D.roomFits(at('f_carpet_rug', 1, 0), fl, [ct, grand], {}, front), 'not the old one either');
assert(D.roomFits(at('f_rug_flower', 5, 3), fl, [ct, grand], {}, front), 'side by side is fine');
assert(!D.roomFits(at('f_cactus', 3, 2), fl, [ct, grand, table], {}, front), 'two pieces never overlap, on a rug or not');
const posts = { chef: { x: 5, y: 0 } };
for (const [name, [x, y]] of [['door', door], ['post', [5, 0]], ['cashier', [cash.x, cash.y]]]) {
  assert(D.roomFits(at('f_rug_sack', x, y), fl, [ct], posts, front), 'a rug may lie on the ' + name);
  assert(!D.roomFits(at('f_cactus', x, y), fl, [ct], posts, front), 'a piece may not stand on the ' + name);
}
assert(D.roomFits(ct, fl, [at('f_rug_grand', 0, 0)], {}, front), 'the desk may stand on a rug');
// Nothing walks around a rug: whatever lies on the floor, the same pieces can be reached.
{ const room = [ct, table, at('f_barrel_stove', 6, 5, 0, 4)], rugs = [at('f_rug_grand', 5, 2, 0, 5), at('f_rug_army', 3, 3, 0, 6), at('f_rug_red', 2, 0, 1, 7)];
  assert(rugs.every((r, i) => D.roomFits(r, fl, [...room, ...rugs.slice(0, i)], {}, front)), 'the rugs fit');
  assert.equal(D.cutOff([...room, ...rugs], fl, front), D.cutOff(room, fl, front), 'rugs cut nobody off');
  // A wall of tables across the room cuts off what is behind it; a wall of rugs does not.
  const wall = Array.from({ length: fl.rows }, (_, y) => at('f_scrap_table', 4, y, 0, 20 + y)), mat = Array.from({ length: fl.rows }, (_, y) => at('f_rug_sack', 4, y, 0, 30 + y));
  assert(D.cutOff([ct, ...wall], fl, front) > 0 && D.cutOff([ct, ...mat], fl, front) === 0); }
// Loading: the desk on a rug, the rug on the cashier's cell: nothing moves, nothing goes to stock.
{ const layout = [{ ...ct }, at('f_rug_grand', 0, 0, 0, 2), at('f_scrap_table', 2, 2, 0, 3)], before = JSON.stringify(layout), inv = {};
  const fit = D.fitLargePieces(layout, fl, {}, front, inv);
  assert.equal(fit.moved + fit.stored, 0); assert.deepEqual(plain(inv), {}); assert.equal(JSON.stringify(fit.layout), before, 'nothing moves'); }

// ---- The build page and the diner: the piece on a cell, posts, the door.
s.floor = 7; s.posts = { boss: null, chef: null, waiter: null }; s.front = { ...s.front, ...front };
s.layout = [{ ...ct }, { ...grand }, { ...table }];
assert.equal(G.pieceAt([3, 2]).id, 'f_scrap_table', 'a cell with a piece on a rug gives the piece');
assert.equal(G.pieceAt([2, 1]).id, 'f_rug_grand', 'the rug is taken from a free cell');
assert.equal(G.pieceAt([6, 4]), undefined);
assert(G.postFree(2, 1, 'chef') && !G.postFree(3, 2, 'chef'), 'a post on a rug, not on a table');
s.layout.push(at('f_rug_sack', ...door, 0, 8)); assert(G.doorFree(front), 'the door may move onto a rug');
s.layout.push(at('f_scrap_table', ...door, 0, 12)); assert(!G.doorFree(front), 'not onto a table'); s.layout.pop();
s.layout.push(at('f_rug_tyre', 1, 0, 0, 11)); assert(G.cashierOk(0, 0, 2, s.layout[0]), 'the cashier may stand on a rug');
s.layout.push(at('f_cactus', 1, 0, 0, 10)); assert(!G.cashierOk(0, 0, 2, s.layout[0]), 'but not by a piece');

// ---- Bonuses: each rug design counts once, everything else as before.
{ const L = () => G.getLayoutBonuses(), near = (x, y, m) => assert(Math.abs(x - y) < 1e-9, m + ': ' + x + ' vs ' + y);
  s.layout = [{ ...ct }]; const none = L(), bare = G.decorSum();
  s.layout = [{ ...ct }, at('f_rug_hide', 0, 2, 0, 2)]; const one = L(), decor = G.decorSum();
  near(one.patienceBonus - none.patienceBonus, def('f_rug_hide').patienceBonus, 'one rug'); assert.equal(G.decorSum() - bare, def('f_rug_hide').repBonus, 'one rug, decoration');
  s.layout.push(at('f_rug_hide', 4, 2, 0, 3)); const two = L();
  near(two.patienceBonus, one.patienceBonus, 'a second copy adds nothing'); assert.equal(G.decorSum(), decor, 'nor decoration');
  s.layout.push(at('f_carpet_rug', 6, 2, 0, 4)); near(L().patienceBonus - two.patienceBonus, carpet.patienceBonus, 'another design adds');
  s.layout.push(at('f_carpet_rug', 6, 4, 0, 5)); near(L().patienceBonus - two.patienceBonus, carpet.patienceBonus, 'two old rugs count once too');
  s.layout = [{ ...ct }, at('f_crate_table', 3, 3, 0, 2)]; const t1 = L(); s.layout.push(at('f_crate_table', 5, 3, 0, 3)); const t2 = L();
  near(t2.patienceBonus - t1.patienceBonus, def('f_crate_table').patienceBonus, 'every table still counts'); assert.equal(t2.tables, 2); }

// ---- Opening by level: the two small mats at once, then one rug a level up to 8. A save with everything open has them all.
{ const LV = { f_rug_sack: 1, f_rug_tyre: 1, f_rug_flour: 2, f_rug_road: 3, f_rug_flower: 4, f_rug_army: 5, f_rug_red: 6, f_rug_hide: 7, f_rug_grand: 8, f_carpet_rug: 3 };
  for (const [id, lv] of Object.entries(LV)) assert.equal(D.OPEN_FURNITURE[id], lv, id + ' opens at ' + lv);
  for (const [id, lv] of Object.entries(LV)) { const [w, h] = SIZE[id], f = D.FLOORS[lv - 1]; assert(Math.max(w, h) <= Math.max(f.cols, f.rows) && Math.min(w, h) <= Math.min(f.cols, f.rows), id + ' fits the diner of its level'); }
  const n = boot(), ns = n.G.state; ns.layout = ns.layout.filter(x => !D.isRug(x)); ns.furnitureInv = {};
  ns.floor = 0; assert(n.G.furnOpen('f_rug_sack') && n.G.furnOpen('f_rug_tyre') && !n.G.furnOpen('f_rug_flour'));
  ns.floor = 6; assert(n.G.furnOpen('f_rug_hide') && !n.G.furnOpen('f_rug_grand')); ns.floor = 7; assert(n.G.furnOpen('f_rug_grand'));
  const old = plain(boot().G.state); delete old.open; const o = boot({ [KEY]: JSON.stringify(old) }); assert(NEW.every(id => o.G.furnOpen(id)), 'a save with everything open keeps everything open'); }

// ---- An old save: the patchwork rug stays where it lies, over the door cell too, and nothing goes to stock.
{ const save = plain(a.G.state); save.floor = 2; save.posts = { boss: null, chef: null, waiter: null }; save.furnitureInv = { f_scrap_table: 1 };
  save.layout = [{ uid: 100, id: 'f_counter', x: 2, y: 0, rot: 3, wide: 1 }, { uid: 101, id: 'f_scrap_table', x: 0, y: 2 }, { uid: 102, id: 'f_scrap_table', x: 2, y: 2 }, { uid: 103, id: 'f_barrel_stove', x: 1, y: 0, rot: 1 }, { uid: 104, id: 'f_carpet_rug', x: 3, y: 2, rot: 0 }];
  const o = boot({ [KEY]: JSON.stringify(save) }), lay = o.G.state.layout;
  assert.equal(JSON.stringify(lay.map(n => [n.uid, n.id, n.x, n.y, n.rot || 0])), JSON.stringify(save.layout.map(n => [n.uid, n.id, n.x, n.y, n.rot || 0])), 'nothing moves');
  assert(!o.G.state.furnitureInv.f_carpet_rug && o.G.state.furnitureInv.f_scrap_table === 1 && !o.G.state.placementNotice, 'nothing goes to stock');
  const again = boot(o.db); assert.equal(JSON.stringify(again.G.state.layout), JSON.stringify(lay), 'and again'); }

// ---- Pictures: the cards and the box use rugs.webp, cell 10 + rug; the codex has a page for them.
for (const id of NEW) { const k = def(id).rug, icon = G.furnitureIcon(def(id)), box = G.furnPicHtml(id, 76, 62, '1px');
  assert(icon.includes("url('./art/rugs.webp')") && icon.includes(`--pos:${(10 + k) % 5 * 25}% ${Math.floor((10 + k) / 5) * 100 / 3}%`), id + ' icon');
  assert(box.includes("url('./art/rugs.webp')"), id + ' box picture'); assert(D.goodsDef('furn:' + id).shape.length <= 8, id + ' fits the box'); }
assert(G.codexFurniture().filter(e => D.isRug(e.id)).every(e => e.sec === '地毯'), 'the codex has a rug section');

// ---- The tutorial task: a piece on a rug.
{ const task = a.L._test.ALL.find(t => t.id === 'decorate.rug'); assert(task, 'a task for the rugs');
  s.floor = 7; s.layout = [{ ...ct }, { ...grand }]; assert.equal(task.count(), 0, 'a rug alone');
  s.layout.push(at('f_cactus', 6, 5, 0, 3)); assert.equal(task.count(), 0, 'a piece beside it');
  s.layout.push({ ...table }); assert.equal(task.count(), 1, 'a piece on it'); }

// ---- Drawing: the new rugs lie flat on exactly their cells, before every other piece, with no shadow sprite.
(async () => {
  const r = sceneBoot(); await r.open();
  r.state.layout.push({ uid: 900, id: 'f_rug_sack', x: 0, y: 2, rot: 0 }, { uid: 901, id: 'f_rug_flour', x: 3, y: 1, rot: 0 });   // under the first table, and beside the desk
  r.frames(1);
  const calls = r.calls, rugs = calls.filter(x => x[0] === 'rugs.webp'), first = calls.findIndex(x => ['furn.png', 'details.webp', 'asym-left.webp', 'asym-back.webp', 'furn-back.webp'].includes(x[0]));
  assert.equal(rugs.length, 2, 'both rugs drawn');
  assert(rugs.every(x => calls.indexOf(x) < first), 'rugs under everything');
  const [sack, flour] = [0, 2].map(k => rugs.find(x => x[1] === k % 5 * 240 + 1 && x[2] === Math.floor(k / 5) * 240 + 1));
  assert(sack && flour, 'cells of the first two rows');
  assert.deepEqual(plain([sack.slice(5), sack.at]), [[-.5, -.5, 1, 1], [.5, 2.5]], 'the mat covers its cell');
  assert.deepEqual(plain([flour.slice(5), flour.at]), [[-.5, -1, 1, 2], [3.5, 2]], 'the runner covers its two cells');
  r.state.layout.at(-1).rot = 1; r.frames(1);
  const turned = r.calls.find(x => x[0] === 'rugs.webp' && x[1] === 481); assert.deepEqual(plain([turned.slice(5), turned.at]), [[-.5, -1, 1, 2], [4, 1.5]], 'turned, it lies across');
  assert(!r.calls.some(x => x[0] === 'furn.png' && x[2] / 240 * 5 + x[1] / 240 >= 20), 'no furn.png cell for a new rug');
  console.log('Rugs passed: two layers, door, posts, desk and paths, one bonus per design, levels, old saves, pictures, the task and the flat drawing');
})().catch(e => { console.error(e); process.exitCode = 1; });
