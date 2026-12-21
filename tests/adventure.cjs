// Run from the game root: node tests/adventure.cjs
// Map adventure: endless unique map, daily beasts, food, walking, battles, coming home and saves.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = new Date(2026, 11, 21, 12).getTime();
function boot(db = {}) {
  const els = {}, frames = new Map(); let raf = 0, ms = 0;
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : noop, set: (o, k, v) => (o[k] = v, true) });
  const get = id => { if (els[id]) return els[id]; const cls = new Set(), on = {}; return els[id] = { on, cls, hidden: false, clientWidth: 360, clientHeight: 600, classList: { contains: k => cls.has(k), toggle: (k, v = !cls.has(k)) => { v ? cls.add(k) : cls.delete(k); }, add: k => cls.add(k), remove: k => cls.delete(k) }, style: {}, dataset: {}, innerHTML: '', querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: (k, f) => { on[k] = f; }, appendChild: noop, getContext: () => ctx, getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 600 }) }; };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance: { now: () => ms }, console, Image: class {}, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, requestAnimationFrame: f => (frames.set(++raf, f), raf), cancelAnimationFrame: id => frames.delete(id), wall: () => now });
  vm.runInContext('Date.now = () => wall()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { cloudPayload, applyCloudState, saveState, get state() { return state; }, D, adventure, mode: setMainMode, open: openDrawer, press(hit) { judgeCaptureTap(hit ? capTargetDeg + captureSpan() / 2 : capTargetDeg - 20); }, get cap() { return mode; }, set cap(v) { mode = v; }, get hits() { return capHits; }, get target() { return activeTarget; } };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  const run = n => { for (let i = 0; i < n; i++) { ms += 40; now += 40; const list = [...frames.values()]; frames.clear(); list.forEach(f => f(ms)); } };
  const g = c.game;
  return { g, A: c.window.RIFT_ADVENTURE, T: g.adventure.test, get, db, run, get adv() { return g.state.adv; }, get box() { return els.advStage.innerHTML; },
    fight(hit) { get('advKey0').onclick(); for (let i = 0; i < 12 && g.cap === 'capture'; i++) { g.press(hit); run(5); } } };
}
let x = boot(); const { A } = x, near = (w, r, day) => { const out = []; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const t = w.thing(i, j, day); if (t && t.kind !== 'home') out.push(i + ',' + j + t.kind + (t.foe ?? '')); } return out.join(' '); };

// Every map is its own, looks the same on every visit, and has no edge.
const maps = new Set(); for (let s = 0; s < 500; s++) maps.add(near(A.world(s * 7919 + 1), 10, 100)); assert.equal(maps.size, 500);
const w = A.world(12345); assert.equal(near(w, 20, 5), near(A.world(12345), 20, 5));
const far = 1e6; let count = { beast: 0, junk: 0, ruin: 0 }, lands = {}; for (let i = 0; i < 200; i++) for (let j = 0; j < 200; j++) { const t = w.thing(far + i, -far + j, 5); if (t) count[t.kind]++; const l = w.land(far + i, -far + j).id; lands[l] = (lands[l] || 0) + 1; }
assert(count.beast / 4e4 > .035 && count.beast / 4e4 < .055, 'beasts ' + count.beast); assert(count.junk > 700 && count.ruin > 150, JSON.stringify(count)); assert.equal(Object.keys(lands).length, 4); assert.equal(w.level(far, 0), 5); assert.equal(w.level(3, 3), 1);
// Only beasts change with the day. The day turns at local midnight.
const kinds = (d, k) => near(w, 30, d).split(' ').filter(t => t.includes(k)).join(); assert.notEqual(kinds(5, 'beast'), kinds(6, 'beast')); assert.equal(kinds(5, 'junk') + kinds(5, 'ruin'), kinds(6, 'junk') + kinds(6, 'ruin'));
assert.equal(A.dayOf(new Date(2026, 11, 21, 0, 1)), A.dayOf(new Date(2026, 11, 21, 23, 59))); assert.equal(A.dayOf(new Date(2026, 11, 22, 0, 1)) - A.dayOf(new Date(2026, 11, 21, 23, 59)), 1);
// Lit cells survive saving, also left of and above home, and stay small.
const f = A.fog(); let px = 0, py = 0, seedR = 7; const rnd = () => (seedR = seedR * 16807 % 2147483647) / 2147483647;
for (let i = 0; i < 1e5; i++) { rnd() < .5 ? px += rnd() < .5 ? 1 : -1 : py += rnd() < .5 ? 1 : -1; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) f.light(px + a, py + b); }
const packedMap = JSON.stringify(f.dump()), f2 = A.fog(JSON.parse(packedMap)); assert(packedMap.length < 6e5, 'map is ' + packedMap.length);
for (let i = -90; i < 90; i++) for (let j = -90; j < 90; j++) assert.equal(f.has(i, j), f2.has(i, j));

// Nothing happens on the map before packing. Dishes become steps and cost their materials.
const s = x.g.state; s.vault = { rotten_beef: 7 }; s.dishes = [{ id: 1, name: '牛肉汤', steps: 1, reqLevel: 1, edibleStars: 3, darkStars: 0, materials: { rotten_beef: 2 } }];
x.g.mode('map'); assert.equal(x.get('advView').style.display, 'flex'); assert.equal(x.get('restaurantView').style.display, 'none'); assert.equal(x.get('arView').style.display, 'none'); x.run(3);
x.T.tap(1, 0); assert.equal(x.adv.trip, null);
x.g.open('trip'); assert(x.get('tabTrip').innerHTML.includes('食材还够 3 份')); x.T.packed[1] = 2; x.T.depart();
assert.equal(x.adv.trip.steps, 8 + 2 * (8 + 6)); assert.equal(s.vault.rotten_beef, 3); assert(!x.get('drawer').cls.has('open'));

// Walk: one step per cell, light around, stops when told. A clean seed keeps the way free.
const place = (kind, foe) => { const real = x.T.w.thing; x.T.w.thing = (a, b, d) => !a && !b ? { kind: 'home' } : a === 3 && !b ? { kind, foe } : null; return () => { x.T.w.thing = real; }; };
place('beast', 0); assert(!x.T.lit.has(4, 0)); x.T.tap(2, 0); assert.equal(x.T.path.length, 2); x.run(20);
assert.deepEqual([x.adv.x, x.adv.y], [1, 0], 'stops as soon as the beast comes into view'); assert.equal(x.adv.trip.steps, 35);
x.T.tap(2, 0); x.run(20); assert.equal(x.adv.x, 2); assert(x.T.lit.has(4, 1)); assert(!x.T.lit.has(5, 0));
x.T.tap(4, 0); assert(x.T.path.every(([a, b]) => !(a === 3 && b === 0)), 'walks around beasts'); x.T.tap(4, 0); assert.equal(x.T.path.length, 0, 'a tap stops the walk'); x.run(8);
Object.assign(x.adv, { x: 2, y: 0, prev: { x: 1, y: 0 } });

// Battle on the common ring, on the map's own stage. Losing drops 30 % of the common finds and steps back.
Object.assign(x.adv.trip.loot, { rotten_beef: 10 }); const gold = Object.keys(x.g.D.ITEMS).find(id => x.g.D.ITEMS[id].tier === 3); x.adv.trip.loot[gold] = 4;
const food = x.adv.trip.steps, before = s.gold; x.T.tap(3, 0); assert(x.T.card.title.includes('裂齿兽')); assert.equal(x.adv.trip.steps, food, 'touching costs no food');
x.get('advKey0').onclick(); assert(x.box.includes('反击')); assert(x.g.adventure.busy()); x.get('btnModeAR').onclick(); assert.equal(x.get('arView').style.display, 'none', 'cannot leave for AR during a battle');
x.get('btnGoHome').onclick(); assert(x.adv.trip); for (let i = 0; i < 6 && x.g.cap === 'capture'; i++) { x.g.press(false); x.run(5); }
assert(x.T.card.title.includes('打输了')); assert.equal(x.box, ''); assert.equal(x.adv.trip.loot.rotten_beef, 7); assert.equal(x.adv.trip.loot[gold], 4); assert.deepEqual([x.adv.x, x.adv.y], [1, 0]); assert.equal(x.T.thingAt(3, 0).kind, 'beast', 'the beast stays'); assert.equal(s.gold, before); assert.equal(s.vault.rotten_beef, 3, 'warehouse is safe');
x.get('advKey0').onclick(); x.T.tap(2, 0); x.run(12); x.T.tap(3, 0); const had = Object.values(x.adv.trip.loot).reduce((a, b) => a + b); x.fight(true);
assert(x.T.card.title.includes('打赢了')); const got = Object.values(x.adv.trip.loot).reduce((a, b) => a + b) - had; assert(got >= 1 && got <= 3); assert.equal(x.T.thingAt(3, 0), null); x.get('advKey0').onclick();
now += 86400e3; assert.equal(x.T.thingAt(3, 0).kind, 'beast', 'back the next day'); now -= 86400e3;
// A capture that is still open in AR is not overwritten.
x.g.cap = 'capture'; delete x.adv.done['3,0']; x.T.tap(3, 0); x.get('advKey0').onclick(); assert(!x.g.adventure.busy()); x.g.cap = 'idle'; x.get('advKey1').onclick();
// Junk and ruins.
for (const [kind, days] of [['junk', 3], ['ruin', 4000]]) { place(kind); delete x.adv.done['3,0']; x.T.tap(3, 0); x.get('advKey0').onclick(); assert.match(x.T.card.title, /翻到了|遗迹里有/); x.get('advKey0').onclick();
  assert(!x.T.thingAt(3, 0) || x.T.thingAt(3, 0).spent); now += (days - 1) * 86400e3; assert(!x.T.thingAt(3, 0) || x.T.thingAt(3, 0).spent); now += 86400e3; if (kind === 'junk') assert.equal(x.T.thingAt(3, 0).kind, 'junk'); else assert(x.T.thingAt(3, 0).spent); now -= days * 86400e3; }

// Reopen in the middle of a trip: same place, food, finds and light.
x.g.mode('rest'); const again = boot({ ...x.db }); again.g.mode('map'); again.run(2); assert.deepEqual(JSON.parse(JSON.stringify(again.adv)), JSON.parse(JSON.stringify(x.adv))); assert(again.T.lit.has(4, 1)); assert(!again.T.lit.has(40, 40));
// Export carries the map; a foreign map never lands on this seed.
const file = x.g.adventure.dump(); assert.equal(file.seed, x.adv.seed); const other = boot(); other.g.adventure.restore(file); assert.equal(other.db.rift_map_v1, undefined); other.g.state.adv = JSON.parse(JSON.stringify(x.adv)); other.g.adventure.restore(JSON.parse(JSON.stringify(file))); other.g.mode('map'); other.run(2); assert(other.T.lit.has(4, 1));
// Food runs out: home with everything. Home puts the finds into the warehouse once.
x.g.mode('map'); place('junk'); x.adv.done = {}; Object.assign(x.adv, { x: 0, y: 5 }); x.adv.trip.steps = 1; x.adv.trip.gold = 30; const vault = s.vault.rotten_beef || 0, beef = x.adv.trip.loot.rotten_beef || 0, purse = s.gold;
x.T.tap(0, 7); x.run(20); assert.equal(x.adv.trip, null); assert.deepEqual([x.adv.x, x.adv.y], [0, 0]); assert.equal(s.vault.rotten_beef, vault + beef); assert.equal(s.gold, purse + 30); assert.match(x.T.card.title, /干粮吃完/); x.T.goHome(); assert.equal(s.vault.rotten_beef, vault + beef);
// Replacing the save in the middle of a battle leaves nothing stuck. Out of sight the battle waits.
{ const y = boot(), real = y.g.state; y.g.mode('map'); y.run(2); y.T.depart(); y.T.w.thing = (a, b) => a === 2 && !b ? { kind: 'beast', foe: 1 } : null; y.T.tap(1, 0); y.run(10); y.T.tap(2, 0); y.get('advKey0').onclick(); assert(y.g.adventure.busy());
  y.g.mode('rest'); const was = y.g.cap; y.run(200); assert.equal(y.g.cap, was); y.g.mode('map'); assert(y.box.includes('反击'));
  real.adv = A.fresh(); y.run(3); assert(!y.g.adventure.busy()); assert.equal(y.box, ''); }
// The cloud save carries the map to a new phone, and nothing written before the reload replaces it.
{ const cloud = JSON.parse(JSON.stringify(x.g.cloudPayload())); assert.equal(cloud.state.map.seed, x.adv.seed); const phone = boot(); phone.g.mode('map'); phone.run(3); phone.g.applyCloudState(cloud); phone.g.saveState(); phone.g.mode('rest'); phone.run(3);
  const next = boot({ ...phone.db }); assert.equal(next.adv.seed, x.adv.seed); assert.equal(next.g.state.map, undefined); next.g.mode('map'); next.run(2); assert(next.T.lit.has(4, 1)); }
// Old and broken saves.
for (const bad of [undefined, null, {}, { seed: 'x' }, { seed: 5, x: 'a', done: 3, trip: { steps: null } }]) { const n = A.normalize(bad); assert(Number.isInteger(n.seed) && n.x === 0 && n.trip === null && typeof n.done === 'object'); }
const old = JSON.parse(x.db.rift_bistro_v7); delete old.adv; const up = boot({ rift_bistro_v7: JSON.stringify(old) }); assert(Number.isInteger(up.adv.seed)); up.g.mode('map'); up.run(3);
// Every beast on every level stays inside playable ring limits.
const sizes = []; for (const foe of A.FOES) for (let l = 1; l <= 5; l++) { const r = x.T.ringFor(foe, l); sizes.push(r.arcDeg / (r.speed * 115)); assert(r.hits >= 2 && r.hits <= 8); } const least = Math.min(...sizes); assert(least >= .07, 'shortest window ' + least);
assert.equal(A.FOES.length, 8);
console.log('Adventure passed: shortest hit window', Math.round(least * 1000), 'ms · 100k-step map', Math.round(packedMap.length / 1024), 'KB');
