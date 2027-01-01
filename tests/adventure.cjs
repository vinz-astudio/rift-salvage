// Run from the game root: node tests/adventure.cjs
// Map adventure: endless unique map, daily beasts, food, walking, battles, coming home and saves.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = new Date(2026, 11, 21, 12).getTime();
function boot(db = {}) {
  const els = {}, frames = new Map(); let raf = 0, ms = 0;
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : noop, set: (o, k, v) => (o[k] = v, true) });
  const get = id => { if (els[id]) return els[id]; const cls = new Set(), on = {}; return els[id] = { on, cls, hidden: false, clientWidth: 360, clientHeight: 600, classList: { contains: k => cls.has(k), toggle: (k, v = !cls.has(k)) => { v ? cls.add(k) : cls.delete(k); }, add: k => cls.add(k), remove: k => cls.delete(k) }, style: { setProperty: noop }, dataset: {}, innerHTML: '', querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: (k, f) => { on[k] = f; }, appendChild: noop, getContext: () => ctx, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 600, width: 360, height: 600 }) }; };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance: { now: () => ms }, console, Image: class {}, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: f => (frames.set(++raf, f), raf), cancelAnimationFrame: id => frames.delete(id), wall: () => now });
  vm.runInContext('Date.now = () => wall(); { const real = Math.random; Math.random = () => globalThis.__rnd ?? real(); }', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { cloudPayload, applyCloudState, saveState, get state() { return state; }, D, adventure, mode: setMainMode, open: openDrawer, press(hit, right = false) { judgeCaptureTap(hit ? capTargetDeg + captureSpan() / 2 : capTargetDeg - 20, right); }, rush: pressCapture, get ring() { return { angle: capTargetDeg, span: captureSpan(), dir: capDir, pointer: capAngle }; }, get bonus() {return rightBonus()}, edge(right) { judgeCaptureTap(capTargetDeg+1,right); }, get stop() { return capHoldUntil - performance.now(); }, get cap() { return mode; }, set cap(v) { mode = v; }, get hits() { return capHits; }, get target() { return activeTarget; } };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
    if (f === 'data') Object.assign(c.window.RIFT_DATA.RING, { ready: 0, rush: 0, end: 0 });   // the openings have their own test in v12.cjs
  }
  const run = n => { for (let i = 0; i < n; i++) { ms += 40; now += 40; const list = [...frames.values()]; frames.clear(); list.forEach(f => f(ms)); } };
  const g = c.game;
  require('./saves/older.cjs')(g.state, g.D);
  return { g, prompt: value => { c.window.RIFT_ASK = { sure: async () => true, text: async () => value }; }, rnd: v => { c.__rnd = v; }, A: c.window.RIFT_ADVENTURE, T: g.adventure.test, get, db, run, get adv() { return g.state.adv; }, get box() { return els.advStage.innerHTML; },
    fight(hit) { get('advKey0').onclick(); for (let i = 0; i < 40 && g.cap === 'capture' && !g.target.rush; i++) { g.press(hit); run(5); } run(60); } };
}
// Steps that wait for the game's question card run at the end, one after another.
const later = [];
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

// Lunch boxes are packed at the diner, cost materials and refill stamina.
const near1 = (a, b, why) => assert(Math.abs(a - b) < .6, (why || '') + ' ' + a + ' / ' + b), MIN = 60000;
const s = x.g.state; s.vault = { rotten_beef: 7 }; s.dishes = [{ id: 1, name: '牛肉汤', steps: 1, reqLevel: 1, edibleStars: 3, darkStars: 0, materials: { rotten_beef: 2 } }];
const soup = s.dishes[0]; // A ruin can prepend a new recipe later.
x.g.mode('map'); assert.equal(x.get('advView').style.display, 'flex'); assert.equal(x.get('restaurantView').style.display, 'none'); assert.equal(x.get('arView').style.display, 'none'); x.run(3);
x.g.open('trip', 'gear'); assert(!x.get('tripGearPane').innerHTML.includes('快捷道具')); x.T.packBox(soup); x.T.packBox(soup); assert.equal(s.vault.rotten_beef, 3); assert.equal(x.adv.bento.length, 2);
x.T.eat(0); assert.equal(x.adv.bento.length, 2, 'a full bar keeps the box'); x.adv.sta = 10; x.T.eat(0); near1(x.adv.sta, 54); assert.equal(x.adv.bento.length, 1); x.adv.sta = 100; x.get('drawer').cls.delete('open');

// Walk: one step per cell, light around, stops when told. A clean seed keeps the way free.
const place = (kind, foe) => { const real = x.T.w.thing; x.T.w.thing = (a, b, d) => !a && !b ? { kind: 'home' } : a === 3 && !b ? { kind, foe } : null; return () => { x.T.w.thing = real; }; };
place('beast', 0); assert(!x.T.lit.has(4, 0)); x.T.tap(2, 0); assert.equal(x.T.path.length, 2); x.run(20);
assert.deepEqual([x.adv.x, x.adv.y], [1, 0], 'stops as soon as the beast comes into view'); near1(x.adv.sta, 99.6);
x.T.tap(2, 0); x.run(20); assert.equal(x.adv.x, 2); assert(x.T.lit.has(4, 1)); assert(!x.T.lit.has(5, 0));
x.T.tap(4, 0); assert(x.T.path.every(([a, b]) => !(a === 3 && b === 0)), 'walks around beasts'); x.T.tap(4, 0); assert.equal(x.T.path.length, 0, 'a tap stops the walk'); x.run(8);
Object.assign(x.adv, { x: 2, y: 0, prev: { x: 1, y: 0 } });

// Battle on the common ring, on the map's own stage. Losing drops 30 % of the common finds and steps back.
Object.assign(x.adv.loot, { rotten_beef: 10 }); const gold = Object.keys(x.g.D.ITEMS).find(id => x.g.D.ITEMS[id].tier === 3); x.adv.loot[gold] = 4;
const food = x.adv.sta, before = s.gold; x.T.tap(3, 0); assert(x.T.card.title.includes('裂齿兽')); assert(!x.get('advCard').cls.has('settle')); near1(x.adv.sta, food, 'touching is free');
x.get('advKey0').onclick(); assert(x.box.includes('出手')); near1(x.adv.sta, food - A.RULES.cost.fight, 'a fight tires'); assert(x.g.adventure.busy()); x.get('expedition').onclick(); assert.equal(x.get('arView').style.display, 'none', 'cannot leave for AR during a battle');
x.get('btnGoHome').onclick(); assert.equal(x.adv.x, 2); x.get('btnCamp').onclick(); assert(!x.adv.camp.up); for (let i = 0; i < 6 && x.g.cap === 'capture'; i++) { x.g.press(false); x.run(5); }
// Result cards sit in the middle of the screen. A button level with the attack keys waits, one clear of them does not.
const at = (id, top) => { x.get(id).getBoundingClientRect = () => ({ top, bottom: top + 48, height: 48 }); };
assert(x.get('advKey0').disabled && x.get('advKey0').cls.has('key-wait'));
assert(x.T.card.title.includes('打输了')); assert(x.get('advCard').cls.has('settle')); assert.equal(x.box, ''); assert.equal(x.adv.loot.rotten_beef, 7); assert.equal(x.adv.loot[gold], 4); assert.deepEqual([x.adv.x, x.adv.y], [1, 0]); assert.equal(x.T.thingAt(3, 0).kind, 'beast', 'the beast stays'); assert.equal(s.gold, before); assert.equal(s.vault.rotten_beef, 3, 'warehouse is safe');
x.get('advKey0').onclick(); x.T.tap(2, 0); x.run(12); x.T.tap(3, 0); for (const id of ['triggerPad', 'rightPad', 'eventQuit']) at(id, 500); at('advKey0', 440); x.get('advKey0').disabled = false; const sum = o => Object.values(o).reduce((a, b) => a + b, 0), had = sum(x.adv.loot) + sum(s.vault), purse0 = s.gold; x.fight(true);
assert(x.T.card.title.includes('打赢了')); assert(!x.get('advKey0').disabled); assert(x.get('advCard').cls.has('settle')); assert.equal(Object.keys(x.adv.loot).length, 0, 'battle rewards go straight to the warehouse'); assert(s.gold >= purse0); const got = sum(x.adv.loot) + sum(s.vault) - had; assert(got >= 2 && got <= 18); assert.equal(x.T.thingAt(3, 0), null); x.get('advKey0').onclick();
now += 86400e3; assert.equal(x.T.thingAt(3, 0).kind, 'beast', 'back the next day'); now -= 86400e3;
// A capture that is still open in AR is not overwritten.
x.g.cap = 'capture'; delete x.adv.done['3,0']; x.T.tap(3, 0); x.get('advKey0').onclick(); assert(!x.g.adventure.busy()); x.g.cap = 'idle'; x.get('advKey1').onclick();
// Junk and ruins.
for (const [kind, days] of [['junk', 3], ['ruin', 4000]]) { place(kind); delete x.adv.done['3,0']; x.T.tap(3, 0); x.get('advKey0').onclick(); assert.match(x.T.card.title, /翻到了|遗迹里有/); x.get('advKey0').onclick();
  assert(!x.T.thingAt(3, 0) || x.T.thingAt(3, 0).spent); now += (days - 1) * 86400e3; assert(!x.T.thingAt(3, 0) || x.T.thingAt(3, 0).spent); now += 86400e3; if (kind === 'junk') assert.equal(x.T.thingAt(3, 0).kind, 'junk'); else assert(x.T.thingAt(3, 0).spent); now -= days * 86400e3; }

// Reopen in the middle of a trip: same place, food, finds and light.
x.g.mode('rest'); const again = boot({ ...x.db }); again.g.mode('map'); again.run(2); assert.deepEqual(JSON.parse(JSON.stringify(again.adv)), JSON.parse(JSON.stringify(x.adv))); assert(again.T.lit.has(4, 1)); assert(!again.T.lit.has(40, 40));
// Export carries the map; a foreign map never lands on this seed.
const file = x.g.adventure.dump(); assert.equal(file.seed, x.adv.seed); const other = boot(); other.g.adventure.restore(file); assert.equal(other.db.rift_map_v1, undefined); other.g.state.adv = JSON.parse(JSON.stringify(x.adv)); other.g.adventure.restore(JSON.parse(JSON.stringify(file))); other.g.mode('rest'); other.g.mode('map'); other.run(2); assert(other.T.lit.has(4, 1));
// Stamina: far on foot, slow on the road, quick at the camp, by the real clock. Nothing works without it, and nobody is stranded.
x.g.mode('map'); place('junk'); x.adv.done = {}; const set = o => { Object.assign(x.adv, { sta: 0, staAt: now }, o); }; assert(A.RULES.stamina / A.RULES.cost.walk >= 200);
set({ x: 0, y: 5 }); x.T.tap(0, 6); assert.match(x.T.card.title, /体力不够/); assert.equal(x.adv.y, 5); assert(x.T.card.keys.some(k => k[0] === '扎营') && x.T.card.keys.some(k => k[0].startsWith('吃便当'))); x.T.card.keys.at(-1)[1]();
now += 60 * MIN; near1(x.T.stamina(), 12.5, 'slow'); set({ x: 2, y: 0 }); x.T.tap(3, 0); x.get('advKey0').onclick(); assert.match(x.T.card.title, /体力不够/); assert.equal(x.T.thingAt(3, 0).kind, 'junk'); x.T.card.keys.at(-1)[1]();
// Pitching sends the haul home at once. The camp rests faster, stays where it is, and can be reached from the diner.
x.adv.gold = 30; x.adv.loot.rotten_beef = (x.adv.loot.rotten_beef || 0) + 5; const vault =s.vault.rotten_beef || 0, beef = x.adv.loot.rotten_beef || 0, purse = s.gold; assert(beef > 0); x.T.pitch(); assert(x.adv.camp.up); assert.equal(s.vault.rotten_beef, vault + beef); assert.equal(s.gold, purse + 30); assert.equal(Object.keys(x.adv.loot).length, 0); x.T.card.keys[0][1]();
set({}); now += 30 * MIN; near1(x.T.stamina(), 50, 'camp'); x.T.travel(0, 0); near1(x.adv.sta, 50); assert(x.adv.camp.up); x.T.travel(2, 0); assert.deepEqual([x.adv.x, x.adv.y], [2, 0]);
// Walking back onto the camp also sends the haul.
Object.assign(x.adv, { x: 1, y: 0 }); x.adv.loot = { rotten_beef: 2 }; x.T.tap(2, 0); x.run(8); assert.equal(s.vault.rotten_beef, vault + beef + 2);
// A few boxes a day from the diner to the camp, none on the road.
s.vault.rotten_beef = 40; x.adv.bento = []; for (let i = 0; i < 4; i++) x.T.packBox(soup); assert.equal(x.adv.bento.length, 2); assert.equal(s.vault.rotten_beef, 36); now += 86400e3; x.T.packBox(soup); assert.equal(x.adv.bento.length, 3); now -= 86400e3;
// Packing it up starts the wait. Technology shortens rest and wait, also a wait already running.
x.T.fold(); assert(!x.adv.camp.up); near1(x.T.waitLeft() / MIN, 60); x.T.pitch(); assert(!x.adv.camp.up); x.T.packBox(soup); assert.equal(x.adv.bento.length, 3); s.gold = 4000; x.T.upgradeCamp(); assert.equal(x.adv.camp.lv, 2); assert.equal(s.gold, 0); near1(x.T.waitLeft() / MIN, 45); x.T.upgradeCamp(); assert.equal(x.adv.camp.lv, 2);
now += 46 * MIN; x.T.pitch(); assert(x.adv.camp.up); x.T.card.keys[0][1](); for (let i = 1; i < 5; i++) { const a = A.CAMPS[i - 1], b = A.CAMPS[i]; assert(b.rest < a.rest && b.wait < a.wait && b.boxes > a.boxes && b.cost > a.cost); }
Object.assign(x.adv, { x: 5, y: 5 }); x.T.fold(); assert(x.adv.camp.up, 'must stand on it'); set({ staAt: now + 1e7, sta: 5 }); near1(x.T.stamina(), 5, 'clock set back');
{ const o = A.normalize({ seed: 5, x: 3, y: 4, done: {}, trip: { steps: 9, loot: { rotten_beef: 2 }, gold: 7 } }); assert.deepEqual([o.x, o.loot.rotten_beef, o.gold, o.sta, o.trip], [3, 2, 7, 100, undefined]); }
// Replacing the save in the middle of a battle leaves nothing stuck. Out of sight the battle waits.
{ const y = boot(), real = y.g.state; y.g.mode('map'); y.run(2); y.T.w.thing = (a, b) => a === 2 && !b ? { kind: 'beast', foe: 1 } : null; y.T.tap(1, 0); y.run(10); y.T.tap(2, 0); y.get('advKey0').onclick(); assert(y.g.adventure.busy());
  y.g.mode('rest'); const was = y.g.cap; y.run(200); assert.equal(y.g.cap, was); y.g.mode('map'); assert(y.box.includes('出手'));
  real.adv = A.fresh(); y.run(3); assert(!y.g.adventure.busy()); assert.equal(y.box, ''); }
// The cloud save carries the map to a new phone, and nothing written before the reload replaces it.
{ const cloud = JSON.parse(JSON.stringify(x.g.cloudPayload())); assert.equal(cloud.state.map.seed, x.adv.seed); const phone = boot(); phone.g.mode('map'); phone.run(3); phone.g.applyCloudState(cloud); phone.g.saveState(); phone.g.mode('rest'); phone.run(3);
  const next = boot({ ...phone.db }); assert.equal(next.adv.seed, x.adv.seed); assert.equal(next.g.state.map, undefined); next.g.mode('map'); next.run(2); assert(next.T.lit.has(4, 1)); }
// Skills: runs of hits or of precise hits set them off, a miss or a loose hit starts the count again.
{ const S = (list, hits = 9) => { const b = A.battle(hits * 18, list.map(([id, on]) => ({ id, on }))); b.rng = () => .99; return b; }, go = (b, keys) => [...keys].map(k => b.press(k !== 'x', k === 's'));
  // Each hit in a row adds 10 % (no crit here): 9.3 x 1.1 + 14 x 1.2.
  let b = S([]); go(b, 'hs'); assert.equal(b.max - b.hp, 27); b = S([['torch', 'combo3']]); assert.equal(go(b, 'hhxhhh').map(r => r.fired.length).join(''), '000001'); assert.equal(b.max - b.hp, 74); assert.equal(b.lives, 2);
  b = S([['torch', 'sharp2']]); assert.equal(go(b, 'shssss').map(r => r.fired.length).join(''), '000101');
  b = S([['hands', 'combo3']]); go(b, 'xhhh'); assert.equal(b.lives, 3); b = S([['iron_plate', 'combo3']]); assert(go(b, 'hhhx')[3].saved); assert.equal(b.lives, 3); go(b, 'x'); assert.equal(b.lives, 2);
  b = S([['freezer', 'combo3'], ['smoker', 'combo3'], ['mortar', 'combo3']]); assert.deepEqual([b.speed(), b.arc(), b.core()], [1, 1, .4]); go(b, 'hhh'); assert(b.speed() < 1 && b.wide && b.arc() > A.SLOW.arc && b.core() > .4); go(b, 'xhxh'); assert.deepEqual([b.speed(), b.arc()], [1, 1]);
  for (const [id, k] of Object.entries(A.SKILLS)) { assert(x.g.D.UTENSILS.some(u => u.id === id) || k.ico, id); assert(k.text(1) && k.text(2.7)); for (const on of Object.keys(A.TRIGGERS)) { b = S([[id, on]], 2); go(b, 'ssssssssss'); assert.equal(b.hp, 0); } }
  // New v13.19 skills & triggers: parry reflects miss, combo_lock preserves combo, fever speeds & boosts, overcharge crits, alt3 & crit2 trigger.
  b = S([['counter_parry', 'combo3']], 9); go(b, 'hhh'); const hpPre = b.hp; const rP = b.press(false); assert(rP.parried && rP.saved && b.lives === 3 && hpPre === b.hp, 'a parry saves the heart and does no damage');
  for (const id of Object.keys(A.SKILLS)) { b = S([[id, 'miss1'], ['torch', 'combo3'], ['freezer', 'crit2']], 40); go(b, 'hh'); const was = b.hp; for (let i = 0; i < 6; i++) { b.lives = 3; b.press(false); } assert.equal(b.hp, was, id + ': a miss never does damage'); assert(b.press(true).dealt > 0); }
  b = S([['combo_lock', 'combo3']], 9); go(b, 'hhh'); assert.equal(b.combo, 3); b.press(false); assert.equal(b.combo, 3, 'combo_lock preserves combo on miss'); b = S([['iron_plate', 'miss1']], 40); go(b, 'hh'); b.press(false); assert.equal(b.lives, 2); let c = b.charge; for (let i = 0; i < 9; i++) b.press(false); assert(b.lives === 2 && Math.abs(b.charge - c - 13.5) < 1e-9, 'each miss that costs no heart fills the bar a little');
  // Griddle Guard: on top of the shields there are, six at most, never fewer than before; each one held makes hits stronger until the fight ends, and a miss costs one.
  b = S([], 999); b.guard = 3; const plainHit = b.press(true).dealt; b.cast('iron_plate', 2); assert.equal(b.guard, 5); b.combo = 0; assert.equal(b.press(true).dealt, Math.round(plainHit * 1.15)); b.press(false); assert.deepEqual([b.guard, b.lives], [4, 3]);
  assert(Math.abs(b.plated() - .12) < 1e-9); b.cast('iron_plate', 9); assert.equal(b.guard, A.PLATE.most); b.guard = 8; b.cast('iron_plate', 1); assert.equal(b.guard, 8); assert(Math.abs(b.plated() - .18) < 1e-9, 'six count');
  b.guard = 0; assert.equal(b.plated(), 0); b = S([]); b.guard = 5; assert.equal(b.plated(), 0, 'shields alone add nothing');
  b = S([['oven', 'miss1']], 40); go(b, 'hh'); c = b.charge; b.press(false); assert.equal(b.charge, c, 'a skill on a miss fills nothing');
  b = S([['fever_beat', 'alt3']], 9); b.press(true, false, false); b.press(true, false, true); const rAlt = b.press(true, false, false); assert(rAlt.fired.includes('fever_beat') && b.speed() > 1);
  b = S([['armor_break', 'crit2']], 9); b.rng = () => 0; b.press(true, true, false); const rCr = b.press(true, true, false); assert(rCr.fired.includes('armor_break') && b.vuln > 0);
  // v13.22: 3-track combo (+50% normal + +50% left + +50% right = +150%), purple wildcard zone, and charge100 trigger.
  b = S([['torch', 'charge100']], 20);
  for (let i = 0; i < 5; i++) b.press(true, false, false, 'left');
  for (let i = 0; i < 5; i++) { const rz = b.press(true, false, true, 'purple'); assert.equal(b.comboL, 5, 'purple never breaks left combo'); if (i === 4) assert(Math.abs(rz.comboMult - 2.5) < 1e-6, '3x50% = +150% comboMult'); }
  assert(b.charge === 0 || b.charge >= 20, 'charge100 fires and resets'); }
// Tastes and reactions, the second lane, and the triggers of v13.35.
{ const S = (list, hits = 60) => { const b = A.battle(hits * 18, list.map(([id, on]) => ({ id, on }))); b.rng = () => .99; return b; }, go = (b, keys) => [...keys].map(k => b.press(k !== 'x', k === 's'));
  assert.equal(Object.keys(A.SKILLS).length, 28); assert.deepEqual(Object.keys(A.SKILLS).sort(), Object.keys(A.TREE).sort());
  for (const [id, n] of Object.entries(A.TREE)) { if (!n.from) continue; assert.equal(A.TREE[n.from].col, n.col, id); assert.equal(A.TREE[n.from].row, n.row - 1, id); }
  const els = Object.keys(A.ELEMENTS); for (const p of els) for (const q of els) if (p !== q) assert(A.REACTIONS[[p, q].sort().join('+')], p + q);
  // Same taste twice only refreshes; a different one uses both up.
  let b = S([]); b.cast('torch', 1); b.cast('boil_pot', 1); assert.equal(b.mark, 'heat'); let hp = b.hp; b.cast('oven', 1); assert.equal(b.mark, null); assert.equal(b.reacts.join(), 'heat+oil'); assert.equal(hp - b.hp, 17 + 22);
  b = S([]); b.cast('torch', 1); b.cast('cryo', 1); assert.equal(b.vuln, 8, 'a flash freeze doubles the reaction'); assert.equal(b.boost, 0);
  b = S([]); b.cast('torch', 1); b.cast('overcharge', 1); assert.equal(b.zap, 3); b.sureCrit = 0; assert(go(b, 'hhhh').map(r => r.crit).join() === 'true,true,true,false');
  // A reaction trigger fires in the same press, once, and what it sets off does not feed it again.
  b = S([['torch', 'combo3'], ['oven', 'combo3'], ['kiln', 'react1'], ['fry_drum', 'react1']]); assert.equal(go(b, 'hhh')[2].fired.join(), 'torch,oven,kiln,fry_drum');
  b = S([['torch', 'start1']]); assert.equal(go(b, 'xhhxh').map(r => r.fired.length).join(''), '01000', 'the opening skill fires once a fight');
  b = S([['torch', 'miss1']]); assert.equal(go(b, 'hxh').map(r => r.fired.length).join(''), '010'); b = S([['torch', 'miss1']]); assert.equal(go(b, 'xxx')[2].fired.length, 0, 'not on the miss that ends the fight');
  b = S([['torch', 'low3']]); assert.equal(go(b, 'hhhxxhhh').map(r => r.fired.length).join(''), '00000001');
  b = S([['torch', 'side4']]); assert.equal([0, 0, 1, 0, 0, 0, 0].map(right => b.press(true, false, !!right, 'left').fired.length).join(''), '0000001');
  b = S([['last_bite', 'start1']]); go(b, 'hxx'); hp = b.hp; assert(b.press(false).saved); assert.equal(b.lives, 2); assert(hp - b.hp >= 60); go(b, 'xx'); assert.equal(b.lives, 0, 'only once');
  b = S([]); b.lives = 1; b.cast('steamer', 1); go(b, 'hhh'); assert.deepEqual([b.lives, b.guard], [2, 1]); b.cast('steamer', 1); go(b, 'hxh'); assert.equal(b.steam, 0); assert.equal(b.lives, 2, 'a miss spoils the soup');
  b = S([]); b.cast('sousvide', 1); hp = b.hp; const stew = go(b, 'hhh'); assert.equal(stew[0].dealt, 10); assert.equal(stew[2].dealt, 12 + 13); assert.equal(b.pot, 0);
  b = S([['prep', 'combo3'], ['torch', 'combo5'], ['iron_plate', 'charge100']]); assert.equal(go(b, 'hhh')[2].fired.join(), 'prep'); assert(go(b, 'h')[0].fired.includes('torch'), 'prep moves the others on'); for (let i = 0; i < 40; i++) b.cast('prep', 3, 'prep'); assert(b.charge <= 99);
  b = S([['feast', 'combo3'], ['centrifuge', 'combo5'], ['torch', 'combo5'], ['jar', 'combo5']]); hp = b.hp; go(b, 'hhh'); assert.equal(b.guard, 1); assert(['torch', 'jar'].includes(b.prior.id), 'the feast never plays a copy');
  // A slowed pointer comes with a smaller target and no extra damage. Congeal widens the target as well, so its size stays.
  { const hits = slow => { const f = S([]); f.rng = () => .99; f.slow = slow; f.press(true, false); return f.dealt; }; b = S([]); const wide = b.arc(); b.slow = 2; assert.equal(b.speed(), A.SLOW.speed); assert(Math.abs(b.arc() - wide * A.SLOW.arc) < 1e-9, 'smaller while slow'); assert.equal(hits(2), hits(0), 'no extra damage');
    b.press(true, false); b.press(true, false); assert.equal(b.speed(), 1); assert.equal(b.arc(), wide, 'its own size again'); b.slow = b.wide = 1; assert(Math.abs(b.arc() / wide - 1) < .05, 'congeal keeps the size'); }
  for (const v of [0, .3, .6, .9]) { b = S([]); b.lives = 1; b.rng = () => v; hp = b.hp; b.cast('dark_dish', 1); assert(b.hp < hp || b.lives > 1 || b.slow, 'every dark dish does something'); assert(b.mark); }
  // Every pair of skills on the busiest triggers ends a fight without running away.
  const ids = Object.keys(A.SKILLS); for (const p of ids) for (const q of ids) if (p !== q) { b = S([[p, 'react1'], [q, 'combo3'], ['feast', 'crit2'], ['prep', 'side4']].filter(([k], i) => i < 2 || (k !== p && k !== q)), 40); for (let i = 0; i < 300 && b.hp; i++) b.press(true, i % 2 === 0, i % 2 === 1); assert.equal(b.hp, 0); assert(Number.isInteger(b.lives) && Number.isFinite(b.charge)); }
}
const J = o => JSON.parse(JSON.stringify(o));   // objects made inside the game's context have another prototype
// Skill slots: by combat level, one trigger and any number of skills each, a skill in one slot only.
{ assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 30].map(A.slotsAt), [1, 1, 2, 2, 3, 3, 4, 4, 4, 4, 4]);
  assert(Object.values(A.SKILLS).every(s => [...s.name].length <= 4), 'all skill names must be <= 4 chars');
  const lvXp = lv => { let n = 0; for (let i = 1; i < lv; i++) n += A.xpForCombatLevel(i); return n; };
  const y = boot(), a = y.adv, T = y.T, ids = () => T.loadout().map(k => k.on + ':' + k.ids.map(o => o.id)).join(' '); y.g.mode('map'); y.run(2); assert.equal(T.slots(), 1); assert.equal(ids(), 'combo3:torch,hands', 'a new player has both skills in the one slot');
  y.g.state.unlockedUtensils.push('quantum'); assert.equal(T.putSkill(0, 'quantum'), false, 'a tool alone is not enough: the skill must be learned on the tree'); a.tree.quantum = 1; a.tree.freezer = 1;
  assert.equal(T.putSkill(1, 'quantum'), false, 'slot 2 is still closed'); assert.equal(T.setTrigger(1, 'crit2'), false); a.bxp = lvXp(5); assert.equal(T.slots(), 3);
  assert(T.putSkill(1, 'quantum') && T.setTrigger(1, 'sharp3')); assert(T.putSkill(1, 'torch')); assert.equal(ids(), 'combo3:hands sharp3:quantum,torch', 'moving takes it out of the other slot'); assert(T.putSkill(1, 'torch')); assert.equal(ids(), 'combo3:hands sharp3:quantum'); assert.equal(T.setTrigger(0, 'nope'), false); assert.equal(T.putSkill(3, 'torch'), false); assert.equal(T.putSkill(0, 'freezer'), false, 'learned once, but the tool is gone');
  y.g.adventure.renderSkillTree(y.get('tabTrip'), 'slots'); const html = y.get('tabTrip').innerHTML; assert(html.includes('data-put="1:quantum"') && html.includes('战斗 Lv.7 开放') && !html.includes('战斗 Lv.9 开放') && !html.includes('战斗 Lv.5 开放') && html.includes('100%') && html.includes('5% 机会全部触发') && !html.includes('冰霜减速'));
  // Loading keeps everything; what is broken is dropped.
  assert.equal(JSON.stringify(A.normalize(J(a)).skills), JSON.stringify(a.skills));
  assert.deepEqual(J(A.normalize({ ...J(a), skills: [{ on: 'x', ids: ['torch', 'gone', 'torch'] }, null, { on: 'crit2', ids: ['torch', 'hands'] }, 5] }).skills), [{ on: 'combo3', ids: ['torch'] }, { on: 'combo3', ids: [] }, { on: 'crit2', ids: ['hands'] }, { on: 'combo3', ids: [] }]);
  // The five single slots of v13.33: open slots keep skill and trigger, the rest share them, none is lost.
  const five = [['torch', 'charge100'], ['hands', 'crit2'], ['mortar', 'sharp3'], ['smoker', 'alt3'], ['quantum', 'combo5']].map(([id, on]) => ({ id, on })), say = (skills, lv) => A.normalize({ ...J(A.fresh()), bxp: lvXp(lv), skills }).skills.filter(k => k.ids.length).map(k => k.on + ':' + k.ids).join(' ');
  assert.equal(say(five, 1), 'charge100:torch,hands,mortar,smoker,quantum'); assert.equal(say(five, 5), 'charge100:torch,smoker crit2:hands,quantum sharp3:mortar'); assert.equal(say(five, 9), 'charge100:torch,quantum crit2:hands sharp3:mortar alt3:smoker'); assert.equal(say([null, five[1], null, { id: 'gone', on: 'combo3' }, five[4]], 3), 'crit2:hands combo5:quantum');
  const old = A.normalize({ ...J(A.fresh()), skills: undefined }); assert.deepEqual(J(old.skills[0]), { on: 'combo3', ids: ['torch', 'hands'] }); }
// One of several goes off, each as likely; sometimes all, and then more than three share the power.
{ const many = ids => A.battle(18e6, [{ on: 'combo3', ids: ids.map(id => ({ id, rank: 1 })) }]); let seed = 3; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const tally = (b, n) => { const c = {}; let all = 0; b.rng = rnd; for (let i = 0; i < n * 3; i++) { const r = b.press(true, false); if (r.all) all++; else for (const id of r.fired) c[id] = (c[id] || 0) + 1; } return [c, all]; };
  let [c, all] = tally(many(['torch', 'quantum', 'iron_plate', 'fry_drum']), 20000); assert(Math.abs(all / 20000 - .05) < .01, 'five in a hundred'); for (const n of Object.values(c)) assert(Math.abs(n / 20000 - .2375) < .02); assert.equal(Object.keys(c).length, 4);
  [c, all] = tally(many(['torch']), 500); assert.deepEqual([c.torch, all], [500, 0], 'one skill goes off every time');
  const geared = many(['torch', 'quantum']); geared.stats.multi = .2; assert(Math.abs(tally(geared, 20000)[1] / 20000 - .25) < .015, 'gear adds to it'); assert.equal(A.allChance({ multi: 3 }), .5, 'half at most');
  const burst = ids => { const b = many(ids); b.rng = () => 0; b.press(true, false); b.press(true, false); const hp = b.hp, plain = many([]); plain.skills = []; plain.rng = () => 0; plain.press(true, false); plain.press(true, false); const q = plain.hp; const r = b.press(true, false); plain.press(true, false); assert.deepEqual(J(r.fired), ids); return (hp - b.hp) - (q - plain.hp); };
  assert.equal(burst(['quantum', 'torch']), 63); assert.equal(burst(['quantum', 'torch', 'solar', 'kiln', 'vamp_feast']), 26 + 12 + 18 + 14 + 19, 'five share the power of three');
  assert.equal(x.g.D.calcEquipStats({ pet: 'p' }, {}, [{ uid: 'p', slot: 'pet', multi: .07 }]).multi, .07); const rolled = Array.from({ length: 600 }, () => x.g.D.rollRandomEquip(5, 5)).filter(e => e.multi); assert(rolled.length > 60 && rolled.every(e => e.multi >= .05 && e.multi <= .27)); }
// The old 25-second boss build: its bonuses have limits now, and an echo never grows by echoing itself.
{ const b = A.battle(18e6, []); b.rng = () => .99; b.combo = 500; b.cast('overcharge', 1); let hp = b.hp; b.press(true, false); assert.equal(hp - b.hp, Math.round(28 * (1.5 * 1.6 / 3 + 1))); hp = b.hp; b.cast('microwave', 1); assert.equal(hp - b.hp, 50, 'twenty in a row at most'); b.cast('torch', 1); for (let i = 0; i < 9; i++) b.cast('centrifuge', 3); assert.equal(b.prior.p, 1);
  const rh = A.battle(5000, []); rh.rng = () => .99; assert.equal(rh.rushHit(false).dealt, 9, 'rush hit deals at least normal attack damage');
  rh.combo = 5; rh.bonus = 6; rh.fever = 2; rh.vuln = 1; const buffed = rh.rushHit(true); assert(buffed.crit && buffed.dealt === 38, 'rush hit scales with combo, bonus, buffs and crit'); }
// Gear presets: record, load, delete; pieces that are gone leave the place as it is; preset pieces are never swept away.
{ const y = boot(), a = y.adv, T = y.T; y.g.mode('map'); y.run(2); assert.equal(T.savePreset(), false, 'nothing worn');
  a.gearInv = { iron_shovel: 2, pot_vest: 1, scrap_helm: 1 }; a.equipBag = [{ uid: 'r1', baseId: 'arc_cutter', slot: 'handR', name: 'r1', ico: 'x', tier: 1, dmg: 1, rolled: true }];
  T.equipItem('iron_shovel'); T.equipItem('scrap_helm'); assert(T.savePreset()); assert.equal(T.savePreset(), false, 'the same set only once'); T.equipItem('r1'); T.equipItem('pot_vest'); T.unequipSlot('head'); assert(T.savePreset());
  assert.deepEqual(J(a.presets), [{ no: 1, equip: { handR: 'iron_shovel', head: 'scrap_helm' } }, { no: 2, equip: { handR: 'r1', body: 'pot_vest' } }]);
  assert.deepEqual(J(T.loadPreset(1)), { gone: 0 }); assert.deepEqual(J(a.equip), { handR: 'iron_shovel', head: 'scrap_helm' }); assert.deepEqual(J(a.gearInv), { pot_vest: 1, iron_shovel: 1 }); assert.deepEqual(J(T.uselessGear()), [['iron_shovel', 1]], 'the weaker r1 belongs to a preset');
  assert(T.salvageGear([['r1', 1]])); assert.deepEqual(J(T.loadPreset(2)), { gone: 1 }); assert.deepEqual(J(a.equip), { handR: 'iron_shovel', body: 'pot_vest' });
  y.g.adventure.renderEquip(y.get('tabTrip'), 'gear'); assert(y.get('tabTrip').innerHTML.includes('删除预设 2'), 'a set with a lost piece can still be deleted');
  assert.deepEqual(J(A.normalize(J(a)).presets), J(a.presets)); assert.deepEqual(J(A.normalize({ ...J(a), presets: [null, { no: 1 }, { no: 2, equip: { tail: 'x', head: 'scrap_helm' } }, { no: 2, equip: {} }] }).presets), [{ no: 2, equip: { head: 'scrap_helm' } }]);
  assert(T.dropPreset(1)); assert.equal(T.dropPreset(1), false); assert(T.savePreset('  <甲&乙>  ')); assert.equal(a.presets[1].no, 1, 'a free number is used again');
  y.g.adventure.renderEquip(y.get('tabTrip'), 'gear'); const html = y.get('tabTrip').innerHTML; assert(html.includes('data-preset="2"') && html.includes('btnSavePreset') && html.includes('删除预设 1') && html.includes('data-place="pet"'));
  assert(html.includes('&lt;甲&amp;乙&gt;'));
  later.push(async () => {
  y.prompt(null); await y.get('btnRenamePreset').onclick(); assert.equal(a.presets[1].name, '<甲&乙>');
  y.prompt('  采集  '); await y.get('btnRenamePreset').onclick(); assert.equal(A.normalize(J(a)).presets[1].name, '采集');
  y.prompt('  '); await y.get('btnRenamePreset').onclick(); assert(!('name' in a.presets[1])); }); }
// Skill presets: record, load, delete; skills that cannot be used now wait in the preset and in their slots.
{ const y = boot(), a = y.adv, T = y.T, lvXp = lv => { let n = 0; for (let i = 1; i < lv; i++) n += A.xpForCombatLevel(i); return n; }; y.g.mode('map'); y.run(2); a.bxp = lvXp(3); a.tree = { torch: 1, hands: 1, oven: 1 }; y.g.state.unlockedUtensils.push('oven');
  a.skills.forEach(k => { k.ids = []; }); assert.equal(T.saveSkillPreset(), false, 'nothing carried'); T.putSkill(0, 'torch'); T.putSkill(0, 'hands'); T.putSkill(1, 'oven'); T.setTrigger(1, 'crit2');
  assert(T.saveSkillPreset('爆发')); assert.equal(a.skillPresets[0].name, '爆发'); assert.equal(T.saveSkillPreset(), false, 'the same set only once'); T.setTrigger(3, 'miss1'); const one = J(a.skillPresets[0]); assert.deepEqual(one.skills.slice(0, 2), [{ on: 'combo3', ids: ['torch', 'hands'] }, { on: 'crit2', ids: ['oven'] }]);
  T.putSkill(1, 'torch'); assert.equal(T.skillPresetNow(), undefined); assert(T.saveSkillPreset()); assert.deepEqual(J(T.loadSkillPreset(1)), { idle: 0 }); assert.deepEqual(J(a.skills), one.skills); T.putSkill(0, 'hands'); assert.deepEqual(J(a.skillPresets[0]), one, 'changing a slot leaves the preset alone');
  assert(T.resetTree()); assert.deepEqual(J(T.loadSkillPreset(1)), { idle: 3 }); assert.equal(T.loadout().length, 0); assert.equal(T.skillPresetNow().no, 1); assert.equal(T.saveSkillPreset(), false, 'nothing learned, nothing to save');
  a.tree = { torch: 1 }; assert.deepEqual(J(T.loadout()), [{ on: 'combo3', ids: [{ id: 'torch', rank: 1 }] }], 'a skill learned again is back in its slot');
  a.tree = { torch: 1, hands: 1, oven: 1 }; a.bxp = 0; assert.deepEqual(J(T.loadSkillPreset(1)), { idle: 1 }, 'slot 2 is closed'); assert.equal(T.loadout().length, 1); a.bxp = lvXp(3); assert.equal(T.loadout().length, 2, 'and works once it is open');
  y.g.adventure.renderSkillTree(y.get('tabSkills'), 'slots'); const html = y.get('tabSkills').innerHTML; assert(html.includes('data-skillset="2"') && html.includes('btnSaveSkills') && html.includes('删除预设 1'));
  later.push(async () => {
  y.prompt('12345678901🔥x'); await y.get('btnRenameSkills').onclick(); assert.equal(A.normalize(J(a)).skillPresets[0].name, '12345678901🔥');
  assert.deepEqual(J(A.normalize(J(a)).skillPresets), J(a.skillPresets)); assert.deepEqual(J(A.normalize({ ...J(a), skillPresets: [null, { no: 1 }, { no: 2, skills: [{ on: 'zz', ids: ['torch', 'nope', 'torch'] }, null, { on: 'crit2', ids: ['torch'] }] }, { no: 2, skills: [] }, { no: 3, skills: [] }] }).skillPresets).map(p => [p.no, p.skills.length, p.skills[0], p.skills[2].ids]), [[2, 4, { on: 'combo3', ids: ['torch'] }, []]]);
  const old = J(a); delete old.skillPresets; assert.deepEqual(J(A.normalize(old).skillPresets), []); assert(T.dropSkillPreset(1)); assert.equal(T.dropSkillPreset(1), false); assert.equal(T.loadout().length, 2, 'deleting keeps the slots');
  a.sta = 100; T.w.thing = (p, q) => p === 2 && !q ? { kind: 'beast', foe: 1 } : null; T.tap(1, 0); y.run(10); T.tap(2, 0); y.get('advKey0').onclick(); assert(y.g.adventure.busy()); assert.equal(T.loadSkillPreset(2), null, 'not during a fight'); }); }
{ const y = boot(), a = y.adv; y.g.mode('map'); y.run(2);
  // On screen: a skill set off by precise presses, shown with the foe's health.
  y.rnd(.99); Object.assign(a, { x: 1, y: 0, sta: 100, skills: [{ on: 'sharp2', ids: ['torch'] }, ...[1, 2, 3].map(() => ({ on: 'combo3', ids: [] }))] }); y.T.w.thing = (i, j) => i === 2 && !j ? { kind: 'beast', foe: 7 } : null; y.T.tap(2, 0); assert(y.T.card.text.includes('生命')); y.get('advKey0').onclick(); assert(y.box.includes('capSkills')); y.g.press(true); y.run(15); y.g.press(true); const b = y.g.target.battle; assert.equal(b.max - b.hp, 56); assert(y.get('capSkills').innerHTML.includes('fired')); }
// Skill tree: the skill above first, then the tool, then points; ranks add power; old saves keep what they could use.
{ const y = boot(), a = y.adv, T = y.T; y.g.mode('map'); y.run(2);
  assert.equal(JSON.stringify(a.tree), '{"torch":1,"hands":1}'); assert.equal(A.pointsLeft(a), 0);
  assert(T.blocked('mortar').includes('烟雾扰敌'), 'a skill opens below the one above it');
  assert(T.blocked('boil_pot').includes('需要厨具'));
  y.g.state.unlockedUtensils.push('boil_pot'); assert(T.blocked('boil_pot').includes('技能点不够'));
  a.bxp = 39; assert.equal(A.pointsLeft(a), 0); a.bxp = 40; assert.equal(A.pointsLeft(a), 5, 'a combat level gives 5 points');
  a.bxp = 127; assert.equal(A.combatLevelInfo(a.bxp).lv, 3); assert(T.learn('boil_pot')); assert.equal(a.tree.boil_pot, 1); assert.equal(A.pointsLeft(a), 8, 'row 2 costs 2 points');
  a.bxp = 127 + A.xpForCombatLevel(3) + A.xpForCombatLevel(4); assert.equal(A.combatLevelInfo(a.bxp).lv, 5); assert(T.learn('torch')); assert(T.learn('torch')); assert.equal(a.tree.torch, 3); assert.equal(T.blocked('torch'), '已满级'); assert.equal(T.learn('torch'), false);
  assert.equal(T.loadout()[0].ids.find(k => k.id === 'torch').rank, 3);
  const hit3 = rank => { const b = A.battle(162, [{ id: 'torch', on: 'combo3', rank }]); b.rng = () => .99; [0, 1, 2].forEach(() => b.press(true, false)); return b.max - b.hp; };
  assert.equal(hit3(3) - hit3(1), 9, 'rank 3 torch: 105 % of the attack instead of 70 %');
  y.g.adventure.renderSkillTree(y.get('tabTrip'), 'tree'); const html = y.get('tabTrip').innerHTML; assert(html.includes('skill-tree') && html.includes('data-node="boil_pot"') && html.includes('data-node="solar"') && !html.includes('data-node="quantum"') && html.includes('data-branch="3"') && html.includes('技能树'), 'one branch at a time');
  { const ad = y.g.adventure, keys = {}, pane = { innerHTML: '', querySelectorAll: sel => (keys[sel] ??= sel === '[data-node]' ? [{ dataset: { node: 'torch' } }] : sel === '[data-branch]' ? [{ dataset: { branch: '1' } }] : []) };
    const shown = () => pane.innerHTML.includes('tree-detail'), pressed = () => /tree-node[^"]*pick/.test(pane.innerHTML);
    ad.forgetTree(); ad.renderSkillTree(pane, 'tree'); assert(!shown() && !pressed() && pane.innerHTML.includes('tree-reset') && pane.innerHTML.includes('data-branch="3"'), 'no skill tapped: no panel');
    keys['[data-node]'][0].onclick(); assert(shown() && pressed(), 'a tapped skill gets its panel'); ad.renderSkillTree(pane, 'tree'); assert(shown(), 'a redraw keeps it');
    keys['[data-branch]'][0].onclick(); assert(!shown() && !pressed() && pane.innerHTML.includes('branch-1'), 'a branch tab is not a skill');
    keys['[data-node]'][0].onclick(); ad.forgetTree(); ad.renderSkillTree(pane, 'tree'); assert(!shown(), 'opened again: no panel'); }
  const old = A.grow(A.normalize({ seed: 7, skills: [] }), ['torch', 'hands', 'mortar']);
  assert.equal(JSON.stringify(old.tree), '{"torch":1,"hands":1,"mortar":1,"smoker":1}'); assert.equal(A.pointsLeft(old), 0, 'what an old save could use is free');
  assert(!A.grow(A.normalize({ seed: 7, skills: [] }), ['solar']).tree.solar, 'the second lane is not given for free');
  const kept = A.grow(A.normalize(JSON.parse(JSON.stringify(old))), []); assert.equal(JSON.stringify(kept.tree), JSON.stringify(old.tree), 'loading twice changes nothing');
  // Reset: every point back, nothing learned, the slots keep their picks for later. Loading keeps the empty tree.
  const total = A.pointsLeft(a) + 6; assert(T.resetTree()); assert.equal(JSON.stringify(a.tree), '{}'); assert.equal(A.pointsLeft(a), total); assert.equal(T.loadout().length, 0); assert.equal(T.resetTree(), false, 'nothing left to reset');
  assert.equal(JSON.stringify(A.grow(A.normalize(JSON.parse(JSON.stringify(a))), ['mortar']).tree), '{}'); assert(T.learn('torch')); assert.equal(T.loadout()[0].ids[0].id, 'torch');
  a.tree = { torch: 2, oven: 1, kiln: 3 }; const all = A.pointsLeft(a) + 2 + 2 + 9; assert(T.resetTree()); assert.equal(A.pointsLeft(a), all, 'a reset covers the second lane');
  // Points bought at the old rate (5 experience each) must not leave a debt: 60 experience was 12 points, now it is one level (5).
  const load = v => A.grow(A.normalize(JSON.parse(JSON.stringify(v))), []);
  const debt = load({ ...A.fresh(), bxp: 60, tree: { torch: 3, hands: 1, boil_pot: 3, smoker: 3, mortar: 1 } });
  assert.equal(A.pointsLeft(debt), 0, 'no negative points'); assert.equal(debt.tree.boil_pot, 3, 'learned skills stay');
  assert.equal(load(debt).free, debt.free, 'the debt is cleared once'); debt.bxp = 127; assert.equal(A.pointsLeft(load(debt)), 5, 'the next level gives points at once');
  assert.equal(A.pointsLeft(load({ ...A.fresh(), bxp: 127 })), 10, 'a save without debt gains nothing');
  // Field gear counts in map battles: the weapon adds damage, the armour starts with saved misses.
  const g = A.battle(162, [], { weapon: 2, armor: 3 }); g.rng = () => .99; g.press(true, false); assert.equal(g.max - g.hp, 12, 'a third of 28 + 4.2, x 1.1'); assert.equal(g.guard, 2); g.press(false); assert.equal(g.lives, 3); }
// Combos, crits, the 10 equipment slots and the four quick-use items.
{ const D = x.g.D, S = (eq, gear) => { const b = A.battle(162, [], gear || {}, eq); b.rng = () => .99; return b; }, close = (p, q) => assert(Math.abs(p - q) < 1e-9, p + ' / ' + q);
  // Each hit in a row adds 10 % damage.
  let b = S(); assert.deepEqual([1, 2, 3, 4].map(() => { const h = b.hp; b.press(true, false); return h - b.hp; }), [10, 11, 12, 13]);
  b = S(); assert.equal(b.press(true, false).comboMult, 1.1); assert.equal(b.press(false).comboMult, 1); assert.equal(b.combo, 0);
  for (let i = 0; i < 20; i++) b.press(true, false); assert.equal(b.hp, 0); b = S(); for (let i = 0; i < 12; i++) b.press(true, false); assert.equal(b.press(true, false).comboMult, 1.5, 'normal combo bonus stops at +50 %');
  // Crit chance grows with the combo: 5 % + 4 % per hit. A roll of .2 misses at 17 % (3 hits) and lands at 21 % (4 hits).
  b = S(); b.rng = () => .2; const rs = [1, 2, 3, 4].map(() => { const h = b.hp, r = b.press(true, false); return [r.crit, h - b.hp]; });
  assert.deepEqual(rs, [[false, 10], [false, 11], [false, 12], [true, 21]]);
  // Meteor Star Pan: normal handR weapon (pure attack 5) with 2 reforge slots, active only when worn.
  {
    const old = { seed: 12, equip: { handR: 'star_pan' }, presets: [{ no: 1, equip: { handR: 'star_pan' } }] };
    const migrated = A.normalize(old), reload = A.normalize(J(migrated));
    assert.equal(reload.equip.handR, 'star_pan');
    assert.equal(reload.gearInv.star_pan, undefined);
    assert.equal(reload.equipBag.length, 0);
    assert.equal(reload.presets[0].equip.handR, 'star_pan');
    assert(reload.locked.includes('star_pan'));
    assert.equal(D.PAN_SLOTS, 2);
    assert.deepEqual(J(reload.panTraits), [null, null]);
    for (let weapon = 0; weapon <= 5; weapon++) {
      const stats = D.calcEquipStats(reload.equip, { weapon }, reload.equipBag, reload.panTraits);
      assert.deepEqual([stats.dmg, stats.crit, stats.comboDmg], [D.tenth(Math.max(5, weapon * 2.1)), 0, 0]);
    }
    const legacySingle = A.normalize({ seed: 5, gearInv: { star_pan: 1 }, panTrait: { key: 'dmg', value: 5.6 } });
    assert.deepEqual(J(legacySingle.panTraits), [{ key: 'dmg', value: 5.6 }, null]);
    // Old 3-slot saves keep the first 2 non-null unique traits in order.
    assert.deepEqual(J(A.normalize({ seed: 5, gearInv: { star_pan: 1 }, panTraits: [{ key: 'dmg', value: 5.6 }, { key: 'guard', value: 1 }, { key: 'crit', value: .22 }] }).panTraits), [{ key: 'dmg', value: 5.6 }, { key: 'guard', value: 1 }]);
    assert.deepEqual(J(A.normalize({ seed: 5, gearInv: { star_pan: 1 }, panTraits: [null, { key: 'guard', value: 1 }, { key: 'crit', value: .22 }] }).panTraits), [{ key: 'guard', value: 1 }, { key: 'crit', value: .22 }]);
    assert.deepEqual(J(A.normalize({ seed: 5, gearInv: { star_pan: 1 }, panTraits: [{ key: 'dmg', value: 5.6 }, null, { key: 'crit', value: .22 }] }).panTraits), [{ key: 'dmg', value: 5.6 }, { key: 'crit', value: .22 }]);
    assert.deepEqual(J(A.normalize({ seed: 5, gearInv: { star_pan: 1 }, panTraits: [null, null, { key: 'crit', value: .22 }] }).panTraits), [{ key: 'crit', value: .22 }, null]);
    assert.equal(A.normalize({ seed: 5, sweepAuto: 3 }).sweepAuto, 3);
    assert.equal(A.normalize({ seed: 5, sweepAuto: 99 }).sweepAuto, 0);
    // A save that chose auto-salvage for quick wins only keeps that meaning; a new choice covers fights too.
    assert.equal(A.normalize({ seed: 5, sweepAuto: 3 }).autoAll, false); assert.equal(A.normalize({ seed: 5 }).autoAll, true); assert.equal(A.normalize({ seed: 5, sweepAuto: 3, autoAll: true }).autoAll, true);
    const y = boot(), a = y.adv, t = y.T;
    a.gearInv = { arc_cutter: 1, scrap_helm: 1, star_cleaver: 1 };
    assert(!t.reforge('arc_cutter', 'dmg', 0));
    a.gearInv.star_pan = 1;
    assert(t.equipItem('star_pan'));
    assert.equal(a.equip.handR, 'star_pan');
    assert(!a.gearInv.star_pan);
    a.locked = ['arc_cutter'];
    assert(!t.reforge('arc_cutter', 'dmg', 0));
    a.locked = []; a.presets = [{ no: 1, equip: { handR: 'arc_cutter' } }];
    assert(!t.reforge('arc_cutter', 'dmg', 0));
    a.presets = [];
    assert(!t.reforge('arc_cutter', 'lives', 0));
    assert(!t.reforge('arc_cutter', 'dmg', 2), 'slot index 2 no longer exists');
    const before = y.g.adventure.attackInfo().total;
    assert(t.reforge('arc_cutter', 'dmg', 0)); assert(!a.gearInv.arc_cutter);
    close(y.g.adventure.attackInfo().total, before + 5.6);
    assert(!t.reforge('star_cleaver', 'dmg', 1), 'cannot put same stat in another slot');
    const roll = { uid: 'test_pan', slot: 'head', baseId: 'scrap_helm', crit: .22, v: 2, rolled: true };
    a.equipBag = [roll]; a.equip.head = roll.uid;
    assert(!t.reforge(roll.uid, 'crit', 1)); delete a.equip.head;
    assert(t.reforge(roll.uid, 'crit', 1)); assert.equal(a.equipBag.length, 0);
    assert.deepEqual(J(A.normalize(J(a)).panTraits), [{ key: 'dmg', value: 5.6 }, { key: 'crit', value: .22 }]);
    // Unequipping star_pan disables its reforge traits until re-equipped.
    assert(t.unequipSlot('handR'));
    assert.equal(y.g.adventure.fighter(100).stats.crit, 0);
    assert(t.equipItem('star_pan'));
    close(y.g.adventure.fighter(100).stats.crit, .22);
    // Gear page layout order, collapsible top sticky bonus strip, cap badges, and pan entry.
    t.gearPick = 'handR';
    y.g.adventure.renderEquip(y.get('tabTrip'), 'gear');
    const gearHtml = y.get('tabTrip').innerHTML;
    assert(gearHtml.includes('gear-bonus-sticky') && gearHtml.includes('bonus-strip-grid') && gearHtml.includes('bonus-body'));
    assert(gearHtml.indexOf('gear-bonus-sticky') < gearHtml.indexOf('gear-doll'));
    assert(gearHtml.indexOf('gear-bonus-sticky') < gearHtml.indexOf('id="gearPick"'));
    assert(gearHtml.includes('data-pan') && gearHtml.includes('data-open-pan'));
    // panPanel renders scrollable donor cards with filter pills and NO data-pan-item dropdown.
    a.gearInv = { star_cleaver: 1, scrap_helm: 1 };
    const donorListEl = { innerHTML: '', querySelectorAll: () => [] };
    const optionsEl = { replaceChildren: noop, appendChild: noop, scrollIntoView: noop };
    const panBox = { innerHTML: '', open: true, ontoggle: null, scrollIntoView: noop,
      querySelector: sel => sel === '.pan-donor-list' ? donorListEl : sel === '.pan-options' ? optionsEl : null,
      querySelectorAll: () => [] };
    t.panPanel({ querySelector: sel => sel === '[data-pan]' ? panBox : null }, f => f);
    assert(panBox.innerHTML.includes('pan-filter-bar') && panBox.innerHTML.includes('pan-donor-list') && !panBox.innerHTML.includes('data-pan-item'), 'uses card list, not dropdown');
    assert(panBox.innerHTML.includes('共 2 个回锅槽') && donorListEl.innerHTML.includes('pan-donor-item') && donorListEl.innerHTML.includes('stat-chips'), 'renders full stat chips on donor cards');
    a.gearInv = {};
    // Cap badges for crit >= 0.60 and multi >= 0.45.
    a.equipBag = [{ uid: 'cap_test', slot: 'acc1', baseId: 'battery_charm', crit: .62, multi: .48, v: 2, rolled: true }];
    a.equip.acc1 = 'cap_test';
    y.g.adventure.renderEquip(y.get('tabTrip'), 'gear');
    const capHtml = y.get('tabTrip').innerHTML;
    assert.equal(capHtml.split(' at-cap"').length - 1, 4);
    assert.equal(D.panTrait('bad', 1), null); assert.equal(D.panTrait('guard', .5), null);
  }
  // Equipment: all ten slots add up, the field-crafted weapon and armour count when they beat the worn piece.
  assert.equal(D.EQUIP_SLOTS.length, 10); assert.deepEqual(J(D.EQUIP_SLOTS.map(s => s.id)), ['head', 'body', 'legs', 'boots', 'gloves', 'handL', 'handR', 'acc1', 'acc2', 'pet']);
  assert(Object.keys(D.EQUIP_ITEMS).length >= 20);
  for (const s of D.EQUIP_SLOTS) assert(Object.values(D.EQUIP_ITEMS).filter(i => i.slot === s.id).length >= 2, s.id);
  for (const it of Object.values(D.EQUIP_ITEMS)) { assert(D.EQUIP_SLOTS.some(s => s.id === it.slot) && it.name && it.ico && it.desc, it.id); for (const m of Object.keys(it.craftCost.items)) assert(D.ITEMS[m], it.id + ' needs ' + m); }
  const all = { head: 'scrap_helm', body: 'plate_coat', legs: 'rivet_greaves', boots: 'spring_boots', gloves: 'wire_fists', handL: 'mirror_buckler', handR: 'arc_cutter', acc1: 'battery_charm', acc2: 'glass_eye', pet: 'scav_drone' };
  const st = D.calcEquipStats(all, { weapon: 5, armor: 5 }); assert.deepEqual([st.dmg, st.guard, st.lives, st.petDmg], [14, 6, 2, 4.2]); close(st.crit, .15); close(st.comboDmg, .04); close(st.arc, 0);
  assert.deepEqual(J(D.calcEquipStats({}, { weapon: 2, armor: 5 })), { dmg: 4.2, arc: 0, crit: 0, guard: 3, lives: 0, comboDmg: 0, petDmg: 0, multi: 0 });
  assert.equal(D.calcEquipStats({ handR: 'iron_shovel', body: 'pot_vest' }, { weapon: 5, armor: 5 }).dmg, 10.5, 'a weaker worn weapon never makes it worse'); assert.equal(D.calcEquipStats({ handR: 'arc_cutter' }, { weapon: 2 }).dmg, 5.6); assert.equal(D.calcEquipStats({ body: 'pot_vest' }, { armor: 5 }).guard, 3);
  assert.deepEqual(J(D.calcEquipStats(undefined, undefined)), J(D.calcEquipStats({}, {})));
  b = S(all); assert.deepEqual([b.lives, b.maxLives, b.guard], [5, 5, 5]); const h0 = b.hp; b.press(true, false); assert.equal(h0 - b.hp, Math.round((28 + 9.1 + 4.2) / 3 * (1 + (.1 + .04))));
  // Inventory, crafting and the screens.
  const y = boot(), a = y.adv, T = y.T, ad = y.g.adventure; y.g.mode('map'); y.run(2);
  assert.deepEqual(J(a.equip), {}); assert.equal(a.combatInv, undefined);
  const n = A.normalize({ seed: 3, equip: { handR: 'iron_shovel', head: 'iron_shovel', body: 'nope' }, combatInv: { medkit: 0, stim: 'x' } }); assert.deepEqual(J(n.equip), { handR: 'iron_shovel' }); assert.equal(n.combatInv, undefined);
  const sy = y.g.state; sy.gold = 500; sy.vault = { rust_plate: 3, char_wood: 2 };
  assert(T.craftEquip('iron_shovel')); assert.deepEqual([sy.gold, sy.vault.rust_plate, sy.vault.char_wood], [410, 2, undefined]); assert.equal(T.craftEquip('iron_shovel'), false, 'out of wood');
  assert(T.equipItem('iron_shovel')); assert.equal(a.equip.handR, 'iron_shovel'); assert.deepEqual(J(a.gearInv), {}); assert.equal(T.equipItem('iron_shovel'), false);
  // Worn gear and the combat level count in a real fight. Once an empty field of the save hid all worn gear.
  assert.deepEqual(J(sy.equip), {}); { const f = () => ad.fighter(1e6), hurt = b => { b.hurt(100); return b.dealt; }, was = a.bxp; sy.gear.weapon = 0; assert.equal(f().stats.dmg, 2.1, 'the worn weapon counts'); assert.equal(hurt(f()), 30, 'a hundred percent is the attack itself');
    a.bxp = 1e4; const lv = A.combatLevelInfo(1e4).lv; near1(f().bonus, 2.1 + .7 * (lv - 1)); assert.equal(hurt(f()), Math.round(30.1 + .7 * (lv - 1)), 'a level adds to all damage'); a.bxp = was;
    // Presses, skills, reactions and rapid taps all grow by the same share.
    const at = (lv, go) => { const b = A.battle(1e7, [], {}, {}, [], lv); b.rng = () => .99; b.dealt = 0; go(b); return b.max - b.hp; };
    for (const go of [b => b.press(true, false), b => b.cast('dark_dish', 1.5), b => b.cast('microwave', 3), b => { b.cast('torch', 1); b.cast('oven', 1); }, b => b.rushHit()]) assert(Math.abs(at(41, go) - 2 * at(1, go)) <= 2, 'forty levels double it');
    // No skill holds a fixed number: with twice the attack each one, and what it leaves behind for the next presses, does twice the damage.
    for (const id of Object.keys(A.SKILLS)) for (const v of [.1, .9]) { const go = b => { b.rng = () => v; b.lives = 2; b.mark = 'oil'; b.combo = 5; b.cast(id, 1.5); for (let i = 0; i < 4; i++) b.press(true, false); b.press(false); }; assert(Math.abs(at(41, go) - 2 * at(1, go)) <= 14, id); assert(!/\d 伤害/.test(A.SKILLS[id].text(1)), id + ' names a fixed number'); }
    const soft = b => { b.vuln = 1; b.skills = [{ on: 'start1', ids: [{ id: 'quantum', rank: 1 }], count: 0 }]; b.press(true, false); }; assert.equal(at(1, soft), Math.round(28 / 3 * 1.1 * 1.2) + Math.round(1.55 * 28 * 5 * 1.2), 'a weakened foe takes more from skills too'); }
  // The numbers the pages show are the numbers of a fight.
  { sy.gear.weapon = 2; const i = ad.attackInfo(); near1(i.total, 28 + ad.fighter(9).bonus); near1(i.base + i.level + i.weapon + i.gear + i.pet, i.total); assert(i.crafted && i.weapon === 4.2);
    a.gearInv.wire_fists = 1; assert.deepEqual(J(ad.gearDiff('wire_fists')), { dmg: 2.1, crit: .02 }); delete a.gearInv.wire_fists; assert.deepEqual(J(ad.gearDiff('iron_shovel')), {});
    for (const id of Object.keys(A.SKILLS)) { const b = ad.fighter(1e6), s = ad.skillInfo(id, 'sharp3', 3); b.hp = b.hp / 2; b.lives--; b.rng = () => .3; const hp = b.hp; if (A.SKILL_HIT[id]) { b.mark = null; b.cast(id, s.power); assert(Math.abs(hp - b.hp - s.hit) <= 1, id); } }
    assert.equal(ad.skillInfo('torch', 'sharp3', 3).power, 1.5 * A.TRIGGERS.sharp3.power); sy.gear.weapon = 0; }
  assert(T.unequipSlot('handR')); assert.equal(a.gearInv.iron_shovel, 1); T.equipItem('iron_shovel');
  // Salvage: spare pieces only, half the recipe back, one more part per tier on random pieces.
  assert.equal(T.salvageGear([['iron_shovel', 1]]), null, 'a worn piece stays'); assert.equal(a.equip.handR, 'iron_shovel');
  for (const it of Object.values(D.EQUIP_ITEMS)) { const p = T.salvageParts(it.id), c = it.craftCost.items, sum = o => Object.values(o).reduce((s, v) => s + v, 0); assert.equal(sum(p), Math.ceil(sum(c) / 2), it.id); for (const m in p) assert(D.ITEMS[m], it.id + ' gives an existing material'); for (const m in p) assert(p[m] <= c[m], it.id); assert(sum(p) < sum(c), it.id + ' is no free loop'); }
  const roll = (uid, tier, st) => ({ uid, baseId: 'iron_shovel', slot: 'handR', name: uid, ico: '🔨', tier, dmg: 0, arc: 0, crit: 0, guard: 0, lives: 0, comboDmg: 0, petDmg: 0, ...st, rolled: true });
  a.equipBag = [roll('eq_weak', 1, { dmg: 2 }), roll('eq_side', 5, { dmg: 1, arc: .05 })]; a.gearInv.iron_shovel = 2;
  assert.deepEqual(J(T.salvageParts('eq_side')), { rust_plate: 3, char_wood: 3 });
  assert.deepEqual(J(T.uselessGear()), [['eq_weak', 1], ['iron_shovel', 2]], 'a piece with one better stat is kept');
  const plates = sy.vault.rust_plate || 0; assert.deepEqual(J(T.salvageGear(T.uselessGear())), { rust_plate: 3, char_wood: 3 });
  assert.equal(sy.vault.rust_plate, plates + 3); assert.deepEqual(J(a.equipBag.map(x => x.uid)), ['eq_side']); assert.deepEqual(J(a.gearInv), {}); assert.equal(a.equip.handR, 'iron_shovel');
  assert.equal(T.salvageGear([['eq_weak', 1]]), null, 'gone is gone');
  T.equipItem('eq_side'); assert.equal(T.salvageGear([['eq_side', 1]]), null, 'a worn random piece stays'); T.equipItem('iron_shovel'); assert(T.salvageGear([['eq_side', 1]])); assert.equal(a.equipBag.length, 0);
  // Locks: a locked piece is never taken apart, by hand, in bulk or by「一键拆解」, and a save keeps the locks of pieces still held.
  a.equipBag = [roll('eq_a', 1, { dmg: 2 }), roll('eq_b', 2, { dmg: 1 }), roll('eq_c', 1, { dmg: 1 })]; a.gearInv = { iron_shovel: 1, pot_vest: 2 };
  assert.equal(T.toggleLock('eq_a'), true); assert(T.isLocked('eq_a')); T.toggleLock('pot_vest');
  assert.deepEqual(J(T.spareGear()), [['eq_b', 1], ['eq_c', 1], ['iron_shovel', 1]], 'locked and worn stay out');
  T.toggleLock('pot_vest'); a.presets.push({ no: 7, equip: { handR: 'eq_c', body: 'pot_vest' } });
  assert.deepEqual(J(T.spareGear()), [['eq_b', 1], ['iron_shovel', 1], ['pot_vest', 1]], 'preset pieces stay; of a made one in a preset one copy stays');
  a.presets.pop(); T.toggleLock('pot_vest');
  assert.equal(T.salvageGear([['eq_a', 1]]), null, 'a locked piece stays'); assert.equal(T.salvageGear([['pot_vest', 2]]), null);
  assert.deepEqual(J(A.normalize({ ...J(a), locked: ['eq_a', 'eq_a', 'gone', 7, 'pot_vest'] }).locked), ['eq_a', 'pot_vest']);
  const openStore = (pick = '', view = {}) => { y.g.adventure.renderEquip(y.get('tabTrip'), 'store'); T.storePick = pick; Object.assign(T.storeView, view); y.g.adventure.renderEquip(y.get('tabTrip'), 'store', true); return y.get('tabTrip').innerHTML; };
  const openMake = (pick = '', view = {}) => { y.g.adventure.renderEquip(y.get('tabTrip'), 'make'); T.storePick = pick; Object.assign(T.makeView, view); y.g.adventure.renderEquip(y.get('tabTrip'), 'make', true); return y.get('tabTrip').innerHTML; };
  { const plain = openStore(), order = h => [...h.matchAll(/data-own="(\w+)"/g)].map(m => m[1]);      // nothing is described until it is tapped; the lists can be narrowed and ordered
    assert(!plain.includes('store-detail') && plain.includes('store-hint') && order(plain).length > 2);
    assert(order(openStore('', { slot: 'body' })).every(id => (T.spareGear(), id === 'pot_vest'))); assert(!/data-new=|data-craft=/.test(plain) && !/data-own=/.test(openMake()), 'holding and crafting are two pages'); assert(openMake().includes('data-new="plate_coat"') && !openMake('', { tier: '1' }).includes('data-new="plate_coat"'));
    assert.deepEqual(order(openStore('', { show: 'locked' })).sort(), order(plain).filter(id => T.isLocked(id)).sort()); assert(openStore('', { slot: 'pet' }).includes('没有符合筛选'));
    const dmg = order(openStore('', { sort: 'dmg' })).map(id => (a.equipBag.find(x => x.uid === id) || D.EQUIP_ITEMS[id]).dmg || 0); assert.deepEqual(dmg, [...dmg].sort((p, q) => q - p)); }
  let lk = openStore('own:eq_a');
  assert(lk.includes('一键拆解 3 件') && lk.includes('tile-lock') && lk.includes('data-lock='), 'one key for all spare pieces, locks on tiles and after the name');
  T.gearPick = 'handR'; y.g.adventure.renderEquip(y.get('tabTrip'), 'gear'); lk = y.get('tabTrip').innerHTML; T.gearPick = 'head';
  assert(lk.includes('data-salvage="eq_b"') && /data-salvage="eq_a" disabled/.test(lk) && lk.includes('gear-lock on'), 'salvage in the list, but not for a locked piece');
  assert(T.salvageGear(T.spareGear())); assert.deepEqual(J(a.equipBag.map(x => x.uid)), ['eq_a']); assert.deepEqual(J(a.gearInv), { pot_vest: 2 }); assert.equal(a.equip.handR, 'iron_shovel');
  T.toggleLock('eq_a'); assert(!T.isLocked('eq_a')); a.equipBag = []; a.gearInv = {}; a.locked = [];
  // The ultra-rare pan: never taken apart, never unlocked, and it takes none of the 99 places.
  { a.gearInv = { star_pan: 1, iron_shovel: 1 }; assert.equal(T.gearCount(), 1, 'the pan takes no place');
    assert.equal(T.toggleLock('star_pan'), true); assert(T.isLocked('star_pan'), 'it cannot be unlocked'); assert.equal(T.salvageGear([['star_pan', 1]]), null);
    assert(!T.spareGear().some(([id]) => id === 'star_pan') && !T.uselessGear().some(([id]) => id === 'star_pan')); assert.equal(a.gearInv.star_pan, 1); a.gearInv = {}; }
  // The 新 tag: on what was just made, on both pages, until the piece is tapped, worn or gone; never on what an old save holds.
  { const N = y.g.window?.RIFT_ADVENTURE || A, gearPage = () => { T.gearPick = 'handR'; y.g.adventure.renderEquip(y.get('tabTrip'), 'gear'); T.gearPick = 'head'; return y.get('tabTrip').innerHTML; }, tags = h => h.split('new-tag').length - 1;
    a.gearInv = { iron_shovel: 1 }; assert.equal(tags(openStore('')), 0); assert.equal(tags(gearPage()), 0);
    N.gainGear(a, 'iron_shovel'); assert.deepEqual(J(a.newGear), ['iron_shovel']); assert.equal(tags(openStore('')), 1); assert.equal(tags(gearPage()), 2, 'the place and the row, though the same kind is worn');
    assert.deepEqual(J(N.normalize(J(a)).newGear), ['iron_shovel'], 'kept in the save'); assert.deepEqual(J(N.normalize({ ...J(a), newGear: ['gone', 5, 'iron_shovel', 'iron_shovel'] }).newGear), ['iron_shovel']);
    const before = J(a); delete before.newGear; assert.deepEqual(J(N.normalize(before).newGear), [], 'an old save has nothing new');
    assert(T.seeGear('iron_shovel') && !T.seeGear('iron_shovel')); assert.equal(tags(openStore('')) + tags(gearPage()), 0);
    N.gainGear(a, 'pot_vest'); T.equipItem('pot_vest'); assert(!T.isNew('pot_vest')); T.unequipSlot('body'); assert(!T.isNew('pot_vest'), 'taken off is not new');
    N.gainGear(a, 'scrap_helm'); T.salvageGear([['scrap_helm', 1]]); assert.deepEqual(J(a.newGear), []); a.gearInv = {}; }
  sy.vault = { rust_plate: 2 };
  y.g.adventure.renderEquip(y.get('tabTrip'), 'gear'); let html = y.get('tabTrip').innerHTML; assert(html.includes('装备栏') && !html.includes('data-buy') && html.includes('data-place="pet"') && !html.includes('data-craft'));
  html = openMake('new:iron_shovel'); assert(html.includes('拼装铁铲') && html.includes('data-craft') && !html.includes('data-unequip'));
  y.g.adventure.renderEquip(y.get('tabTrip'), 'stats'); html = y.get('tabTrip').innerHTML; assert(!html.includes('体力') && html.includes('首领记录') && html.includes('熔炉巨像'));
  assert.equal(y.get('tabTrip').innerHTML.includes('data-node'), false); ad.renderSkillTree(y.get('tabTrip'), 'tree'); html = y.get('tabTrip').innerHTML; assert(html.includes('data-node="torch"') && !html.includes('data-trigger')); ad.renderSkillTree(y.get('tabTrip'), 'slots'); assert(y.get('tabTrip').innerHTML.includes('data-trigger="0"')); }
// A tap on the upper part of a tall thing means that thing; open ground stays open ground.
{ const y = boot(); y.g.mode('map'); y.run(2); y.T.w.thing = (i, j) => !i && !j ? { kind: 'home' } : null; Object.assign(y.adv, { x: 0, y: 1 }); const at = (i, j) => y.T.pickCell(i, j).join(); assert.equal(at(.5, -.2), '0,0'); assert.equal(at(.5, -.7), '0,-1'); assert.equal(at(2.5, .5), '2,0');
  y.adv.y = 2; y.T.pitch(); y.get('advKey0').onclick(); y.T.tap(0, 2); assert(y.T.card.title.startsWith('营地')); }
// Old and broken saves.
for (const bad of [undefined, null, {}, { seed: 'x' }, { seed: 5, x: 'a', done: 3, trip: { steps: null } }]) { const n = A.normalize(bad); assert(Number.isInteger(n.seed) && n.x === 0 && n.trip === undefined && n.camp.lv === 1 && typeof n.done === 'object'); }
const old = JSON.parse(x.db.rift_bistro_v7); delete old.adv; const up = boot({ rift_bistro_v7: JSON.stringify(old) }); assert(Number.isInteger(up.adv.seed)); up.g.mode('map'); up.run(3);
// How long the pointer stays on the arc, without combo or gear. Every ordinary fight is easier than the first boss at any moment, and bosses rank in order.
const D0 = x.g.D, windowOf = (r, k) => r.arcDeg / (r.speed * (1 + k * r.accel) * 115), bossRing = (b, phase, tide = b.tide) => [(b.arc - phase * b.step) / (b.speed * (1 + phase * b.accel) * (1 + tide) * 115), b.speed * (1 + phase * b.accel)];
// Counted between the middle and the top speed of a drifting pointer.
const EASY = A.BOSSES.map(b => b.grades[0]), firstBoss = Math.max(...EASY.map(b => bossRing(b, 0, b.tide / 2)[0])), firstSpeed = Math.min(...EASY.map(b => bossRing(b, 0)[1] * (1 + b.tide / 2))), rings = [...D0.ENCOUNTERS, ...[...A.FOES, A.MIMIC].flatMap(foe => [1, 2, 3, 4, 5].map(l => A.ringFor(foe, l)))];
for (const r of rings) { const top = windowOf(r, r.hits - 1); assert(top > firstBoss, r.name + ' window ' + top); assert(r.speed * (1 + (r.hits - 1) * r.accel) < firstSpeed, r.name + ' is faster than the boss'); }
const least = Math.min(...rings.map(r => windowOf(r, r.hits - 1)));
for (let l = 1; l < 5; l++) assert(windowOf(D0.ENCOUNTERS[l], 0) < windowOf(D0.ENCOUNTERS[l - 1], 0));
for (const b of A.BOSSES) for (let phase = 0; phase < 3; phase++) for (let g = 1; g < 4; g++) assert(bossRing(b.grades[g], phase)[0] < bossRing(b.grades[g - 1], phase)[0], b.name + ' grade ' + g + ' phase ' + phase);
for (const b of A.BOSSES) { const [e, n, h, x] = b.grades; assert(x.mixed && x.hp >= 30000 && x.hp > 1.7 * h.hp && x.par >= h.par && x.par < A.BOSS_LIMIT && bossRing(x, 2)[0] > .1, b.name + ' in hell'); assert(bossRing(h, 2)[0] > .1, b.name); assert(e.hp < n.hp && n.hp < h.hp && h.hp >= 20000 && e.par < n.par && n.par < h.par && h.par < A.BOSS_LIMIT); }
// The pointer is faster with every grade, at the start and at its fastest, and hell is well above easy.
for (const b of A.BOSSES) { for (let g = 1; g < 4; g++) { assert(b.grades[g].speed / b.grades[g - 1].speed > 1.04, b.name + ' speeds up'); assert(bossRing(b.grades[g], 2)[1] > bossRing(b.grades[g - 1], 2)[1], b.name); } assert(b.grades[3].speed / b.grades[0].speed > 1.2, b.name); }
assert.deepEqual(Array.from(A.BOSSES, b => b.cat).sort(), Object.values(D0.ITEMS).map(i => i.cat).filter((x, i, l) => l.indexOf(x) === i && D0.ITEMS.rotten_beef).sort(), 'one boss for each kind of material');
assert.equal(new Set(A.BOSSES.map(b => b.play)).size, 5, 'each boss plays its own game'); assert.equal(Math.max(...A.BOSSES.map(b => b.grades[2].hp)), A.BOSSES[0].grades[2].hp); assert.equal(Math.min(...A.BOSSES.map(b => b.grades[2].hp)), A.BOSSES[3].grades[2].hp);
// The five games, press by press.
{
  const of = (i, g = 0, hp = 9000) => { const foe = A.BOSSES[i].grades[g], b = A.battle(hp, [], {}, {}); b.rng = () => .99; b.guard = foe.guard; return [foe, b]; }, right = { hit: true, zone: 'right', right: true };
  { const [foe, b] = of(0), dull = A.foePress(b, foe, right).dealt; assert.equal(b.plates, 2); assert.equal(A.foePress(b, foe, { ...right, sharp: true }).note, 'crack'); assert.equal(A.foePress(b, foe, { ...right, sharp: true }).note, 'bare');
    const bare = A.foePress(b, foe, right).dealt; assert(bare > 2 * dull); let n = 1; while (A.foePress(b, foe, right).note !== 'mend') n++; assert.equal(n + 1, foe.bare); assert.equal(b.plates, 2); A.foeBreak(b, foe); assert(!b.plates && b.taken === foe.soft); }
  { const [foe, b] = of(2), r = A.foePress(b, foe, { hit: false, decoy: true, zone: 'left' }); assert(!r.hit && r.note === 'fake' && b.guard === foe.guard - 1); assert.equal(A.foePress(b, foe, { hit: false, zone: 'left' }).note, '', 'a plain miss is no fake'); }
  { const [foe, b] = of(2, 1); A.foePress(b, foe, { hit: false, decoy: true }); assert.deepEqual([b.guard, b.lives], [foe.guard, 2], 'from normal on the fake strikes past the shield'); }
  { const [foe, b] = of(3); b.hp = 6100; A.foePress(b, foe, { hit: false }); assert.equal(b.hp, 6280); b.hp = 5950; A.foePress(b, foe, { hit: false }); assert.equal(b.hp, 6000, 'never back into the phase before');
    const hp = b.hp = 5000; assert.equal(A.foePress(b, foe, { hit: false, late: true }).note, ''); assert.equal(b.hp, hp, 'waiting is not answered');
    b.parry = 1; assert(A.foePress(b, foe, { hit: false }).parried); assert.equal(b.hp, hp, 'a parry stops the answer'); }
  { const [foe, b] = of(3, 2); b.guard = 2; A.foePress(b, foe, { hit: false }); assert.equal(b.guard, 2); assert.equal(b.lives, 2, 'at hard a shield does not stop the answer'); }
  { const [foe, b] = of(4); assert(A.foePress(b, foe, { hit: true, zone: 'purple', right: false }).hit); const r = A.foePress(b, foe, { hit: true, zone: 'right', right: false }); assert(!r.hit && r.note === 'clash' && !r.dealt); assert.deepEqual([b.guard, b.lives, b.venom], [foe.guard, 3, foe.venom], 'the wrong key takes nothing at once');
    A.venomTick(b, foe.venom); assert.equal(b.venom, 0); assert.equal(b.drip, foe.venom / A.VENOM.heart); assert.equal(b.lives, 3); b.heal(1); assert.equal(b.drip, 0, 'healing mends the heart');
    b.venom = 99; let s = 0; while (b.lives > 0) { A.venomTick(b, .1); s += .1; } assert(Math.abs(s - 3 * A.VENOM.heart) < .5, 'one heart after another'); b.lives = 3; b.venom = 0; b.parry = 1; A.foePress(b, foe, { hit: true, zone: 'left', right: true }); assert.equal(b.venom, 0, 'a parry stops the poison');
    for (let i = 0; i < 9; i++) A.foePress(b, foe, { hit: true, zone: 'left', right: true }); assert.equal(b.venom, A.VENOM.most); }
}
// Drops climb with the grade: each has a best tier no easier one reaches, for materials and gear alike, whatever the licence, and the shares add up.
A.GRADES.forEach((g, i) => { assert.equal(g.loot.reduce((n, p) => n + p, 0), 100); assert.equal(g.loot.length - 1, i + 2 + (g.id === 'normal' ? 1 : 0), 'normal also drops a little of tier V, so that no food is found only at hard or hell'); assert.deepEqual(Array.from(g.gear), [i + 1, i + 2]); });
for (const g of A.GRADES) for (const t of g.gear) for (let i = 0; i < 200; i++) assert.equal(x.g.D.rollRandomEquip(5, t, t).tier, t);
// At hard and hell the game of each boss comes up 30 % more often, easy and normal stay as they were.
{ const of = i => A.BOSSES[i].grades, was = [[8, 'bare'], [1, 'flow'], [.9, 'twin'], [.3, 'hop'], [1, 'bite']];
  of(0).forEach((f, g) => assert.equal(f.bare, g < 2 ? 8 : Math.round(8 / 1.3))); of(2).forEach((f, g) => assert.equal(f.twin, [.4, .75, 1, 1][g], 'at most every time'));
  for (const i of [1, 3, 4]) of(i).forEach((f, g) => g < 2 ? assert(i === 3 ? f.hop < .3 : f[was[i][1]] === undefined) : assert(Math.abs(f[was[i][1]] / was[i][0] - 1.3) < 1e-9, f.key));
  const jar = of(4), drain = foe => { const b = A.battle(9000, [], {}, {}); A.foePress(b, foe, { hit: true, zone: 'left', right: true }); A.venomTick(b, 2); return b.drip; }; assert(Math.abs(drain(jar[2]) / drain(jar[1]) - 1.3) < 1e-9, 'poison bites faster'); }
// Rolled pieces from before the cut lose three tenths of their attack on loading, once; tenths are shown as they are, not as a percentage.
{ const D = x.g.D, old = { uid: 'eq_o', baseId: 'arc_cutter', slot: 'handR', name: 'o', ico: 'x', tier: 5, dmg: 17, petDmg: 5, crit: .08, rolled: true }, load = bag => A.normalize({ seed: 3, equipBag: JSON.parse(JSON.stringify(bag)) }).equipBag, once = load([old]);
  assert.deepEqual([once[0].dmg, once[0].petDmg, once[0].crit], [11.9, 3.5, .08]); assert.deepEqual(J(load(once)), J(once), 'only once');
  const fresh = Array.from({ length: 300 }, () => D.rollRandomEquip(5, 5)); assert.deepEqual(J(load(fresh)), J(fresh)); for (const it of fresh) for (const k of ['dmg', 'petDmg']) assert(it[k] === D.tenth(it[k]) && it[k] < 40, it.name);
  assert.equal(x.g.adventure.statLine(D.EQUIP_ITEMS.pipe_wrench), '攻击力 +3.5 · 暴击 +3%'); }
// Hell: two games on one ring, every pair of them.
for (const base of A.BOSSES) for (const guest of A.BOSSES) if (guest !== base) {
  const foe = A.mixBoss(base.grades[3], guest), name = base.play + ' + ' + guest.play, has = g => A.plays(foe, g), start = () => { const b = A.battle(9000, [], {}, {}); b.rng = () => .99; b.guard = 5; b.plates = foe.plates; return b; };
  assert(has(base.play) && has(guest.play) && ['armor', 'wild', 'decoy', 'counter', 'colour'].filter(has).length === 2, name); assert.deepEqual([foe.key, foe.hp, foe.grade], [base.key, base.grades[3].hp, 3], name); assert(!has('armor') || foe.plates > 0); assert(!has('wild') || foe.tide > .3); assert(!has('decoy') || foe.twin > 0); assert(!has('counter') || foe.hop > 0 && foe.feed > 0); assert(!has('colour') || foe.venom > 0);
  let b = start(), r = A.foePress(b, foe, { hit: true, sharp: true, zone: 'right', right: false });     // the wrong key on a precise hit
  if (has('colour')) { assert.equal(r.note, 'clash', name); assert(!r.hit && b.venom > 0 && b.hp === 9000, name); assert.equal(b.plates, foe.plates, name + ': the wrong key cracks nothing'); assert.deepEqual([b.guard, b.lives], [5, 3], name + ': poison only, no bite on top'); } else assert(r.hit, name);
  b = start(); r = A.foePress(b, foe, { hit: false, decoy: true, zone: 'left' }); assert.equal(r.note, has('decoy') ? 'fake' : has('counter') ? 'counter' : '', name);
  b = start(); r = A.foePress(b, foe, { hit: true, sharp: true, zone: 'right', right: true }); assert(r.hit && r.dealt > 0, name); if (has('armor')) assert.equal(b.plates, foe.plates - 1, name);
}
for (const b of A.BOSSES) for (const g of b.grades) assert(!g.also, 'a second game is only laid on for one fight');
// One scale for the whole exploration. At every level: gather < search < fish and fights < locks < chests; each level is harder; rare materials climb the same scale.
{ const lv = [1, 2, 3, 4, 5], ms = (r, k = 0) => D0.windowMs(r, k), jobs = ['gather', 'search', 'fish', 'pickLock'];
  for (const l of lv) { const row = [...jobs.map(id => ms(D0.jobRing(id, l))), ms(D0.chestRing(l))]; for (let i = 1; i < row.length; i++) assert(row[i] < row[i - 1], 'level ' + l + ': ' + row.map(Math.round)); assert(ms(D0.ENCOUNTERS[l - 1]) < row[1] && ms(D0.ENCOUNTERS[l - 1]) > row[3], 'fights sit between searching and locks'); }
  for (let l = 2; l <= 5; l++) { for (const id of jobs) assert(ms(D0.jobRing(id, l)) < ms(D0.jobRing(id, l - 1))); assert(ms(D0.chestRing(l)) < ms(D0.chestRing(l - 1))); assert(D0.ENCOUNTERS[l - 1].hp > D0.ENCOUNTERS[l - 2].hp && D0.ENCOUNTERS[l - 1].par > D0.ENCOUNTERS[l - 2].par); }
  for (let i = 1; i < 6; i++) assert(ms(D0.TIERS[i]) < ms(D0.TIERS[i - 1]));
  // A chest is slow and small: slower than the lock of the same level on a smaller target, and between the two chests there were before (v13.38 and v13.96).
  for (const l of lv) { const c = D0.chestRing(l), lock = D0.jobRing('pickLock', l); assert(c.speed < lock.speed && c.arcDeg < lock.arcDeg / 2, 'slow and small'); assert(ms(c) > [261, 217, 181, 151, 124][l - 1] && ms(c) < [394, 360, 329, 301, 275][l - 1], 'chest Lv.' + l + ' ' + ms(c)); }
  assert.deepEqual(lv.map(l => D0.chestRing(l).coreDeg), [14, 13, 12, 11, 10]); assert(lv.every(l => D0.chestRing(l).hits === 3 && D0.chestRing(l).coreDeg < D0.chestRing(l).arcDeg / 2));
  // The hardest press of a find never passes the last phase of a boss at normal.
  const top = Math.max(...A.BOSSES.map(b => bossRing(b.grades[1], 2, b.grades[1].tide / 2)[0])) * 1000; for (const r of [...D0.TIERS, ...lv.map(l => D0.chestRing(l))]) assert(ms(r, r.hits - 1) > top, r.name + ' ' + ms(r, r.hits - 1) + ' / ' + top);
  assert.deepEqual([D0.grade(2000), D0.grade(1)], [1, 10]);
  // At list price and a plain rating a fight pays more than a find, and a boss, which costs energy, more than a fight.
  // A win against a boss also keeps up with ordinary fights by the clock, counted at its par time.
  const V = D0.getItemBasePrice, IDS = Object.keys(D0.ITEMS).filter(id => !id.endsWith('__up')), avg = a => a.reduce((n, v) => n + v, 0) / a.length;
  const tierWorth = (t, cats) => { const all = IDS.filter(id => D0.ITEMS[id].tier === t), fit = all.filter(id => cats.includes(D0.ITEMS[id].cat)); return avg((fit.length ? fit : all).map(V)); };   // as roll() picks
  const worth = (l, cats) => D0.getExploreLevelDef(Math.min(5, l)).probs.reduce((n, p, t) => n + p / 100 * tierWorth(t, cats), 0), lootWorth = (b, cats) => b.loot.reduce((n, p, t) => n + p / 100 * tierWorth(t, cats), 0), FOOD = ['meat', 'sea', 'plant', 'season'];
  for (const l of lv) {
    const fight = A.FIGHT_LOOT * worth(l, FOOD), wire = V('scrap_wire');
    const find = [(wire + worth(l, ['plant'])), (wire + worth(l, ['junk', 'season'])), 2 * worth(l, ['sea']), 3 * worth(l, ['junk', 'season', 'plant', 'meat'])];
    for (const f of find) assert(fight > f, 'a fight pays more than a find, level ' + l);
    for (const base of A.BOSSES) { let last = fight; for (const b of base.grades) {
      const won = A.bossGold(l, b) + b.own * lootWorth(b, [b.cat]) + (b.count - b.own) * lootWorth(b, FOOD);
      assert(won > last, b.name + ' level ' + l); last = won;
      assert(won / b.par > .7 * fight / (D0.ENCOUNTERS[l - 1].par + 6), b.name + ' by the clock, level ' + l);
      assert(A.bossGold(l, b) * A.BOSS_SOLACE < won / 2, 'losing never pays like winning');
    } }
  }
  // A strong build ends a fight in few presses. That never costs it its rating.
  const rate = (hits, sec) => A.rateBattle({ elapsedSec: sec, maxCombo: hits, hits, par: 14, level: 3 }).score; assert.equal(rate(4, 6), 100); assert(rate(4, 6) >= rate(12, 12)); }
assert.equal(A.FOES.length, 8);
console.log('Adventure passed: shortest hit window', Math.round(least * 1000), 'ms · 100k-step map', Math.round(packedMap.length / 1024), 'KB');

// The live dock launches encounters without starting map movement or opening the camera.
{
  const y = boot(), click = id => y.get(id).onclick(), a = y.adv, stock = y.g.state.vault;
  a.x = 12; a.y = 4; a.prev = { x: 11, y: 4 }; a.loot.blue_corn = 4;
  click('btnModeMap');
  assert.equal(y.get('advCanvas').hidden, true);
  assert.equal(y.get('arView').style.display, 'none');
  click('expedition');
  assert.equal(y.get('arView').style.display, 'flex');
  assert.equal(y.get('cruiseDock').hidden, false);
  click('btnDepartCruise');
  assert.equal(y.g.state.cruiseActive, true);
  assert.equal(y.g.state.energy, 12, 'departing is free');
  click('btnReturnCruise');
  assert.equal(y.g.state.cruiseActive, false);
  y.g.mode('hub');
  assert.equal(a.loot.blue_corn, undefined); assert(stock.blue_corn >= 4, 'a haul without a route goes home by itself');
  const kinds = new Set();
  for (let i=0; i<300; i++) {
    const r = y.A.rollRoute();
    assert(r.events.length >= 3 && r.events.length <= 5);
    r.events.forEach((id,j) => { kinds.add(id); assert.notEqual(id,r.events[j-1]); });
  }
  assert.equal(kinds.size,5);
  y.rnd(.99);                                                  // no random crits in the exact damage checks below
  assert.equal(y.get('btnGoHome').hidden, true);
  y.g.state.adv.skills[0].ids = ['torch']; click('raidGo'); assert(y.g.adventure.busy()); assert.equal(y.g.target.boss.play, 'armor');
  { const t = y.g.target; t.boss = { ...t.boss, play: undefined }; t.battle.max = t.battle.hp = 8000; }   // the plain ring, as in the weekly event
  const hp0 = y.g.target.battle.hp;
  const side = y.g.bonus; y.g.press(true, side); const hp = y.g.target.battle.hp;
  assert.equal(hp0-hp,22, 'sharp 14 x 1.2 (normal+hand combo), +5 for the matching hand');
  assert.equal(y.get('capPaceTxt').textContent, '破防蓄力 ' + Math.floor(y.g.target.battle.charge) + '%', 'the Boss line shows the charge that really starts a break'); assert(y.g.target.battle.charge > 0);
  y.g.press(true); assert.equal(y.g.target.battle.hp, hp);
  click('btnFarm'); y.run(10); assert.equal(y.g.target.battle.hp, hp);
  click('btnModeMap'); y.run(2);
  const b0 = y.g.target.battle, second = !side, m2 = y.g.bonus === second;
  y.g.edge(second); const d2 = hp - b0.hp; assert(d2 >= 11 && d2 <= 20); y.run(2);
  const hp2 = b0.hp;
  y.g.edge(side); assert(hp2 - b0.hp >= 40, 'alternation and torch stack'); y.run(2);
  const fourth = b0.hp;
  y.g.edge(!y.g.bonus); assert(fourth - b0.hp >= 13, 'opposite hand still hits with 3-track combo'); y.run(2);
  const stages = new Set(), battle = y.g.target.battle;
  let breaks = 0;
  for (let i = 0; i < 450 && y.g.adventure.busy(); i++) {
    stages.add(y.get('arenaScene').dataset.phase);
    if (y.g.target.rush) {
      if (!breaks) {
        click('btnFarm'); const ms = y.g.target.rush.left; y.run(120); assert.equal(y.g.target.rush.left, ms); click('btnModeMap');
      }
      const prev = battle.hp;
      for (let j=0;j<10;j++) y.g.rush(j%2 === 0);
      assert(battle.hp <= Math.max(0,prev-100), '10 rush taps deal buff-scaled damage (>=10/tap)');
      breaks++; y.run(58);
    } else { y.g.press(true); assert(y.g.stop <= 80); y.run(2); }
  }
  assert.equal(stages.size,3); assert(breaks>=3);
  assert(!y.g.adventure.busy()); assert(a.bxp >= 10);
  const rSS = y.A.rateBattle({ elapsedSec: 30, maxCombo: 25, hits: 10, boss: true, level: 2, misses: 0, par: 110 });
  const rS = y.A.rateBattle({ elapsedSec: 90, maxCombo: 18, hits: 10, boss: true, level: 2, misses: 0, par: 110 });
  const rA = y.A.rateBattle({ elapsedSec: 119, maxCombo: 15, hits: 10, boss: true, level: 2, misses: 0, par: 110 });
  const rC = y.A.rateBattle({ elapsedSec: 220, maxCombo: 2, hits: 10, boss: true, level: 2, misses: 4, par: 110 });
  // SSS: full speed, no slip, and no combo broken: not the whole one, not the left, not the right.
  const best = { elapsedSec: 30, maxCombo: 25, hits: 25, boss: true, level: 2, par: 110, flawless: true }, gradeOf = x => y.A.rateBattle({ ...best, ...x }).grade;
  assert.equal(gradeOf({}), 'SSS'); assert.equal(gradeOf({ flawless: false }), 'SS'); assert.equal(gradeOf({ flawless: false, misses: 7 }), 'S'); for (const misses of [15, 30, 90]) assert(['A', 'B', 'C'].includes(gradeOf({ flawless: false, misses })), 'hammering under shields earns no high rating, even at full speed'); assert.equal(gradeOf({ misses: 1 }), 'SS'); assert.notEqual(gradeOf({ elapsedSec: 80 }), 'SSS'); assert.equal(y.A.rateBattle(best).gearDrops, 3);
  const ring = () => y.A.battle(1e6, []), run1 = (...l) => { const b = ring(); for (const p of l) b.press(...p); return b.broken; }, L = [true, true, false, 'left'], R = [true, true, true, 'right'];
  assert.equal(run1(L, R, L, [true, true, true, 'purple']), false); assert.equal(run1(L, [true, true, true, 'left']), true, 'wrong side after a left combo'); assert.equal(run1(R, [true, true, false, 'right']), true); assert.equal(run1([false, false, false, 'left']), true);
  assert.equal(rSS.grade, 'SS'); assert.equal(rSS.gearDrops, 2); assert.equal(rSS.mult, 1.8);
  assert.equal(rS.grade, 'S'); assert.equal(rS.gearDrops, 1);
  assert.equal(rA.grade, 'A'); assert.equal(rA.gearDrops, 0);
  assert.equal(rC.grade, 'C'); assert.equal(rC.gearDrops, 0);
  const rolledEq = y.g.D.rollRandomEquip(1, 3);
  assert(rolledEq.uid && rolledEq.rolled && rolledEq.tier >= 3 && (rolledEq.dmg + rolledEq.arc + rolledEq.crit + rolledEq.guard + rolledEq.lives + rolledEq.comboDmg + rolledEq.petDmg > 0));
  const rolledStats = y.g.D.calcEquipStats({ [rolledEq.slot]: rolledEq.uid }, {}, [rolledEq]);
  assert.equal(rolledStats.dmg, rolledEq.dmg);
  const cb = y.A.battle(1080, []);
  let sawFull = false, hitsToCharge = 0;
  for (let k = 0; k < 55; k++) {
    hitsToCharge++;
    const res = cb.press(true, false, false, 'left');
    if (res.chargeFull) { sawFull = true; assert.equal(cb.charge, 0); break; }
  }
  assert(sawFull && hitsToCharge === 50, 'charge takes 50 hits (' + hitsToCharge + ') and resets to 0');
  assert.deepEqual([a.x, a.y, Object.keys(a.done).length], [12, 4, 0]);
  click('advKey0'); y.g.state.guide.ease = 0; click('raidGo');
  for (let i = 0; i < 6; i++) { y.g.press(false); y.run(3); }
  assert.equal(a.x, 12); assert(!y.g.adventure.busy()); click('advKey0');
  const before = a.sta;
  a.route = { events: ['pickLock','fish','gather','duel','search'], index: 0, foe: 0 };
  click('expedition'); click('advKey0');
  for (let i = 0; i < 3; i++) { y.g.press(false); y.run(3); }
  assert.equal(a.sta, before, 'a ruin costs no stamina'); click('advKey0');
  // Tap steps: 4, 8 and 12 taps add 1, 2 and 3 items, best finds first, scrap wire only when alone.
  assert.deepEqual([0, 3, 4, 7, 8, 11, 12, 50].map(y.A.tapBonus), [0, 0, 1, 1, 2, 2, 3, 3]);
  const tapLoot = (...v) => Array.from(y.A.tapLoot(...v));
  assert.deepEqual(tapLoot(['scrap_wire', 'rotten_beef', 'blue_corn'], 12), ['blue_corn', 'rotten_beef', 'blue_corn']);
  assert.deepEqual(tapLoot(['scrap_wire'], 4), ['scrap_wire']); assert.deepEqual(tapLoot(['blue_corn'], 3), []);
  const plan3 = { pickLock: 4, fish: 8, gather: 12, duel: 12, search: 3 };
  for (const [id, hits] of [['pickLock',4],['fish',3],['gather',2],['duel',40],['search',3]]) {
    if (id !== 'pickLock') { click('advKey0'); click('advKey0'); }
    assert.equal(!!y.g.target.arena,id === 'duel');
    for(let i=0;i<hits && !y.g.target.rush;i++){ assert(y.g.adventure.busy()); y.g.press(true); y.run(3); }
    assert(y.g.target.rush);
    for(let j=0;j<plan3[id];j++) y.g.rush();
    y.run(4); const bonus = y.A.tapBonus(plan3[id]), goal = y.get('capPaceTxt').textContent;
    assert.equal(goal.includes('奖励 +' + bonus), bonus > 0, goal); assert.equal(goal.includes('/'), bonus < 3, goal);
    y.run(48); assert(!y.g.adventure.busy());
    assert.equal(y.get('advCard').innerHTML.includes('连点多找到 ' + bonus + ' 样'), bonus > 0);
    if (id === 'fish') assert.equal(boot({ ...y.db }).adv.route.index,2);
  }
  assert.equal(a.route,undefined); click('advKey0');
  assert.equal(Object.keys(a.loot).length, 0, 'a finished route sends everything to the warehouse'); assert(stock.scrap_wire >= 1);
  const wire = stock.scrap_wire;
  click('btnGoHome'); assert.equal(stock.scrap_wire, wire);
  click('btnCamp'); assert(!a.camp.up, 'the skill key leaves the camp alone');
  const s0 = v => { for (const [id, n] of Object.entries(stock)) if (!['p_rotten_leaf', 'rotten_beef', 'blue_corn', 'neon_eel', 'scrap_wire'].includes(id) && n) stock[id] = 0; v.g.state.dishes = []; };
  click('btnFarm'); const corn = stock.blue_corn || 0, eels = stock.neon_eel || 0;
  const collect = y.get('plot0').onclick;
  collect(); collect(); assert.equal(stock.blue_corn, corn + 5);
  click('grow-blue_corn'); click('farmGo'); collect(); assert.equal(stock.blue_corn, corn + 5, 'corn needs nothing and is not ready yet');
  // Feed: kitchen leaves first, then spare grey food. The kitchen's own ingredients are left alone.
  const F = y.g.D.FARM, plan = y.g.D.growPlan;
  Object.assign(stock, { p_rotten_leaf: 1, rotten_beef: 9, rad_fish: 0 }); s0(y);
  click('plot1'); click('farmTab-sea'); click('grow-neon_eel'); assert.equal(stock.p_rotten_leaf, 1, 'picking a row starts nothing'); assert.equal(y.g.state.farm[1].end, 0); click('farmGo'); assert.equal(stock.p_rotten_leaf, 0); assert.equal(stock.rotten_beef, 9);
  click('plot2'); click('grow-deer_mushroom'); click('farmGo'); assert.equal(stock.scrap_wire, wire - 1); assert.equal(stock.rotten_beef, 8);
  // Blue food needs a better factory and one sample of itself.
  stock.scrap_wire = 20; stock.mutant_wagyu = 1; y.g.state.discoveredItems.push('mutant_wagyu');
  click('plot3'); click('farmTab-meat'); click('grow-mutant_wagyu'); click('farmGo'); assert.equal(y.g.state.farm.length, 3, 'locked at level 1');
  click('farmUp'); click('farmUpgrade'); assert.equal(y.g.state.farmLv, 1, 'no parts, no upgrade');
  Object.assign(stock, F.levels[1].cost); stock.scrap_wire = 20; click('farmUpgrade');
  assert.equal(y.g.state.farmLv, 2); assert.equal(stock.rust_plate, 0); assert.equal(stock.scrap_wire, 16);
  click('plot3'); click('farmTab-meat'); click('grow-mutant_wagyu'); click('farmGo'); assert.equal(stock.mutant_wagyu, 0); assert.equal(y.g.state.farm[3].end - now, 48 * 60000);
  click('plot4'); click('farmTab-meat'); assert(y.get('farmActions').innerHTML.includes('缺种源'));
  click('grow-mutant_wagyu'); click('farmGo'); assert.equal(y.g.state.farm.length, 4, 'no sample left'); click('closeFarm');
  // tests/farm.cjs plays the factory through.
  assert.equal(plan('nothing'), null);
  now += 49 * 60000;
  const z = boot({ ...y.db }); z.get('btnFarm').onclick(); z.get('plot1').onclick();
  assert.equal(z.g.state.vault.neon_eel, eels + 10);
  z.get('plot3').onclick(); assert.equal(z.g.state.vault.mutant_wagyu, 10);
  assert.equal(z.g.state.farm[1].end, 0); assert.equal(z.g.state.farmLv, 2);
  assert(/养料 \d.*<span>.*\d<\/span>/.test(z.get('farmStock').innerHTML));
  // Old saves: batches without a count still ripen, unknown ones become an empty corn bed.
  const old = boot({ ...y.db, rift_bistro_v7: JSON.stringify({ ...JSON.parse(y.db.rift_bistro_v7), farmLv: undefined, farm: [{ id: 'deer_mushroom', end: 1 }, { id: 'gone', end: 5 }] }) });
  assert.deepEqual(JSON.parse(JSON.stringify(old.g.state.farm)), [{ id: 'deer_mushroom', end: 1 }, { id: 'blue_corn', end: 0 }]); assert.equal(old.g.state.farmLv, 1);
  const caps = old.g.state.vault.deer_mushroom || 0; old.get('btnFarm').onclick(); old.get('plot0').onclick(); assert.equal(old.g.state.vault.deer_mushroom, caps + 5);
  // The kitchen tab opens first and puts shortages on top.
  z.g.state.dishes = [{ id: 1, name: '玉米汤', steps: 1, reqLevel: 1, edibleStars: 3, darkStars: 0, materials: { blue_corn: 5 } }];
  z.g.state.menu = { 1: { active: true, price: 30 } };
  z.g.state.vault.blue_corn = 1;
  z.get('plot1').onclick();
  assert(z.get('farmActions').innerHTML.includes('grow-blue_corn') && z.get('farmActions').innerHTML.includes('厨房缺料'));
  z.get('closeFarm').onclick();
  z.get('btnModeMap').onclick(); z.get('expedition').onclick(); z.get('btnDepartCruise').onclick();
  assert.equal(z.g.state.cruiseActive, true);
  z.g.state.boxes[0].push({ uid: 999, id: 'blue_corn', count: 1, x: 0, y: 0, shape: [[0, 0]] });
  z.get('btnReturnCruise').onclick(); z.get('confirmReturnCruise').onclick();
  assert.equal(z.g.state.cruiseActive, false);
  assert.equal(z.g.state.boxes[0].length, 0);
  console.log('Direct battles, stop time, jobs, camp, harvest, feeding, repairs and offline saves passed');
}
// In the main quest the easy bosses start gentler. Every win takes a fifth of it away, a loss gives a fifth back, and used up is used up.
{ const y = boot(), s = y.g.state, base = y.A.BOSSES[0].grades[0]; const open = () => { y.adv.raid = 0; y.adv.raidGrade = 0; y.g.mode('hub'); s.energy = 9; y.get('raidTry').onclick(); return y.g.target; };
  const t = open(); assert.equal(t.battle.max, base.hp / 2); assert(t.boss.speed < base.speed && t.boss.arc > base.arc && t.battle.guard > base.guard); assert.equal(y.A.BOSSES[0].grades[0].hp, base.hp, 'the boss itself is unchanged'); }
{ const y = boot(), s = y.g.state, base = y.A.BOSSES[0].grades[0]; s.bestTimes = { boss_d1: 50 }; y.adv.raid = 0; y.adv.raidGrade = 0; y.g.mode('hub'); y.get('raidTry').onclick(); assert.equal(y.g.target.battle.max, base.hp); }
{ const y = boot(), s = y.g.state, base = y.A.BOSSES[0].grades[0]; y.adv.raid = 0; s.cruiseActive = true; const life = [];
  const go = won => { delete y.adv.raidGrade; y.g.mode('hub'); s.energy = 9; y.get('raidGo').onclick(); assert.equal(y.g.target.boss.grade, 0, 'no jump to normal while there is help'); life.push(y.g.target.battle.max / base.hp); y.run(1); y.g.target.finish(won, 'slow'); const text = y.g.adventure.test.card.text; y.get('advKey0').onclick(); return text; };
  assert(go(true).includes('战利品已存入仓库'), 'also on a cruise'); go(false); go(true); go(true);
  s.guide.done = true; go(true); go(true); go(true); assert.equal(s.guide.ease, 0);
  assert.deepEqual(life.map(x => Math.round(x * 10)), [5, 6, 5, 6, 7, 8, 9]);
  y.adv.raidGrade = 0; y.g.mode('hub'); s.energy = 9; y.get('raidGo').onclick(); assert.equal(y.g.target.battle.max, base.hp); y.run(1); y.g.target.finish(false, 'slow'); assert.equal(s.guide.ease, 0, 'it does not come back'); }
// A cruise that is still open must not catch what a boss or a quick win pays: the storage box seemed to fill by itself. A ruin under way keeps its haul.
{ const y = boot(), s = y.g.state, a = y.adv, boss = y.A.BOSSES[0].grades[0], count = () => Object.values(s.vault).reduce((n, v) => n + v, 0);
  a.raid = 0; a.raidGrade = 0; s.guide.done = true; s.cruiseActive = true; s.vault = {}; a.route = { events: ['duel', 'duel'], index: 1, foe: 0 }; a.loot = { rotten_beef: 3 }; a.gold = 7;
  const pays = (what, go) => { const had = count(), gold = s.gold; y.g.mode('hub'); s.energy = 9; go(); const { text } = y.g.adventure.test.card;
    assert(text.includes('战利品已存入仓库') && !text.includes('收纳箱'), what + ': ' + text); assert(count() > had && s.gold > gold, what + ' pays into the warehouse');
    assert.equal(s.boxes[0].length + s.staging.length, 0, what + ': nothing in the box'); assert.equal(a.gold, 7, what + ': the ruin keeps its gold'); assert(a.route); y.g.adventure.test.card.keys.at(-1)[1](); y.run(12); };
  const fight = won => () => { y.get('raidGo').onclick(); if (!won) y.g.target.battle.hp = y.g.target.battle.max * .2; y.run(1); y.g.target.finish(won, 'slow'); };
  pays('win', fight(true)); assert.equal(a.loot.rotten_beef, 3, 'the ruin keeps its finds');
  s.bestGrades = { [boss.key + '_d1']: 'S' }; pays('quick win', () => { y.get('raidSweep').onclick(); y.get('advKey0').onclick(); }); assert.equal(a.loot.rotten_beef, 3);
  assert.equal(count(), Object.values(JSON.parse(y.db.rift_bistro_v7).vault).reduce((n, v) => n + v, 0), 'saved');
  pays('loss', fight(false)); }
// Five bosses, four grades each: all easy ones are open, each win opens the next grade of the same boss, costs one energy and drops mostly its own kind.
{
  const y = boot(), a = y.adv, s = y.g.state; y.g.mode('hub'); s.exploreLv = 3; s.bestTimes = {}; s.guide.done = true;
  const pick = (i, g) => { a.raid = i; a.raidGrade = g; y.g.mode('hub'); };
  for (const [i, base] of y.A.BOSSES.entries()) for (const boss of base.grades) {
    y.rnd(.6); for (let g = boss.grade + 1; g < 4; g++) { pick(i, g); s.energy = 12; y.get('raidGo').onclick(); assert(!y.g.adventure.busy(), 'locked'); assert.equal(s.energy, 12); assert(y.get('raidTry').hidden); }
    (s.open ||= {}).taken = y.A.BOSSES.flatMap(b => [0, 1, 2, 3].map(g => y.A.bossKey(b.key, g)));   // the first-win gifts are tested in bossgifts.cjs; here only the loot
    pick(i, boss.grade); a.sta = 100; s.energy = 12; a.equipBag = []; const vault = { ...s.vault }, gold = s.gold;
    y.get('raidGo').onclick(); assert(y.g.adventure.busy(), boss.name + boss.id + ' opens'); near1(a.sta, 100); assert.equal(s.energy, 11, 'one energy, no stamina');
    const b = y.g.target.battle, also = y.g.target.boss.also; assert.equal(!!also, boss.grade === 3, 'only hell mixes'); if (also) assert.notEqual(also.key, boss.key); assert.equal(b.max, boss.hp); assert.equal(b.guard, boss.guard); b.bonus += 90;   // strong enough for the two minutes
    for (let n = 0; n < 900 && y.g.adventure.busy(); n++) { if (y.g.target.rush) y.run(58); else { y.g.press(true, y.g.target.arcZone !== 'left'); y.run(2); } }
    const rec = y.A.bossKey(boss.key, boss.grade); assert(!y.g.adventure.busy()); assert(s.bestTimes[rec] > 0); assert(['C','B','A','S','SS','SSS'].includes(s.bestGrades[rec])); assert.equal(s.bestTimes[rec], b.spent / 1000, 'timed by its own clock'); assert.equal(s.handWeek[rec], y.A.weekNow(now), 'a win by hand writes down its week');    const text = y.get('advCard').innerHTML; assert(text.includes(boss.name + ' · ' + boss.gradeName + (also ? ' + ' + also.name : '')));
    assert.equal(text.includes('难度可以挑战了'), boss.grade < 3);
    assert(s.gold >= gold + y.A.bossGold(3, boss) * .55);
    const got = Object.entries(s.vault).reduce((m, [id, n]) => { const d = (n - (vault[id] || 0)) / y.g.D.yieldOf(id, boss.yield); assert(Number.isInteger(d), 'every find brings the pieces of its grade'); m.all += d; if (y.g.D.ITEMS[id].cat === boss.cat) m.own += d; return m; }, { all: 0, own: 0 });
    assert(got.all >= Math.round(boss.count * .55) && got.own >= Math.min(boss.own, got.all), JSON.stringify(got));
    for (const eq of a.equipBag) assert(boss.gear.includes(eq.tier) && a.newGear.includes(eq.uid), 'a drop is marked new');
    for (const id of Object.keys(s.vault)) if (s.vault[id] > (vault[id] || 0)) assert(boss.loot[y.g.D.ITEMS[id].tier] > 0, id);
    y.get('advKey0').onclick();
  }
  // Wins from before the grades: the three old bosses were as strong as easy, normal and hard are now.
  const B = y.A.bossBeaten; assert(B({ boss_3: 9 }, 'boss', 0) && !B({ boss_fixed: 9 }, 'boss', 1)); assert(B({ boss2_fixed: 9 }, 'boss2', 1) && !B({ boss2_1: 9 }, 'boss2', 2)); assert(B({ boss3_1: 9 }, 'boss3', 2)); assert(!B({ boss2_1: 9 }, 'boss') && !B({}, 'boss5') && !B(undefined, 'boss')); assert(B({ boss4_d2: 9 }, 'boss4', 1) && !B({ boss4_d2: 9 }, 'boss4', 2));
  // Without a pick the hardest open grade is shown.
  a.raid = 1; delete a.raidGrade; s.bestTimes = { boss2_fixed: 60 }; y.g.mode('hub'); y.get('raidGo').onclick(); assert.equal(y.g.target.boss.grade, 2);
}
// In hell the draw changes from fight to fight, a restart keeps it, and no arc ever leaps onto a fake.
{
  const y = boot(), a = y.adv, s = y.g.state; y.g.mode('hub'); s.bestTimes = { boss4_d3: 9 }; a.raid = 3; a.raidGrade = 3; y.g.mode('hub'); s.energy = 1; const seen = new Set();
  for (const roll of [0, .3, .6, .9]) { y.rnd(roll); y.get('raidTry').onclick(); y.run(1); const t = y.g.target; seen.add(t.boss.also.key); y.get('btnPause').onclick(); y.get('pauseAgain').onclick(); assert.equal(y.g.target.boss.also.key, t.boss.also.key); y.get('btnPause').onclick(); y.get('pauseQuit').onclick(); y.get('pauseQuit').onclick(); }
  assert.deepEqual([...seen].sort(), ['boss', 'boss2', 'boss3', 'boss5']); assert.equal(Object.keys(s.bestTimes).length, 1);
  y.rnd(.6); y.get('raidTry').onclick(); y.run(1); const t = y.g.target; assert.equal(t.boss.also.key, 'boss3'); t.battle.max = t.battle.hp = 1e9; t.battle.guard = 9999; y.rnd(null); let fakes = 0, leaps = 0;
  for (let n = 0; n < 300; n++) { t.battle.spent = 0; t.battle.lives = 3; t.rush = null; t.breakNow = false; y.g.press(true, false); y.run(4); assert(!(t.fake && t.leap)); fakes += !!t.fake; leaps += !!t.leap; }
  assert(fakes > 50 && leaps > 30, fakes + ' ' + leaps);
}
// The arcs: a fake never touches the real one, both fit on the ring, and what changes on the way does so with room to react.
{
  const y = boot(), a = y.adv, s = y.g.state; y.g.mode('hub'); s.bestTimes = { boss3_1: 9, boss4_d3: 9, boss5_d3: 9 };
  const go = i => { a.raid = i; a.raidGrade = 2; y.g.mode('hub'); s.energy = 12; y.get('raidGo').onclick(); y.run(1); return y.g.target; };
  const t = go(2); t.battle.guard = 9999; let fakes = 0; t.battle.max = t.battle.hp = 1e9; for (const k of [0, .05]) for (let n = 0; n < 150; n++) { t.battle.stats.arc = k * 9; t.rush = null; t.breakNow = false; y.g.press(true, false); y.run(4); const f = t.fake; if (!f) continue; fakes++;
    const span = y.g.ring.span, real = y.g.ring.angle, gapA = (f.deg - real - span + 720) % 360, gapB = (real - f.deg - f.span + 720) % 360; assert(gapA > 8 && gapB > 8 && gapA + gapB + span + f.span < 360.01, [gapA, gapB, span, f.span].join()); }
  assert(fakes > 150);
}
// A lock that holds through a miss keeps the combo on screen and in the width of the target.
{
  const y = boot(), a = y.adv, s = y.g.state; y.g.mode('hub'); a.raid = 0; y.g.mode('hub'); s.energy = 12; y.get('raidGo').onclick(); y.run(1); const t = y.g.target, b = t.battle, combo = () => y.get('arenaCombo').innerHTML;
  b.max = b.hp = 1e9; b.skills = []; for (let i = 0; i < 3; i++) { y.g.press(true, false); y.run(4); } b.wide = b.slow = 0; const span = y.g.ring.span; assert(combo().includes('×3'), combo());
  b.lock = 1; y.g.press(false); y.run(4); b.wide = 0; assert.equal(b.combo, 3); assert(combo().includes('×3'), 'the lock held: ' + combo()); assert.equal(y.g.ring.span, span);
  y.g.press(false); y.run(4); assert(combo().includes('连击 0'), 'without the lock it breaks'); assert(y.g.ring.span < span);
  b.fever = 9; y.g.press(true, false); y.run(4); assert(combo().includes('×2'), 'two a hit in a fever: ' + combo());
}
// A lost boss fight pays half the gold and battle experience of the damage done, and nothing for no damage.
for (const part of [0, .6]) {
  const y = boot(), a = y.adv, s = y.g.state; y.g.mode('hub'); s.exploreLv = 3; a.raid = 0; y.g.mode('hub'); a.sta = 100;
  const boss = y.A.BOSSES[0].grades[0], gold = s.gold, bxp = a.bxp || 0; y.get('raidGo').onclick();
  const b = y.g.target.battle, had = { ...s.vault }; b.hp = b.max * (1 - part); b.guard = 0; b.lives = 1;
  for (let n = 0; n < 4000 && y.g.adventure.busy(); n++) y.run(5);
  assert(!y.g.adventure.busy() && y.get('advCard').innerHTML.includes('打输了'), 'the boss wins'); near1(s.gold - gold, y.A.bossGold(3, boss) * part / 2); near1(a.bxp - bxp, y.A.bossXp(3, boss).battle * part / 2);
  const got = Object.entries(s.vault).reduce((m, [id, n]) => m + (n - (had[id] || 0)) / y.g.D.yieldOf(id, boss.yield), 0); assert.equal(got, Math.floor(boss.count * part / 2), 'materials for the damage done'); assert(got < boss.count * .55, 'less than the poorest win');
}
// Two minutes, then it is lost, also in the middle of rapid taps; time out of sight does not count.
{
  const y = boot(), a = y.adv, s = y.g.state; y.g.mode('hub'); a.raid = 0; y.g.mode('hub'); s.energy = 12; y.get('raidGo').onclick();
  const t = y.g.target; t.battle.guard = 9999; t.battle.lives = 3; y.run(5); assert(t.battle.spent > 0 && t.battle.spent < 1000); assert(y.get('foeClock').textContent.startsWith('⏱ 1:5') || y.get('foeClock').textContent === '⏱ 2:00');
  t.battle.spent = (y.A.BOSS_LIMIT - .05) * 1000; t.rush = { duration: 2200, left: 2200, taps: 0 }; y.run(8);
  assert(!y.g.adventure.busy() && y.get('advCard').innerHTML.includes('时间到')); assert(!s.bestTimes.boss_d1); assert(y.get('advCard').innerHTML.includes('剩余 <b>0.0s</b>'), 'no time was left, and the card says so');
}
// Practice pays nothing and writes nothing down. A pause stops the clock; restart, prepare and leave.
{
  const y = boot(), a = y.adv, s = y.g.state; a.raid = 0; a.raidGrade = 0; y.g.mode('hub'); s.energy = 0; a.sta = 50;
  const seen = () => JSON.stringify([s.gold, s.vault, s.bestTimes, a.bxp, a.equipBag, s.exploreXp, { ...s.honors, rep: 0 }, s.dailyQuests, s.energy, s.handWeek]), old = seen();
  y.get('raidGo').onclick(); assert(!y.g.adventure.busy(), 'no energy, no challenge');
  y.get('raidTry').onclick(); assert(y.g.adventure.busy()); y.run(3); const t = y.g.target; t.battle.bonus += 900; near1(a.sta, 50);
  for (let n = 0; n < 900 && y.g.adventure.busy(); n++) { if (y.g.target.rush) y.run(58); else { y.g.press(true, y.g.target.arcZone !== 'left'); y.run(2); } }
  const text = y.get('advCard').innerHTML; assert(text.includes('练习完成') && text.includes('评级') && !text.includes('NEW RECORD')); assert.equal(+text.match(/剩余 <b>([\d.]+)s/)[1], +(y.A.BOSS_LIMIT - Math.max(.1, t.battle.spent / 1000)).toFixed(1), 'the time left of the limit'); assert.equal(seen(), old, 'nothing changes');
  y.get('advKey0').onclick(); assert(y.g.adventure.busy(), 'again at once'); y.run(3);
  const p = y.g.target, dock = y.get('bottomDock'); assert.equal(dock.inert, true, 'the dock is locked in a fight');
  y.get('btnPause').onclick(); assert(p.paused); const spent = p.battle.spent; y.run(50); assert.equal(p.battle.spent, spent, 'the clock stands');
  assert.equal(dock.inert, true); y.get('pausePrep').onclick(); assert.equal(dock.inert, false); assert(!y.T.setTrigger(0, 'nothing')); assert(y.T.setTrigger(0, 'miss1'), 'gear and skills can change meanwhile'); s.gear = { weapon: 4, armor: 4 }; const guard = p.battle.guard, skills = JSON.stringify(p.battle.skills), span = y.g.ring.span;
  y.g.mode('rest'); y.run(5); y.g.mode('hub'); assert(p.paused && y.g.target === p); y.get('pauseGo').onclick(); assert(!p.paused && !p.prep); assert.equal(dock.inert, true); y.run(4);
  assert.equal(p.battle.guard, guard); assert.equal(JSON.stringify(p.battle.skills), skills); assert.equal(y.g.ring.span, span, 'the fight keeps what it began with');
  y.get('btnPause').onclick(); y.get('pauseAgain').onclick(); const q = y.g.target; assert(q !== p && q.practice && q.battle.guard > guard, 'a restart takes the new gear');
  y.get('btnPause').onclick(); y.get('pauseQuit').onclick(); assert(y.g.adventure.busy(), 'a second tap leaves'); y.get('pauseQuit').onclick(); assert(!y.g.adventure.busy()); assert.equal(dock.inert, false);
  s.energy = 1; y.get('raidGo').onclick(); assert.equal(s.energy, 0); y.run(2); for (let n = 0; n < 2; n++) { const now = y.g.target; y.get('btnPause').onclick(); y.get('pauseAgain').onclick(); assert(y.g.target !== now && !y.g.target.practice, 'a restart costs nothing more'); assert.equal(s.energy, 0); }
  y.get('btnPause').onclick();
  const gold = s.gold; y.get('pauseQuit').onclick(); y.get('pauseQuit').onclick(); assert(!y.g.adventure.busy()); assert.equal(s.energy, 0, 'nothing comes back'); assert.equal(s.gold, gold);
}
// At hard and hell nobody has to react faster than people can: at the fastest, in the last phase with Fever Beat on, a new target is .45 s away from its middle, and the pointer turns 400 degrees a second at most.
for (const grade of [2, 3]) for (let i = 0; i < 5; i++) {
  const y = boot(), a = y.adv, s = y.g.state; y.g.mode('hub'); s.bestTimes = Object.fromEntries(y.A.BOSSES.flatMap(b => [1, 2, 3].map(g => [b.key + '_d' + g, 9]))); a.raid = i; a.raidGrade = grade; y.g.mode('hub'); y.get('raidGo').onclick(); y.run(1);
  const t = y.g.target, b = t.battle; assert.equal(t.boss.grade, grade); b.max = 1e9; b.guard = 9999; b.fever = 9; let least = 9, seen = 0;
  for (let n = 0; n < 80; n++) { b.hp = 1e8; b.fever = 9; b.slow = 0; b.spent = 0; b.lives = 3; b.venom = 0; t.rush = null; t.breakNow = false; y.g.press(true, t.arcZone === 'right'); if (t.rush) continue; const r = y.g.ring, way = ((r.angle - r.pointer) * r.dir - (r.dir < 0 ? r.span : 0) + 720) % 360 + r.span / 2; seen++; least = Math.min(least, way / Math.min(400, t.boss.speed * (1 + 2 * t.boss.accel) * (1 + t.boss.tide) * b.speed() * 115)); const from = r.pointer; y.run(1); const d = Math.abs((y.g.ring.pointer - from + 540) % 360 - 180); assert(d <= 400 / 30 + .01, 'turned ' + d); }
  assert(seen > 40 && least >= .44, t.boss.name + ' ' + grade + ': ' + least);
}
// The target of the beast leaps when 36 degrees remain, away or towards it, and glides: no frame moves it far. Towards the pointer there is time to press.
for (const grade of [0, 1, 2, 3]) {
  const y = boot(), a = y.adv, s = y.g.state; y.g.mode('hub'); s.bestTimes = { boss4_d3: 9, boss4_d4: 9 }; a.raid = 3; a.raidGrade = grade; y.g.mode('hub'); y.get('raidGo').onclick(); y.run(1); const t = y.g.target; t.battle.max = t.battle.hp = 1e9; t.battle.guard = 9999; let leaps = 0; const ways = [];
  for (let n = 0; n < 200; n++) { t.battle.spent = 0; t.battle.lives = 3; t.rush = null; t.breakNow = false; t.battle.venom = 0; y.g.press(true, t.arcZone === 'right'); y.run(4); if (!t.leap) continue; leaps++; const { from, by } = t.leap, dir = y.g.ring.dir, own = y.g.ring.span, way = () => ((y.g.ring.angle - y.g.ring.pointer) * dir - (dir < 0 ? own : 0) + 720) % 360; let was = y.g.ring.angle, k = 0; const last = way() - t.leap.wait; assert.equal(t.boss.grade, grade); if (grade < 2) assert(last > .4 * 180 && last < .4 * 241, 'easy and normal leap early: ' + last); else assert(Math.abs(last - 36 * t.boss.speed / 2.2) < .001 && last < 44, 'starts at 36 degrees, a little sooner for a fast pointer: ' + last);
    while (t.leap && k++ < 60) { t.rush = null; const near = way(), still = t.leap.wait > 0; y.run(1); if (still && y.g.ring.angle !== was) assert(near < last + 16 && way() < last + 66, 'moves late: ' + near); const d = Math.abs((y.g.ring.angle - was + 540) % 360 - 180); assert(d < 14, 'a jump of ' + d); was = y.g.ring.angle; } assert(!t.leap, 'glides to its end'); ways.push(by * dir > 0);
    if (by * dir > 0) assert(Math.abs(by) >= 42 && Math.abs(by) <= 64, 'away ' + by); else assert(Math.abs(by) <= 64 && (Math.abs(by) <= own * .35 + .01 || (last - Math.abs(by) + own) / (t.boss.speed * 115) >= .42 - .01), 'towards ' + by); assert(Math.abs((y.g.ring.angle - from - by + 1260) % 360 - 180) < .01, 'lands where it should'); }
  assert(ways.filter(Boolean).length > 2 && ways.filter(w => !w).length > 2, 'both ways');
  assert(leaps > 80 * t.boss.hop, leaps);
}
console.log('Bosses passed: five kinds, four grades, hell, their games, unlock, stamina, loot, old wins');
// The boss record: the best rating and the fastest time at that rating, whatever faster wins with a worse rating did. bestTimes stays the fastest win of all.
{
  const db = {}, y = boot(db), a = y.adv, s = y.g.state, rec = 'boss_d1', far = y.A.BOSSES[0].grades[0]; s.guide.ease = 0; y.g.mode('hub');
  let seen = '';
  const win = (sec, misses, grade) => { a.raid = 0; a.raidGrade = 0; y.g.mode('hub'); s.energy = 12; y.get('raidGo').onclick(); y.run(1); const t = y.g.target; Object.assign(t.battle, { spent: sec * 1000, maxCombo: misses ? 0 : 25, misses, broken: !!misses, hits: 30 });
    t.finish(true, 'slow'); assert(!y.g.adventure.busy()); assert.equal(y.T.card.text.includes('grade-' + grade + '"'), true, y.T.card.text.slice(0, 300)); const fresh = y.T.card.text.includes('NEW RECORD'); seen = y.T.card.text; y.get('advKey0').onclick(); return fresh; };
  const pill = () => { y.g.adventure.renderEquip(y.get('tabTrip'), 'stats'); return y.get('tabTrip').innerHTML.split('grade-pill ')[1].match(/<b>.*?<\/b>/g).join('').replace(/<[^>]*>/g, ' ').trim().replace(/\s+/g, ' '); };
  const at = (grade, time, fastest) => { assert.equal(s.bestGrades[rec], grade); assert.equal(s.gradeTimes[rec], time); assert.equal(s.bestTimes[rec], fastest); assert.equal(pill(), grade + ' ' + time.toFixed(1) + ' 秒'); };
  assert(far.par === 70); assert.equal(pill(), '— —');
  assert(win(30, 20, 'C')); at('C', 30, 30);
  assert(win(48, 0, 'SSS'), 'a better rating is a record, slower or not'); at('SSS', 48, 30);
  assert(!win(20, 20, 'C'), 'faster with a worse rating is none'); at('SSS', 48, 20);
  assert(!win(49, 0, 'SSS')); at('SSS', 48, 20);
  assert(win(45, 0, 'SSS')); at('SSS', 45, 20);
  // Auto-salvage also takes what a boss drops in a fight by hand, unless the choice was made for quick wins only.
  { const hand = (auto, all) => { a.sweepAuto = auto; a.autoAll = all; a.equipBag = []; const vault = JSON.stringify(s.vault); win(45, 0, 'SSS'); return { held: a.equipBag.length, changed: JSON.stringify(s.vault) !== vault, text: seen }; };
    const gone = hand(5, true); assert(gone.held === 0 && gone.changed && gone.text.includes('已自动拆解'), gone.text);
    const kept = hand(5, false); assert(kept.held > 0 && !kept.text.includes('已自动拆解'), 'an old choice leaves fights alone');
    a.sweepAuto = 0; a.autoAll = true; a.equipBag = []; }
  // An old save knows the rating and not its time: only the rating shows, until a win at that rating or a better one.
  delete s.gradeTimes[rec]; assert.equal(pill(), 'SSS —'); win(25, 20, 'C'); assert.equal(pill(), 'SSS —'); win(47, 0, 'SSS'); at('SSS', 47, 20);
  y.g.saveState(); assert.equal(boot(db).g.state.gradeTimes[rec], 47, 'kept in the save');
}
console.log('Boss records passed: the time goes with the best rating');
// 速战 (quick win): opens per boss and difficulty by the best rating (A, hell S); the row key asks how many; each costs 2 energy and pays the materials, gold and gear pieces of two fights and the experience of one at the best rating ever,
// the gear rolled as by hand, and writes nothing down: no time, no rating, no honors, no daily quest, no find.
{
  const writes = [], SAVE = 'rift_bistro_v7', db = new Proxy({}, { set(t, k, v) { writes.push([k, v]); t[k] = v; return true; } });   // every write to localStorage, in order
  const y = boot(db), a = y.adv, s = y.g.state, A = y.A, B = A.BOSSES, D = y.g.D, lv = 3;
  const key = (i, g) => A.bossKey(B[i].key, g), at = (i, g) => B[i].grades[g], open = (st, i, g) => A.sweepOpen(st, at(i, g));
  const J = JSON.stringify;   // values from the game live in another vm context: compare them as text
  assert.equal(J(A.SWEEP), J({ energy: 2, most: 50, gearChance: 0.25, gearDownChance: 0.5 })); assert.equal(A.SWEEP.need, undefined, 'no rating is asked for any more: one win by hand opens it'); assert.equal(A.SWEEP.energy, 2 * A.BOSS_ENERGY);
  // The rating table is the one rateBattle pays by, and the rating itself is unchanged.
  assert.deepEqual(['SSS', 'SS', 'S', 'A', 'B', 'C'].map(r => A.RATING_MULT[r]), [2.2, 1.8, 1.4, 1, .75, .55]);
  const par = { elapsedSec: 1, maxCombo: 25, hits: 10, boss: true, par: 60 };
  assert.deepEqual([A.rateBattle({ ...par, flawless: true }), A.rateBattle(par), A.rateBattle({ ...par, elapsedSec: 59, misses: 5 }), A.rateBattle({ ...par, elapsedSec: 80, maxCombo: 10 }), A.rateBattle({ ...par, elapsedSec: 80, maxCombo: 0 })].map(r => [r.grade, r.mult]), [['SSS', 2.2], ['SS', 1.8], ['S', 1.4], ['B', .75], ['C', .55]]);
  // Closed or open, from the ratings alone. Unknown or broken values count as none.
  for (const bad of [undefined, null, 5, 'A', [], ['A']]) assert(!open(bad, 0, 0), String(bad));
  for (const bad of [undefined, null, 5, '', 'a', 'X', ['A'], {}, 'constructor']) assert(!open({ bestGrades: { [key(0, 0)]: bad } }, 0, 0), String(bad));
  // One win by hand opens it, at any rating; an old win (a time, no rating) counts too and pays with the lowest, C.
  for (const g of [0, 1, 2, 3]) for (const r of ['C', 'B', 'A', 'S', 'SS', 'SSS']) assert.equal(open({ bestGrades: { [key(0, g)]: r } }, 0, g), true, r + ' on ' + g);
  for (const g of [0, 1, 2, 3]) assert.equal(open({ bestTimes: { [key(0, g)]: 50 } }, 0, g), true, 'an old win on ' + g);
  for (let i = 0; i < B.length; i++) for (let g = 0; g < 4; g++) for (let j = 0; j < B.length; j++) for (let h = 0; h < 4; h++) assert.equal(open({ bestGrades: { [key(i, g)]: 'SSS' } }, j, h), i === j && g === h, 'a rating counts for its own boss and difficulty only');
  // What it pays: materials, gold and gear pieces of two fights at the best rating, experience of one. Gear from S up only.
  const b0 = at(0, 0), x = A.bossXp(lv, b0);
  assert.equal(J(A.sweepPay(lv, b0, 'A')), J({ count: 2 * b0.count, own: 2 * Math.min(b0.count, b0.own), gold: 2 * Math.round(A.bossGold(lv, b0)), battle: Math.round(x.battle), explore: Math.round(x.explore), gear: 0 }));
  assert.equal(J(A.RATING_GEAR), J({ SSS: 3, SS: 2, S: 1, A: 0, B: 0, C: 0 }));
  assert.deepEqual([A.rateBattle({ ...par, flawless: true }), A.rateBattle(par), A.rateBattle({ ...par, elapsedSec: 59, misses: 5 }), A.rateBattle({ ...par, elapsedSec: 80, maxCombo: 10 }), A.rateBattle({ ...par, elapsedSec: 80, maxCombo: 0 })].map(r => r.gearDrops), [3, 2, 1, 0, 0], 'rateBattle pays what the table says');
  assert.deepEqual(['A', 'S', 'SS', 'SSS'].map(r => A.sweepPay(lv, b0, r).gear), [0, 2, 4, 6]);
  // Several at once: every amount is the amount of one, times the number, exactly.
  for (const r of ['A', 'S', 'SS', 'SSS']) for (const n of [1, 2, 5, 50]) { const one = A.sweepPay(lv, b0, r), many = A.sweepPay(lv, b0, r, n); assert.equal(J(many), J(Object.fromEntries(Object.entries(one).map(([k, v]) => [k, v * n]))), r + ' x' + n); }
  assert.equal(J(A.sweepPay(lv, b0, 'S')), J(A.sweepPay(lv, b0, 'S', 1)));
  assert.equal(A.sweepPay(lv, at(3, 3), 'SSS').count, 2 * Math.round(at(3, 3).count * 2.2)); assert.equal(A.sweepPay(lv, at(3, 3), 'S').gold, 2 * Math.round(A.bossGold(lv, at(3, 3)) * 1.4));
  for (let i = 0; i < B.length; i++) for (let g = 0; g < 4; g++) for (const r of ['A', 'S', 'SS', 'SSS']) {
    if (!open({ bestGrades: { [key(i, g)]: r } }, i, g)) continue;
    const p = A.sweepPay(lv, at(i, g), r), h = A.bossPay(lv, at(i, g), A.RATING_MULT[r]);
    assert.equal(p.count, 2 * h.count, 'twice the count'); assert.equal(p.own, 2 * h.own, 'twice the own kind'); assert(p.own <= p.count);
    assert.equal(p.gold, 2 * h.gold, 'twice the gold'); assert.equal(p.gear, 2 * (A.RATING_GEAR[r] || 0), 'twice the gear pieces');
    assert.equal(J([p.battle, p.explore]), J([h.battle, h.explore]), 'one fight of experience');
  }

  // On the page.
  y.g.mode('hub'); s.exploreLv = lv; s.guide.done = true;
  // pick: a win by hand this week is given for every rated boss, unless hand is false (the weekly rule has its own tests below).
  const thisWeek = () => A.weekNow(now);
  const pick = (i, g, hand = true) => { if (hand) s.handWeek = Object.fromEntries(Object.keys(s.bestGrades).map(k => [k, thisWeek()])); a.raid = i; a.raidGrade = g; y.g.mode('hub'); }, note = () => y.get('raidSweepNote').innerHTML, shut = () => y.get('raidSweep').cls.has('shut'), toastOf = () => y.get('toast').textContent;
  const press = () => { y.get('toast').textContent = ''; y.get('raidSweep').onclick(); }, wait = () => y.run(12);   // 480 ms: past the guard against a double tap
  const total = () => Object.values(s.vault).reduce((n, v) => n + v, 0);
  // Finds since the vault looked like `from`: the pieces over what the grade multiplies them with (vessels come single).
  const finds = (from, boss, has = () => true) => Object.entries(s.vault).reduce((n, [id, v]) => n + (D.ITEMS[id] && has(D.ITEMS[id]) ? (v - (from[id] || 0)) / D.yieldOf(id, boss.yield) : 0), 0);
  const still = () => JSON.stringify([s.bestTimes, s.bestGrades, s.gradeTimes, s.handWeek, s.daily, s.rares, { ...s.honors, rep: 0 }, s.guide.ease, s.met]);
  const refused = why => { const was = still(), vault = total(), gold = s.gold, bxp = a.bxp || 0, energy = s.energy; wait(); press(); assert(!y.T.card && !y.g.adventure.busy(), 'no card, no fight'); assert(toastOf().includes(why), toastOf()); assert.equal(still(), was); assert.equal(total(), vault); assert.equal(s.gold, gold); assert.equal(a.bxp || 0, bxp); assert.equal(s.energy, energy); };
  s.energy = 12; s.bestTimes = {}; s.bestGrades = {}; pick(0, 0);
  assert(shut() && note().includes('速战还没开放') && note().includes('亲手打赢一次，速战就开放') && y.get('raidSweep').innerHTML.startsWith('🔒') && !y.get('raidSweep').innerHTML.includes('coin energy')); refused('亲手打赢一次，速战就开放');
  // An old win has a time and no rating: it opens, and pays as the lowest, C. A broken rating is none, so it counts the same.
  s.bestTimes = { [key(0, 0)]: 50 }; s.handWeek = { [key(0, 0)]: thisWeek() }; pick(0, 0, false);
  assert(!shut() && note().includes('最高评级 C'));
  s.bestGrades = { [key(0, 0)]: 'Z' }; pick(0, 0, false); assert(!shut() && note().includes('最高评级 C'));
  s.bestGrades = { [key(0, 0)]: 'B' }; pick(0, 0); assert(!shut() && note().includes('最高评级 B'), 'any rating opens it');
  s.bestTimes = { [key(3, 3)]: 50 }; s.bestGrades = { [key(3, 3)]: 'A' }; pick(3, 3); assert(!shut() && note().includes('最高评级 A'), 'hell needs no better rating');
  s.bestGrades = { [key(3, 3)]: 'S' }; pick(3, 3); assert(!shut() && note().includes('最高评级 S') && note().includes('每次 2 点能源，经验只给一场') && y.get('raidSweep').innerHTML === '速战', 'open: no cost pill, it only asks how many');
  // Another boss open: #raidSweep stays unlocked even when viewing a locked boss/grade, and says how many others are ready.
  s.bestTimes = { [key(0, 0)]: 50 }; s.bestGrades = { [key(0, 0)]: 'A' }; pick(0, 0); assert(!shut()); pick(0, 1); assert(!shut() && note().includes('亲手打赢一次'), 'same boss has another grade open: still opens picker'); pick(1, 0); assert(!shut() && note().includes('另有 1 位首领可速战'));
  s.bestTimes = {}; s.bestGrades = { [key(0, 1)]: 'S' }; pick(0, 1); assert(!shut()); refused('先打赢简单难度');   // open by the rating, but the grade itself is still locked

  // Paid: two energy each, the best rating's pay times the number, nothing written down. The row key opens the picker, advKey0 pays, advKey1 cancels.
  const sweepAt = (i, g, r, energy = 12, dice = null, runs = 1) => {   // dice: what Math.random says during the paying tap only; runs: stepped up with the + key
    s.bestTimes = { [key(i, g)]: 50 }; s.bestGrades = { [key(i, g)]: r }; pick(i, g); s.energy = energy; a.equipBag = []; a.newGear = []; a.sweepAuto = 0;
    const boss = at(i, g), pay = A.sweepPay(lv, boss, r, runs), had = { gold: s.gold, bxp: a.bxp || 0, xp: s.exploreXp }, same = still(), vault0 = { ...s.vault };
    wait(); press(); assert(y.T.card.settle && y.T.card.title === '批量速战' && s.energy === energy, 'the row key only asks');
    for (let k = 1; k < runs; k++) y.get('sweepMore' + i).onclick();
    assert(y.get('sweepCnt' + i).textContent === String(runs) && y.T.card.keys[0][0].includes(`<em><i class="coin energy"></i>${2 * runs}</em>`), 'the number and the total in the key');
    wait(); y.rnd(dice); y.get('advKey0').onclick(); y.rnd(null);
    // A find of a tier with no item of the boss's kind (junk has none at VI) is another kind, by hand too: those may be missing from the own count.
    const gap = t => !Object.values(D.ITEMS).some(it => it.tier === t && it.cat === boss.cat);
    const strayed = finds(vault0, boss, it => gap(it.tier));
    assert.equal(s.energy, energy - 2 * runs, 'two energy each'); assert(y.T.card.settle && y.T.card.title === '速战完成' && !y.g.adventure.busy());
    assert.equal(finds(vault0, boss), pay.count, 'the count'); assert(finds(vault0, boss, it => it.cat === boss.cat) >= pay.own - strayed, 'own kind'); assert.equal(s.gold - had.gold, pay.gold); assert.equal((a.bxp || 0) - had.bxp, pay.battle); assert.equal(s.exploreXp - had.xp, pay.explore);
    if (dice === 0) {
      assert.equal(a.equipBag.length, pay.gear, 'dice=0: every roll slot drops');
      for (const eq of a.equipBag) assert(eq.tier === Math.max(1, boss.gear[1] - 1) && a.newGear.includes(eq.uid), 'dice=0: downgraded 1 tier (min 1), marked new');
    } else if (dice !== null && dice >= A.SWEEP.gearChance) {
      assert.equal(a.equipBag.length, 0, 'dice>=gearChance: no gear drops');
    } else {
      assert(a.equipBag.length <= pay.gear, 'at most pay.gear pieces');
      for (const eq of a.equipBag) assert(eq.tier >= Math.max(1, boss.gear[0] - 1) && eq.tier <= boss.gear[1] && a.newGear.includes(eq.uid), 'valid tier range');
    }
    assert.equal(still(), same, 'no record, honor, quest or find'); assert.equal(y.get('advCard').cls.has('settle'), true);
    return { boss, card: y.T.card, pay };
  };
  for (let i = 0; i < B.length; i++) for (let g = 0; g < 4; g++) {
    const { boss, card, pay } = sweepAt(i, g, g < 3 ? 'A' : 'S', 12, 0);
    assert(card.text.includes(boss.name + ' · ' + boss.gradeName) && card.text.includes(`rating-badge grade-${g < 3 ? 'A' : 'S'}`) && card.text.includes('速战 1 次') && card.text.includes('战斗经验 +' + pay.battle) && card.text.includes('战利品已存入仓库') && !card.text.includes('NEW RECORD'));
    assert.equal(card.text.includes('金币 +' + pay.gold), true); assert.equal(card.text.includes('gear-drop-box'), g === 3, 'gear only from S up');
    y.get('advKey1').onclick();
  }
  // Quick-win gear: 25% drop chance per slot and 50% downgrade one tier (floor 1).
  for (const [i, g] of [[0, 0], [2, 2], [3, 3]]) {
    const { card } = sweepAt(i, g, 'SSS', 12, 0);
    assert.equal(card.text.split('class="gear-drop-pic"').length - 1, 6, 'dice=0 drops all 6 slots');
    y.get('advKey1').onclick();
  }
  for (const roll of [.25, .5, .999]) {
    const { card } = sweepAt(0, 0, 'SSS', 12, roll);
    assert.equal(card.text.split('class="gear-drop-pic"').length - 1, 0, 'roll=' + roll + ' drops 0 gear');
    y.get('advKey1').onclick();
  }
  // Distribution check: sweepGear drops at ~25% and downgrades one tier at ~50%.
  {
    const boss = at(2, 2); // grades[2] -> gear [3, 4]
    const drops = y.g.adventure.test.sweepGear(boss, 'SSS', 2000);
    const rate = drops.length / 2000, down = drops.filter(d => d.tier === 3).length / drops.length;
    assert(rate > .20 && rate < .30, 'expected ~25% drop rate, got ' + rate);
    assert(down > .40 && down < .60, 'expected ~50% tier downgrade rate, got ' + down);
  }
  // Auto-salvage: sweepAuto=5 turns all quick-win drops into materials; sweepAuto=2 keeps tier > 2 and salvages tier <= 2.
  {
    s.bestTimes = { [key(0, 2)]: 50 }; s.bestGrades = { [key(0, 2)]: 'SSS' }; pick(0, 2); s.energy = 12; a.equipBag = []; a.newGear = [];
    a.sweepAuto = 5;
    wait(); press(); wait(); y.rnd(0); y.get('advKey0').onclick(); y.rnd(null);
    assert.equal(a.equipBag.length, 0, 'sweepAuto=5 keeps 0 gear');
    assert(y.T.card.text.includes('已自动拆解 6 件 → '), y.T.card.text);
    y.get('advKey1').onclick();
    // Mixed tiers via sweepAuto=2 (keep > 2, salvage <= 2): grade 1 boss gear [2,3] at SSS downgraded with dice=0 -> tier 2 (salvaged!)
    s.bestTimes = { [key(0, 1)]: 50 }; s.bestGrades = { [key(0, 1)]: 'SSS' }; pick(0, 1); s.energy = 12; a.equipBag = []; a.sweepAuto = 2;
    wait(); press(); wait(); y.rnd(0); y.get('advKey0').onclick(); y.rnd(null);
    assert.equal(a.equipBag.length, 0, 'downgraded T3->T2 salvaged when sweepAuto=2');
    assert(y.T.card.text.includes('已自动拆解 6 件 → '));
    y.get('advKey1').onclick();
    // Grade 2 boss gear [3,4] at SSS downgraded with dice=0 -> tier 3 (kept when sweepAuto=2!)
    s.bestTimes = { [key(0, 2)]: 50 }; s.bestGrades = { [key(0, 2)]: 'SSS' }; pick(0, 2); s.energy = 12; a.equipBag = []; a.sweepAuto = 2;
    wait(); press(); wait(); y.rnd(0); y.get('advKey0').onclick(); y.rnd(null);
    assert.equal(a.equipBag.length, 6, 'downgraded T4->T3 kept when sweepAuto=2');
    assert(!y.T.card.text.includes('已自动拆解'));
    y.get('advKey1').onclick();
    a.sweepAuto = 0;
  }
  // The picker: starts at 1 on the current boss, the stepper stops at both ends, 全部 +1 and 清空 work, cancel costs nothing and shows no result.
  { s.bestTimes = { [key(0, 0)]: 50 }; s.bestGrades = { [key(0, 0)]: 'S' }; pick(0, 0); s.energy = 5; a.equipBag = []; wait(); const was = still(), gold = s.gold, vault = total(); press();
    const card = y.T.card, n = () => y.get('sweepCnt0').textContent;
    assert(card.settle && card.title === '批量速战' && card.text.includes('共 1 次（1 位首领）') && card.text.includes('2 场素材和金币') && card.text.includes('1 场经验') && card.text.includes('装备最多 2 件（25%/件）'), 'starts at one');
    assert(card.text.includes('data-sweep-auto="0"') && card.text.includes('data-sweep-auto="5"'), 'auto-salvage pills rendered');
    assert.equal(J(card.keys.map(k => k[0].replace(/<[^>]*>/g, ''))), J(['开始速战2', '取消'])); assert(card.keys[0][0].includes('<em><i class="coin energy"></i>2</em>'));
    assert(!y.get('sweepLess0').disabled && !y.get('sweepMore0').disabled && !y.get('sweepAllPlus').disabled, 'can go down to 0 or up to 2');
    const kept = y.get('sweepMore0').onclick; y.get('sweepMore0').onclick(); assert.equal(n(), '2'); assert(y.T.card === card, 'a step does not redraw the card'); assert(y.get('sweepMore0').disabled && y.get('sweepAllPlus').disabled && !y.get('sweepLess0').disabled, 'five energy pay two at most');
    y.get('sweepMore0').onclick(); assert.equal(n(), '2'); assert(y.get('sweepSum').textContent.includes('共 2 次') && y.get('sweepSum').textContent.includes('4 场素材和金币') && y.get('sweepSum').textContent.includes('2 场经验') && y.get('sweepSum').textContent.includes('装备最多 4 件（25%/件）') && y.T.card.keys[0][0].includes('>4</em>'), 'text and key follow the number');
    // What a quick win gives up, before the player confirms: a table whose numbers come from the constants, the same at every count.
    { const table = t => (t.match(/<table class="sweep-vs">[\s\S]*<\/table>/) || [''])[0], vs = table(card.text), cells = r => (vs.match(new RegExp(`<th scope="row">${r}</th><td>(.*?)</td><td[^>]*>(.*?)</td>`)) || []).slice(1);
      const coin = n => `<i class="coin energy"></i>${n}`, half = Math.round(100 * A.BOSS_ENERGY / A.SWEEP.energy) + '%';
      const gearPct = Math.round(100 * A.SWEEP.gearChance) + '%', downPct = Math.round(100 * A.SWEEP.gearDownChance) + '%';
      assert(vs && vs.includes('>亲手打<') && vs.includes('>速战<'), 'two columns: by hand, quick');
      assert.equal(J(cells('一次花的能源')), J([coin(A.BOSS_ENERGY), coin(A.SWEEP.energy)]), 'energy: 1 against 2, from the constants');
      assert.equal(J(cells('评级')), J(['这一场的', '历来最高']), 'the rating is the best ever');
      assert.equal(J(cells('素材、金币')), J(['100%', '100%']), 'materials and gold per energy are the same');
      assert.equal(J(cells('装备数量')), J(['100%', gearPct]), 'gear drop rate: 25%');
      assert.equal(J(cells('装备品质')), J(['按最高评级', `${downPct} 降一档`]), 'gear downgrade rate: 50%');
      assert.equal(half, '50%'); assert.equal(J(cells('经验')), J(['100%', half]), 'experience: half per energy');
      assert.equal(J(cells('奇珍')), J(['有机会', '没有']), 'no rares'); assert.equal(J(cells('成绩、排行、勋章、每日任务')), J(['计入', '不计']));
      assert(!/\d/.test(vs.replace(/<tr><th scope="row">一次花的能源.*?<\/tr>/, '').replace(/<[^>]*>/g, '').replace(/\d+%/g, '')), 'no number typed in the words');
      y.get('sweepMore0').onclick(); assert.equal(table(card.text), vs, 'the table does not change with the count'); y.get('sweepLess0').onclick(); assert.equal(table(card.text), vs);
      const b0 = at(0, 0), one = A.sweepPay(lv, b0, 'S'), hand = A.bossPay(lv, b0, A.RATING_MULT.S);
      assert.equal(one.gold / A.SWEEP.energy, hand.gold / A.BOSS_ENERGY); assert.equal(one.battle / A.SWEEP.energy, hand.battle / A.BOSS_ENERGY / 2); assert.equal(one.gear * A.SWEEP.gearChance / A.SWEEP.energy, A.RATING_GEAR.S * A.SWEEP.gearChance / A.BOSS_ENERGY); assert.equal(one.count / A.SWEEP.energy, hand.count / A.BOSS_ENERGY);
      const css = fs.readFileSync('styles.css', 'utf8'); assert(/\.sweep-vs \{[^}]*table-layout:fixed/.test(css), 'fixed table');
      const helpText = fs.readFileSync('help.js', 'utf8'); assert(helpText.includes('25% 的几率掉落') && helpText.includes('50% 几率降一档品质') && helpText.includes('自动拆成素材') && helpText.includes('不出奇珍') && helpText.includes('每日任务') && helpText.includes('经验只给一场') && helpText.includes('最高纪录'), 'the boss help tells the same losses and the rating rule'); }
    assert.equal(n(), '1'); assert(!y.get('sweepLess0').disabled && !y.get('sweepMore0').disabled);
    y.get('sweepClear').onclick(); assert.equal(n(), '0'); assert(y.get('advKey0').disabled && y.get('sweepClear').disabled);
    y.get('sweepAllPlus').onclick(); assert.equal(n(), '1'); assert.equal(y.get('sweepMore0').onclick, kept);
    assert.equal(s.energy, 5); y.get('advKey1').onclick(); assert(!y.T.card && s.energy === 5 && s.gold === gold && total() === vault && still() === was && (a.equipBag || []).length === 0, 'cancel costs nothing');
    // 50 at most in one go, however much energy there is.
    s.energy = 400; wait(); press(); for (let k = 1; k < 55; k++) y.get('sweepMore0').onclick(); assert.equal(y.get('sweepCnt0').textContent, '50'); assert(y.T.card.keys[0][0].includes('>100</em>')); y.get('advKey1').onclick(); assert.equal(s.energy, 400); }
  // Several at once: energy, count, own, gold, both experiences, all pieces of gear (with dice=0), the same as single ones together.
  for (const [i, g, r, n] of [[0, 0, 'SSS', 4], [1, 1, 'SS', 5], [3, 3, 'S', 7], [2, 2, 'A', 9]]) {
    const { boss, card, pay } = sweepAt(i, g, r, 40, 0, n);
    assert(card.text.includes(`速战 ${n} 次`) && card.text.includes(`rating-badge grade-${r}`) && card.text.includes('金币 +' + pay.gold) && card.text.includes('战斗经验 +' + pay.battle) && card.text.includes('战利品已存入仓库'));
    assert.equal(pay.gear, n * 2 * A.RATING_GEAR[r]); assert.equal(card.text.includes('gear-drop-box'), pay.gear > 0);
    assert.equal(card.text.includes('gear-list'), pay.gear > 3, 'more than 3 pieces: one box'); if (pay.gear > 3) assert(card.text.includes(`装备 ×${pay.gear}`) && card.text.split('<span role="img"').length - 1 === pay.gear && !card.text.includes('class="gear-drop-box"'), 'a picture per piece, no stats');
    assert.equal(J(card.keys.map(k => k[0].replace(/<[^>]*>/g, ''))), J(['再速战' + 2 * n, '完成']), 'again with the total of the same number');
    y.get('advKey1').onclick();
    // The sum of single ones is the same.
    let gold = 0, bxp = 0, xp = 0, count = 0; const one = A.sweepPay(lv, boss, r); for (let k = 0; k < n; k++) { gold += one.gold; bxp += one.battle; xp += one.explore; count += one.count; }
    assert.equal(J([gold, bxp, xp, count]), J([pay.gold, pay.battle, pay.explore, pay.count]));
  }
  // The energy does not cover the same number again: Done alone.
  { const { card } = sweepAt(0, 0, 'A', 20, null, 7); assert.equal(J(card.keys.map(k => k[0])), J(['完成']), '6 left, 14 needed'); y.get('advKey0').onclick(); assert(!y.T.card); }
  // Same as single ones, played: five at once and five times one end in the same energy, gold, experience and count.
  { const run = n => { const e0 = s.energy = 30, g0 = s.gold, b0 = a.bxp || 0, x0 = s.exploreXp, v0 = { ...s.vault }; a.equipBag = []; a.sweepAuto = 0;
      for (let k = 0; k < (n === 1 ? 5 : 1); k++) { s.bestTimes = { [key(0, 1)]: 50 }; s.bestGrades = { [key(0, 1)]: 'SS' }; pick(0, 1); wait(); press(); for (let j = 1; j < (n === 1 ? 1 : 5); j++) y.get('sweepMore0').onclick(); wait(); y.rnd(0); y.get('advKey0').onclick(); y.rnd(null); y.get('advKey1').onclick(); }
      return J([e0 - s.energy, s.gold - g0, (a.bxp || 0) - b0, s.exploreXp - x0, finds(v0, at(0, 1)), a.equipBag.length]); };
    assert.equal(run(5), run(1), 'five at once = five by one'); }
  // The result card: a golden second sweep, the energy in the key, and a plain Done. A double tap pays once.
  { const { card } = sweepAt(0, 0, 'A', 12); assert.equal(J(card.keys.map(k => k[0].replace(/<[^>]*>/g, ''))), J(['再速战2', '完成'])); assert(card.keys[0][0].includes('<em><i class="coin energy"></i>2</em>'));
    y.get('advKey1').onclick(); assert(!y.T.card); press(); assert(y.T.card.title === '批量速战' && s.energy === 10, 'the row key never pays, it asks'); y.get('advKey1').onclick();
    wait(); const gold = s.gold; press(); y.get('advKey0').onclick(); assert.equal(s.energy, 8); assert(s.gold > gold);
    wait(); y.get('advKey0').onclick(); assert.equal(s.energy, 6, 'again from the card'); assert(y.T.card.settle && y.T.card.title === '速战完成');
    const shown = y.T.card; y.get('advKey0').onclick(); assert.equal(s.energy, 6, 'a tap on the new card within 400 ms is ignored'); assert(y.T.card === shown && y.T.card.settle, 'the card stays');
    y.get('advKey1').onclick(); s.energy = 3; wait(); press(); y.get('advKey0').onclick(); assert.equal(s.energy, 1); assert.equal(J(y.T.card.keys.map(k => k[0])), J(['完成']), 'no energy for another one: Done alone'); y.get('advKey0').onclick(); assert(!y.T.card); }
  // The double tap on the paying key: the second tap lands on the result card and does nothing within 400 ms.
  { s.bestTimes = { [key(0, 0)]: 50 }; s.bestGrades = { [key(0, 0)]: 'A' }; pick(0, 0); s.energy = 12; wait(); press(); const tap = () => y.get('advKey0').onclick();
    tap(); const done = y.T.card; assert.equal(s.energy, 10); tap(); assert.equal(s.energy, 10, 'no second payment'); assert(y.T.card === done, 'and the card stays'); y.get('advKey1').onclick(); }
  // One energy is refused, with nothing paid. Two is enough, and the picker then holds only one.
  { s.bestTimes = { [key(0, 0)]: 50 }; s.bestGrades = { [key(0, 0)]: 'SSS' }; pick(0, 0); s.energy = 1; const was = still(), vault = total(), gold = s.gold, bag = (a.equipBag || []).length; wait(); press();
    assert(!y.T.card && toastOf().includes('需 2') && s.energy === 1 && total() === vault && s.gold === gold && (a.equipBag || []).length === bag && still() === was, 'refused: ' + toastOf());
    s.energy = 3; wait(); press(); y.get('sweepMore0').onclick(); assert.equal(y.get('sweepCnt0').textContent, '1', 'three energy pay one'); y.get('advKey0').onclick(); assert.equal(s.energy, 1); assert(y.T.card); assert.equal(y.T.card.keys.length, 1); y.get('advKey0').onclick(); assert(!y.T.card); }
  // Multi-boss batch quick-win in one screen: select multiple bosses with different difficulties & run counts, switch difficulty, verify exact combined rewards & repeat ("再速战").
  { s.bestTimes = { [key(0, 0)]: 50, [key(0, 1)]: 50, [key(2, 0)]: 50, [key(2, 2)]: 50 };
    s.bestGrades = { [key(0, 0)]: 'A', [key(0, 1)]: 'SS', [key(2, 0)]: 'S', [key(2, 2)]: 'SSS' };
    pick(4, 0);   // viewing a locked boss (boss5), while boss1 and boss3 are open
    assert(!shut() && note().includes('另有 2 位首领可速战'), 'locked boss still allows opening batch picker');
    s.energy = 20; a.equipBag = []; a.newGear = [];
    wait(); press();
    assert(y.T.card && y.T.card.title === '批量速战', 'opens batch picker from locked boss');
    assert.equal(y.get('sweepCnt0').textContent, '1', 'first open boss seeded with 1 run');
    assert.equal(y.get('sweepCnt2').textContent, '0');
    assert(y.get('sweepGradeTxt0').textContent.includes('普通 · SS'), 'defaults to highest open grade');
    // Switch boss 0 from 普通·SS to 简单·A, add 1 more run (total 2), and add 2 runs on boss 2 (困难·SSS).
    y.get('sweepGrade0').onclick();
    assert(y.get('sweepGradeTxt0').textContent.includes('简单 · A'), 'cycled to easy grade');
    y.get('sweepMore0').onclick();
    y.get('sweepMore2').onclick();
    y.get('sweepMore2').onclick();
    assert.equal(y.get('sweepCnt0').textContent, '2');
    assert.equal(y.get('sweepCnt2').textContent, '2');
    assert(y.get('sweepSum').textContent.includes('共 4 次（2 位首领）'), y.get('sweepSum').textContent);
    const p0 = A.sweepPay(lv, at(0, 0), 'A', 2), p2 = A.sweepPay(lv, at(2, 2), 'SSS', 2);
    const had = { gold: s.gold, bxp: a.bxp || 0, xp: s.exploreXp }, vault0 = { ...s.vault };
    wait(); y.rnd(0); y.get('advKey0').onclick(); y.rnd(null);
    assert.equal(s.energy, 12, '4 runs * 2 energy = 8 energy spent');
    assert(y.T.card.settle && y.T.card.title === '速战完成');
    assert(y.T.card.text.includes('sweep-done-chip') && y.T.card.text.includes('熔炉巨像 · 简单 · A ×2') && y.T.card.text.includes('裂隙魔花 · 困难 · SSS ×2'), 'settlement lists all bosses');
    assert.equal(s.gold - had.gold, p0.gold + p2.gold);
    assert.equal((a.bxp || 0) - had.bxp, p0.battle + p2.battle);
    assert.equal(s.exploreXp - had.xp, p0.explore + p2.explore);
    assert.equal(a.equipBag.length, p0.gear + p2.gear);
    // Repeat exact batch via 再速战.
    assert(y.T.card.keys[0][0].includes('再速战') && y.T.card.keys[0][0].includes('>8</em>'));
    wait(); y.rnd(0); y.get('advKey0').onclick(); y.rnd(null);
    assert.equal(s.energy, 4, 'repeated batch spends another 8 energy');
    assert.equal(a.equipBag.length, 2 * (p0.gear + p2.gear));
    y.get('advKey0').onclick();
    // 全部 +1 and 清空 respect energy cap (4 energy = 2 runs max).
    wait(); press();
    y.get('sweepClear').onclick();
    assert.equal(y.get('sweepCnt0').textContent, '0');
    y.get('sweepAllPlus').onclick();
    assert.equal(y.get('sweepCnt0').textContent, '1');
    assert.equal(y.get('sweepCnt2').textContent, '1');
    assert(y.get('sweepMore0').disabled && y.get('sweepAllPlus').disabled, 'capped at 2 runs for 4 energy');
    y.get('advKey1').onclick();
  }
  // A full store: 99 pieces, made ones counted and worn ones not. What finds no place waits, the best of a haul goes in first, nothing is taken apart.
  { const C = v => JSON.parse(JSON.stringify(v)), bag = (n, tier = 1) => Array.from({ length: n }, () => D.rollRandomEquip(1, tier, tier)), boss = at(0, 0), T = y.g.adventure.test, plain = () => y.T.card.text.replace(/<[^>]*>/g, '');
    s.bestTimes = { [key(0, 0)]: 50 }; s.bestGrades = { [key(0, 0)]: 'SSS' }; pick(0, 0); s.energy = 40; a.gearInv = { iron_shovel: 9 }; a.equipBag = bag(80); a.gearWait = []; a.locked = []; a.newGear = []; a.presets = [];
    a.equip = { [a.equipBag[0].slot]: a.equipBag[0].uid }; assert.equal(T.gearCount(), 88);
    wait(); press(); for (let k = 1; k < 4; k++) y.get('sweepMore0').onclick(); wait(); const parts = a.equipBag.map(e => e.uid);
    const origRoll = D.rollRandomEquip; let uidSeq = 0; D.rollRandomEquip = (...args) => ({ ...origRoll(...args), uid: 'eq_wait_' + (++uidSeq) });
    y.rnd(0); y.get('advKey0').onclick(); y.rnd(null); D.rollRandomEquip = origRoll;
    assert.equal(T.gearCount(), 99); assert.equal(a.gearWait.length, 13, '24 fell, 11 found a place'); assert(parts.every(u => a.equipBag.some(e => e.uid === u)), 'nothing held is taken apart'); assert(a.gearWait.every(e => !a.newGear.includes(e.uid)));
    assert(plain().includes('有 13 件先放在「待整理」') && y.T.card.keys[0][0] === '去整理' && !y.T.card.keys.some(k => String(k[0]).includes('再速战')));
    assert.deepEqual(J(A.normalize(C(a)).gearWait), J(a.gearWait), 'they are in the save'); assert.equal(A.normalize({ ...C(a), gearWait: [C(a.equipBag[3]), null, 7, { uid: 'x', baseId: 'gone' }] }).gearWait.length, 0, 'no copies, nothing broken');
    y.get('advKey1').onclick();
    // Until it is tidied: no boss and no quick win, but practice. Crafting is off too and takes nothing.
    { const e = s.energy, n = a.gearWait.length; wait(); press(); assert(!y.T.card && s.energy === e, 'no quick win'); y.get('raidGo').onclick(); assert(!y.g.adventure.busy() && s.energy === e, 'no boss'); assert.equal(a.gearWait.length, n); assert.equal(y.g.adventure.todo().wait, 13); }
    { const v = { ...s.vault }, it = D.EQUIP_ITEMS.iron_shovel; for (const [m, n] of Object.entries(it.craftCost.items)) s.vault[m] = 99 + n; s.gold += 1e5; const was = J([s.vault, s.gold, a.gearInv]); assert.equal(T.craftEquip('iron_shovel'), false); assert.deepEqual(J([s.vault, s.gold, a.gearInv]), was); s.vault = v; }
    const [w0, w1] = a.gearWait.map(e => e.uid); assert.equal(T.equipItem(w0), false, 'what waits cannot be worn');
    assert(T.salvageGear([[w1, 1]])); assert.equal(a.gearWait.length, 12); assert.equal(T.gearCount(), 99, 'one that waits is taken apart, none of the held ones');
    const at0 = a.gearWait[0].uid; T.salvageGear([[a.equipBag[5].uid, 1]]); assert(a.equipBag.some(e => e.uid === at0) && a.newGear.includes(at0) && a.gearWait.length === 11 && T.gearCount() === 99, 'one goes, the first in the line comes in');
    T.salvageGear([['iron_shovel', 9]]); assert.equal(a.gearWait.length, 2); T.salvageGear(T.spareGear().slice(0, 5)); assert.equal(a.gearWait.length, 0); assert.equal(T.gearCount(), 96); assert.equal(y.g.adventure.todo().wait, 0);
    // The weekly prize, and taking a piece off, lose nothing either.
    a.equipBag.push(...bag(3)); assert(y.g.adventure.giveGear(bag(1)[0]).includes('待整理') && a.gearWait.length === 1); const on = Object.keys(a.equip)[0]; T.unequipSlot(on); assert(T.gearCount() === 100 && a.gearWait.length === 1); assert(a.equipBag.length === 100);
    a.equipBag = []; a.gearWait = []; a.gearInv = {}; a.equip = {}; }
  // The bulk keys keep to the filters, and locked and preset pieces cannot be ticked.
  { const T = y.g.adventure.test, box = y.get('tabTrip'), draw = view => { y.g.adventure.renderEquip(box, 'store'); Object.assign(T.storeView, view); y.g.adventure.renderEquip(box, 'store', true); return box.innerHTML; }, p = (uid, tier) => ({ ...D.rollRandomEquip(1, tier, tier), uid });
    a.equipBag = [p('eq_1', 1), p('eq_2', 1), p('eq_3', 4), p('eq_4', 1)]; a.locked = ['eq_4'];
    assert(draw({}).includes('一键拆解 3 件') && draw({ tier: '1' }).includes('拆解筛出的 2 件')); y.get('btnMany').onclick(); assert(box.innerHTML.includes('已选 0 件')); y.get('btnManyAll').onclick(); assert(box.innerHTML.includes('已选 2 件') && box.innerHTML.includes('全不选'));
    assert(!draw({}).includes('已选'), 'a page opened again starts without'); a.equipBag = []; a.locked = []; }
  // Killed at any moment: every write holds either nothing of it, or all of it paid and received.
  { const state = () => JSON.parse(db[SAVE]), snap = sv => ({ energy: sv.energy, mat: [sv.vault || {}, sv.adv.loot || {}].flatMap(Object.entries).reduce((n, [id, v]) => n + v / (D.ITEMS[id] ? D.yieldOf(id, at(0, 0).yield) : 1), 0), gold: sv.gold + (sv.adv.gold || 0), bag: (sv.adv.equipBag || []).length + (sv.adv.gearWait || []).length, bxp: sv.adv.bxp || 0, xp: sv.exploreXp });
    for (const bag of [0, 95]) {
      const boss = at(0, 0), n = 5, r = 'SSS'; s.bestTimes = { [key(0, 0)]: 50 }; s.bestGrades = { [key(0, 0)]: r }; pick(0, 0); s.energy = 30; a.equipBag = Array.from({ length: bag }, () => D.rollRandomEquip(1, 1, 1)); a.gearWait = []; a.locked = []; wait(); press(); for (let k = 1; k < n; k++) y.get('sweepMore0').onclick(); wait(); y.g.saveState();
      const before = snap(state()), pay = A.sweepPay(lv, boss, r, n); writes.length = 0;
      const origRoll = D.rollRandomEquip; let uidSeq = 0; D.rollRandomEquip = (...args) => ({ ...origRoll(...args), uid: 'eq_atom_' + (++uidSeq) });
      y.rnd(0); y.get('advKey0').onclick(); y.rnd(null); D.rollRandomEquip = origRoll;
      const saves = writes.filter(([k]) => k === SAVE).map(([, v]) => snap(JSON.parse(v)));
      assert(saves.length >= 1, 'it saves'); let paid = 0;
      for (const sv of saves) {
        if (J(sv) === J(before)) continue;
        paid++; assert.equal(sv.energy, before.energy - 2 * n, 'paid: energy'); assert(sv.gold - before.gold === pay.gold && sv.bxp - before.bxp === pay.battle && sv.xp - before.xp === pay.explore, 'paid: gold and experience'); assert(sv.mat - before.mat >= pay.count, 'received: materials'); assert(sv.mat - before.mat === pay.count, 'nothing is taken apart'); assert.equal(sv.bag, before.bag + pay.gear, 'received: the gear, held or waiting');
      }
      assert(paid >= 1 && J(saves[0]) !== J(before), 'the first save already holds all of it'); a.locked = []; y.get('advKey1').onclick();
    } }
  // The weekly rule: per boss and difficulty, a win by hand in the current week (the weekly event's week) is also needed. Practice and quick wins do not count.
  { const WEEK = 7 * 864e5, rated = (i, g, r = 'A') => { s.bestTimes = { [key(i, g)]: 50 }; s.bestGrades = { [key(i, g)]: r }; };
    const was0 = now;
    // The same week as the event's, whatever the device's time zone: Saturday 12:00 UTC+8 is 04:00 UTC.
    assert.equal(A.weekNow(Date.UTC(2027, 0, 2, 3, 59, 59)) + 1, A.weekNow(Date.UTC(2027, 0, 2, 4, 0, 0))); assert.equal(A.weekNow(Date.UTC(2027, 0, 2, 4, 0, 0)), A.weekNow(Date.UTC(2027, 0, 9, 3, 59, 59)));
    assert.equal(A.sweepHanded({ [key(0, 0)]: 5 }, at(0, 0), 5), true); for (const bad of [4, 6, null, undefined, NaN, '5']) assert.equal(A.sweepHanded({ [key(0, 0)]: 5 }, at(0, 0), bad), false); for (const bad of [undefined, null, [], { [key(0, 0)]: '5' }, { [key(0, 0)]: 4 }, { [key(0, 1)]: 5 }, { [key(1, 0)]: 5 }]) assert.equal(A.sweepHanded(bad, at(0, 0), 5), false);
    // Rated well, but no record of the week (an old save has none): closed, and the card says what is missing. Nothing is made up from old wins.
    rated(0, 0); delete s.handWeek; pick(0, 0, false);
    assert(shut() && note().includes('本周还没亲手打赢') && note().includes('亲手打赢一次，速战就开放') && y.get('raidSweep').innerHTML.startsWith('🔒')); refused('亲手打赢一次');
    for (const week of [thisWeek() - 1, thisWeek() + 1, 'x', null, 1.5]) { s.handWeek = { [key(0, 0)]: week }; pick(0, 0, false); assert(shut(), String(week)); refused('亲手打赢一次'); }
    s.handWeek = { [key(0, 1)]: thisWeek(), [key(1, 0)]: thisWeek() }; pick(0, 0, false); assert(shut(), 'another difficulty or boss does not count'); refused('亲手打赢一次');
    s.handWeek = { [key(0, 0)]: thisWeek() }; pick(0, 0, false); assert(!shut() && note().includes('最高评级 A'));
    // A low rating opens it too, and pays by that rating.
    rated(0, 0, 'B'); s.handWeek = { [key(0, 0)]: thisWeek() }; pick(0, 0, false); assert(!shut() && note().includes('最高评级 B'));
    // A quick win writes no week. A window opened this week and confirmed in the next is refused at the paying tap, so is a run of several, so is "Again".
    for (const more of [0, 3]) {
      rated(0, 0); s.handWeek = { [key(0, 0)]: thisWeek() }; s.energy = 30; a.equipBag = []; pick(0, 0, false); wait(); press(); assert(y.T.card && y.T.card.title === '批量速战');
      for (let k = 0; k < more; k++) y.get('sweepMore0').onclick();
      const week = J(s.handWeek), energy = s.energy, vault = total(), gold = s.gold, same = still(); now += WEEK; y.get('toast').textContent = ''; y.get('advKey0').onclick();
      assert.equal(s.energy, energy, 'no energy'); assert.equal(total(), vault); assert.equal(s.gold, gold); assert.equal(still(), same); assert(!y.T.card || y.T.card.title !== '速战完成'); assert(toastOf().includes('亲手打赢一次'), toastOf()); assert.equal(J(s.handWeek), week);
      now = was0; wait();
    }
    { rated(0, 0); s.handWeek = { [key(0, 0)]: thisWeek() }; s.energy = 30; a.equipBag = []; pick(0, 0, false); wait(); press(); wait(); y.get('advKey0').onclick(); assert(y.T.card.title === '速战完成');
      const week = J(s.handWeek), energy = s.energy; assert.equal(week, J({ [key(0, 0)]: thisWeek() }), 'a quick win writes no week'); now += WEEK; wait(); y.get('toast').textContent = ''; y.get('advKey0').onclick();
      assert.equal(s.energy, energy, 'again: the week is checked once more'); assert(!y.T.card || y.T.card.title !== '速战完成'); assert(toastOf().includes('亲手打赢一次')); now = was0; wait(); }
    // The week after: closed until its first win by hand; then open again.
    rated(0, 0); s.handWeek = { [key(0, 0)]: thisWeek() }; now += WEEK; pick(0, 0, false); assert(shut() && note().includes('本周还没亲手打赢')); s.handWeek[key(0, 0)] = thisWeek(); pick(0, 0, false); assert(!shut()); now = was0; wait();
    // A save: no week is made up from old wins, and broken values go.
    { y.g.saveState(); const sv = JSON.parse(db[SAVE]); delete sv.handWeek; sv.bestGrades = { [key(0, 0)]: 'SSS' }; sv.bestTimes = { [key(0, 0)]: 50 }; const old = boot({ [SAVE]: JSON.stringify(sv) });
      assert.equal(J(old.g.state.handWeek), '{}'); old.g.mode('hub'); old.adv.raid = 0; old.adv.raidGrade = 0; old.g.mode('hub'); assert(old.get('raidSweep').cls.has('shut'), 'old save: closed');
      sv.handWeek = { [key(0, 0)]: thisWeek(), [key(0, 1)]: 'x', [key(0, 2)]: 2.5, [key(0, 3)]: null }; assert.equal(J(boot({ [SAVE]: JSON.stringify(sv) }).g.state.handWeek), J({ [key(0, 0)]: thisWeek() }));
      sv.handWeek = [1, 2]; assert.equal(J(boot({ [SAVE]: JSON.stringify(sv) }).g.state.handWeek), '{}'); }
  }
  // Not during a fight, and not with a card open.
  { pick(0, 0); s.energy = 12; y.get('raidTry').onclick(); assert(y.g.adventure.busy()); y.get('raidSweep').onclick(); assert.equal(s.energy, 12); y.get('btnPause').onclick(); y.get('pauseQuit').onclick(); y.get('pauseQuit').onclick(); assert(!y.g.adventure.busy()); }
}
console.log('Quick win passed: open by rating and difficulty, two energy, two fights of materials, gold and gear pieces, one of experience, no records, double tap, one energy refused');
// The ruin keeps the level of the rift it was found through: its rings, its beasts and its finds follow it.
{
  const y = boot(), a = y.adv, s = y.g.state; y.g.mode('hub'); s.exploreLv = 3; a.route = null; delete a.route;
  // Found in a cruise, the ruin never shows the Explore page: not behind a card, not after another page, not after a lost fight.
  s.cruiseActive = true; a.route = { events: ['duel', 'fish'], index: 0, foe: 0, level: 5 }; y.g.adventure.startRuinRoute(5);
  assert(y.get('missions').hidden && y.get('advView').cls.has('cruise-ruin'), 'no Explore page behind the card');
  y.g.mode('farm'); y.g.mode('hub'); assert(y.get('missions').hidden, 'nor after another page');
  y.get('advKey1').onclick(); assert.equal(y.get('arView').style.display, 'flex'); y.g.mode('hub'); assert(!y.get('missions').hidden && !y.get('advView').cls.has('cruise-ruin'), 'the Explore page itself is as before');
  a.route = { events: ['duel', 'fish'], index: 0, foe: 0, level: 5 }; a.sta = 100; y.get('expedition').onclick(); y.g.adventure.startRuinRoute(5); y.get('advKey0').onclick(); assert(y.get('missions').hidden);
  y.g.target.battle.guard = 0; y.g.target.battle.lives = 1; for (let n = 0; n < 4000 && y.g.adventure.busy(); n++) { y.g.press(false); y.run(5); }
  assert(y.get('advCard').innerHTML.includes('打输了') && y.get('missions').hidden, 'nor behind a lost fight'); y.get('advKey0').onclick(); assert.equal(y.get('arView').style.display, 'flex', 'a lost ruin goes back to the scan'); y.g.mode('hub');
  s.cruiseActive = false; delete a.route;
  y.g.adventure.startRuinRoute(5); assert(!y.get('missions').hidden); assert.equal(a.route.level, 5); assert(y.get('advCard').innerHTML.includes('Lv.5') && /难度 \d+\/10/.test(y.get('advCard').innerHTML));
  // A fight in a ruin says what a defeat takes. Leaving the ruin in a cruise goes back to the scan.
  const low = Object.keys(y.g.D.ITEMS).find(id => y.g.D.ITEMS[id].tier === 1), ruin = events => { a.route = { events, index: 0, foe: 0, level: 5 }; y.g.mode('hub'); y.get('expedition').onclick(); return y.get('advCard').innerHTML; };
  y.get('advKey1').onclick(); assert(!ruin(['duel', 'fish']).includes('打输会丢掉'), 'nothing to lose yet'); y.get('advKey1').onclick();
  a.loot = { [low]: 10 }; assert(ruin(['duel', 'fish']).includes('打输会丢掉约 3 份普通收获')); s.cruiseActive = true; y.get('advKey1').onclick();
  assert.equal(y.get('arView').style.display, 'flex', 'back to the scan'); assert.equal(a.route, undefined); s.cruiseActive = false;
  a.route = { events: ['fish', 'duel', 'gather'], index: 0, foe: 0, level: 5 }; y.g.mode('hub'); y.get('expedition').onclick(); y.get('advKey1').onclick();
  a.route = { events: ['fish', 'duel', 'gather'], index: 0, foe: 0, level: 5 }; y.get('expedition').onclick(); y.get('advKey0').onclick();
  assert.equal(y.g.target.tInfo.arcDeg, y.g.D.jobRing('fish', 5).arcDeg);
  assert.equal(A.normalize({ seed: 5, route: { events: ['fish', 'duel', 'gather'], index: 0, foe: 0, level: 9 } }).route.level, undefined);
  assert.equal(A.normalize({ seed: 5, route: { events: ['fish', 'duel', 'gather'], index: 0, foe: 0 } }).route.index, 0, 'a route from before levels goes on');
}
console.log('One difficulty scale and rift levels passed');
// The skill page names the trigger's multiplier, the share of the attack and the damage it makes now, all read from the rules.
{ const y = boot(); y.g.open?.('trip', 'gear'); const ad = y.g.adventure, a = y.adv, pane = y.get('tabSkills'); a.tree = { torch: 1, counter_parry: 1, dark_dish: 2 }; a.bxp = 0; a.skills = [{ on: 'sharp3', ids: ['dark_dish'] }, ...[1, 2, 3].map(() => ({ on: 'combo3', ids: [] }))];
  ad.renderSkillTree(pane, 'slots'); const html = pane.innerHTML, x = ad.skillInfo('dark_dish', 'sharp3');
  assert(html.includes('×' + y.A.TRIGGERS.sharp3.power + '</em>') && html.includes('触发倍率') && html.includes('×' + x.rank + '</b>') && html.includes('技能倍率') && /class="dealt">≈\d+</.test(html));
  // The tree shows what the next level brings: grown numbers marked, for the bare skill and for the slot it sits in, or a plain word that nothing grows.
  const tree = (id, on) => { a.tree = { ...Object.fromEntries(Object.keys(y.A.TREE).map(k => [k, 1])) }; a.skills[0] = { on, ids: [id] }; return ad.treeNext(id); };
  const dull = [], none = '和现在一样'; for (const id of Object.keys(y.A.TREE)) { const t = tree(id, 'combo3'); assert(t.includes('class="grown"') || t.includes(none), id); if (t.includes(none)) dull.push(id); }
  assert.deepEqual(dull, [], 'every level brings something');
  for (const [id, k] of Object.entries(y.A.SKILLS)) for (const [on, t] of Object.entries(y.A.TRIGGERS)) { const says = [1, 1.25, 1.5].map(lv => k.text(lv * t.power, 2, lv)); assert(says[0] !== says[1] && says[1] !== says[2], id + ' on ' + on + ': each level shows'); }
  { const at = (id, lv) => { const b = y.A.battle(1e6, []); b.rng = () => .99; b.cast(id, lv, lv, lv); return b; }; assert.deepEqual([1, 1.25, 1.5].map(lv => at('iron_plate', lv).plate).map(n => +n.toFixed(4)), [.03, .035, .04]);
    assert.deepEqual([1, 1.25, 1.5].map(lv => { const b = at('counter_parry', lv); b.press(false); return b.charge; }), [1.5, 2.5, 3.5]); const hit = lv => { const b = at('overcharge', lv); b.combo = 9; return b.press(true).dealt; }; assert(hit(1) < hit(1.25) && hit(1.25) < hit(1.5)); } assert(tree('torch', 'combo3').includes('<b class="grown">88</b>%') && tree('torch', 'combo3').includes('反应伤害'));
  assert(tree('counter_parry', 'sharp3').includes('第 1 格 ×2') && tree('counter_parry', 'sharp3').includes('<b class="grown">2→3</b>'), 'two and a half presses are three'); }

(async () => { for (const f of later) await f(); console.log(`Adventure: ${later.length} steps with a question passed`); })().catch(e => { console.error(e); process.exit(1); });
