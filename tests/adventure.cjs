// Run from the game root: node tests/adventure.cjs
// Map adventure: endless unique map, daily beasts, food, walking, battles, coming home and saves.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = new Date(2026, 11, 21, 12).getTime();
function boot(db = {}) {
  const els = {}, frames = new Map(); let raf = 0, ms = 0;
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : noop, set: (o, k, v) => (o[k] = v, true) });
  const get = id => { if (els[id]) return els[id]; const cls = new Set(), on = {}; return els[id] = { on, cls, hidden: false, clientWidth: 360, clientHeight: 600, classList: { contains: k => cls.has(k), toggle: (k, v = !cls.has(k)) => { v ? cls.add(k) : cls.delete(k); }, add: k => cls.add(k), remove: k => cls.delete(k) }, style: {}, dataset: {}, innerHTML: '', querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: (k, f) => { on[k] = f; }, appendChild: noop, getContext: () => ctx, getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 600 }) }; };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance: { now: () => ms }, console, Image: class {}, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: f => (frames.set(++raf, f), raf), cancelAnimationFrame: id => frames.delete(id), wall: () => now });
  vm.runInContext('Date.now = () => wall()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { cloudPayload, applyCloudState, saveState, get state() { return state; }, D, adventure, mode: setMainMode, open: openDrawer, press(hit, right = false) { judgeCaptureTap(hit ? capTargetDeg + captureSpan() / 2 : capTargetDeg - 20, right); }, rush: pressCapture, get bonus() {return rightBonus()}, edge(right) { judgeCaptureTap(capTargetDeg+1,right); }, get stop() { return capHoldUntil - performance.now(); }, get cap() { return mode; }, set cap(v) { mode = v; }, get hits() { return capHits; }, get target() { return activeTarget; } };})();');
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

// Lunch boxes are packed at the diner, cost materials and refill stamina.
const near1 = (a, b, why) => assert(Math.abs(a - b) < .6, (why || '') + ' ' + a + ' / ' + b), MIN = 60000;
const s = x.g.state; s.vault = { rotten_beef: 7 }; s.dishes = [{ id: 1, name: '牛肉汤', steps: 1, reqLevel: 1, edibleStars: 3, darkStars: 0, materials: { rotten_beef: 2 } }];
const soup = s.dishes[0]; // A ruin can prepend a new recipe later.
x.g.mode('map'); assert.equal(x.get('advView').style.display, 'flex'); assert.equal(x.get('restaurantView').style.display, 'none'); assert.equal(x.get('arView').style.display, 'none'); x.run(3);
x.g.open('trip'); assert(x.get('tabTrip').innerHTML.includes('食材够 3 份')); x.T.packBox(soup); x.T.packBox(soup); assert.equal(s.vault.rotten_beef, 3); assert.equal(x.adv.bento.length, 2);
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
const food = x.adv.sta, before = s.gold; x.T.tap(3, 0); assert(x.T.card.title.includes('裂齿兽')); near1(x.adv.sta, food, 'touching is free');
x.get('advKey0').onclick(); assert(x.box.includes('出手')); near1(x.adv.sta, food - 12, 'a fight tires'); assert(x.g.adventure.busy()); x.get('btnModeAR').onclick(); assert.equal(x.get('arView').style.display, 'none', 'cannot leave for AR during a battle');
x.get('btnGoHome').onclick(); assert.equal(x.adv.x, 2); x.get('btnCamp').onclick(); assert(!x.adv.camp.up); for (let i = 0; i < 6 && x.g.cap === 'capture'; i++) { x.g.press(false); x.run(5); }
assert(x.T.card.title.includes('打输了')); assert.equal(x.box, ''); assert.equal(x.adv.loot.rotten_beef, 7); assert.equal(x.adv.loot[gold], 4); assert.deepEqual([x.adv.x, x.adv.y], [1, 0]); assert.equal(x.T.thingAt(3, 0).kind, 'beast', 'the beast stays'); assert.equal(s.gold, before); assert.equal(s.vault.rotten_beef, 3, 'warehouse is safe');
x.get('advKey0').onclick(); x.T.tap(2, 0); x.run(12); x.T.tap(3, 0); const had = Object.values(x.adv.loot).reduce((a, b) => a + b); x.fight(true);
assert(x.T.card.title.includes('打赢了')); const got = Object.values(x.adv.loot).reduce((a, b) => a + b) - had; assert(got >= 1 && got <= 3); assert.equal(x.T.thingAt(3, 0), null); x.get('advKey0').onclick();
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
x.adv.gold = 30; const vault = s.vault.rotten_beef || 0, beef = x.adv.loot.rotten_beef || 0, purse = s.gold; assert(beef > 0); x.T.pitch(); assert(x.adv.camp.up); assert.equal(s.vault.rotten_beef, vault + beef); assert.equal(s.gold, purse + 30); assert.equal(Object.keys(x.adv.loot).length, 0); x.T.card.keys[0][1]();
set({}); now += 30 * MIN; near1(x.T.stamina(), 50, 'camp'); x.T.travel(0, 0); near1(x.adv.sta, 50); assert(x.adv.camp.up); x.get('btnGoHome').onclick(); assert.deepEqual([x.adv.x, x.adv.y], [2, 0]);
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
{ const S = (list, hits = 9) => A.battle(hits, list.map(([id, on]) => ({ id, on }))), go = (b, keys) => [...keys].map(k => b.press(k !== 'x', k === 's'));
  let b = S([]); go(b, 'hs'); assert.equal(b.max - b.hp, 25); b = S([['torch', 'combo3']]); assert.equal(go(b, 'hhxhhh').map(r => r.fired.length).join(''), '000001'); assert.equal(b.max - b.hp, 70); assert.equal(b.lives, 2);
  b = S([['torch', 'sharp2']]); assert.equal(go(b, 'shssss').map(r => r.fired.length).join(''), '000101');
  b = S([['hands', 'combo3']]); go(b, 'xhhh'); assert.equal(b.lives, 3); b = S([['iron_plate', 'combo3']]); assert(go(b, 'hhhx')[3].saved); assert.equal(b.lives, 3); go(b, 'x'); assert.equal(b.lives, 2);
  b = S([['freezer', 'combo3'], ['smoker', 'combo3'], ['mortar', 'combo3']]); assert.deepEqual([b.speed(), b.arc(), b.core()], [1, 1, .4]); go(b, 'hhh'); assert(b.speed() < 1 && b.arc() > 1 && b.core() > .4); go(b, 'xhxh'); assert.deepEqual([b.speed(), b.arc()], [1, 1]);
  for (const [id, k] of Object.entries(A.SKILLS)) { assert(x.g.D.UTENSILS.some(u => u.id === id), id); assert(k.text(1) && k.text(2.7)); for (const on of Object.keys(A.TRIGGERS)) { b = S([[id, on]], 2); go(b, 'ssssssssss'); assert.equal(b.hp, 0); } } }
// Loadout: only owned tools, changed at the diner or the camp, one skill once, third slot with technology.
{ const y = boot(), a = y.adv; y.g.mode('map'); y.run(2); assert.equal(y.T.loadout().map(k => k.id).join(), 'torch,hands'); y.T.setSkill(0, 'quantum', 'combo3'); assert.equal(a.skills[0].id, 'torch'); y.g.state.unlockedUtensils.push('quantum');
  y.T.setSkill(0, 'quantum', 'sharp2'); assert.equal(a.skills[0].id, 'torch', 'a tool alone is not enough: the skill must be learned on the tree'); a.tree.quantum = 1;
  y.T.setSkill(0, 'quantum', 'sharp2'); y.T.setSkill(1, 'quantum', 'combo3'); assert.equal(JSON.stringify(a.skills.map(k => k?.id ?? 0)), '["hands","quantum",0]'); y.T.setSkill(2, 'torch', 'combo3'); assert.equal(a.skills[2], null); a.camp.lv = 3; y.T.setSkill(2, 'torch', 'combo3'); assert.equal(y.T.loadout().length, 3);
  y.g.open('trip'); const html = y.get('tabTrip').innerHTML; assert(html.includes('裂隙斩') && html.includes('（需要旧时代冰柜）') && html.includes('连续精准 3 次')); y.get('drawer').cls.delete('open'); a.x = 9; y.T.setSkill(0, '', ''); assert(a.skills[0]); a.x = 0; y.T.setSkill(0, '', ''); assert.equal(a.skills[0], null);
  const n = A.normalize({ ...JSON.parse(JSON.stringify(a)), skills: [{ id: 'gone', on: 'combo3' }, { id: 'torch', on: 'x' }] }); assert.equal(n.skills.filter(Boolean).length, 0); delete n.skills; assert.equal(A.normalize(n).skills[0].id, 'torch', 'older saves start with two skills');
  // On screen: a skill set off by precise presses, shown with the foe's health.
  Object.assign(a, { x: 1, y: 0, sta: 100, skills: [{ id: 'torch', on: 'sharp2' }, null, null] }); y.T.w.thing = (i, j) => i === 2 && !j ? { kind: 'beast', foe: 7 } : null; y.T.tap(2, 0); assert(y.T.card.text.includes('生命')); y.get('advKey0').onclick(); assert(y.box.includes('capSkills')); y.g.press(true); y.run(15); y.g.press(true); const b = y.g.target.battle; assert.equal(b.max - b.hp, 62); assert(y.get('capSkills').innerHTML.includes('fired')); }
// Skill tree: the skill above first, then the tool, then points; ranks add power; old saves keep what they could use.
{ const y = boot(), a = y.adv, T = y.T; y.g.mode('map'); y.run(2);
  assert.equal(JSON.stringify(a.tree), '{"torch":1,"hands":1}'); assert.equal(A.pointsLeft(a), 0);
  assert(T.blocked('mortar').includes('烟雾扰敌'), 'a skill opens below the one above it');
  assert(T.blocked('boil_pot').includes('需要厨具'));
  y.g.state.unlockedUtensils.push('boil_pot'); assert(T.blocked('boil_pot').includes('技能点不够'));
  a.bxp = 9; assert.equal(A.pointsLeft(a), 1); assert.equal(T.learn('boil_pot'), false, 'row 2 costs 2 points');
  a.bxp = 10; assert(T.learn('boil_pot')); assert.equal(a.tree.boil_pot, 1); assert.equal(A.pointsLeft(a), 0);
  a.bxp = 10 + 5 * 2; assert(T.learn('torch')); assert(T.learn('torch')); assert.equal(a.tree.torch, 3); assert.equal(T.blocked('torch'), '已满级'); assert.equal(T.learn('torch'), false);
  assert.equal(T.loadout().find(k => k.id === 'torch').rank, 3);
  const hit3 = rank => { const b = A.battle(9, [{ id: 'torch', on: 'combo3', rank }]); [0, 1, 2].forEach(() => b.press(true, false)); return b.max - b.hp; };
  assert.equal(hit3(3) - hit3(1), 10, 'rank 3 torch: 20 x 1.5 = 30 damage instead of 20');
  y.g.open('trip'); const html = y.get('tabTrip').innerHTML; assert(html.includes('skill-tree') && html.includes('data-node="quantum"') && html.includes('技能树'));
  const old = A.grow(A.normalize({ seed: 7, skills: [] }), ['torch', 'hands', 'mortar']);
  assert.equal(JSON.stringify(old.tree), '{"torch":1,"hands":1,"mortar":1,"smoker":1}'); assert.equal(A.pointsLeft(old), 0, 'what an old save could use is free');
  const kept = A.grow(A.normalize(JSON.parse(JSON.stringify(old))), []); assert.equal(JSON.stringify(kept.tree), JSON.stringify(old.tree), 'loading twice changes nothing');
  // Field gear counts in map battles: the weapon adds damage, the armour starts with saved misses.
  const g = A.battle(9, [], { weapon: 2, armor: 3 }); g.press(true, false); assert.equal(g.max - g.hp, 16); assert.equal(g.guard, 2); g.press(false); assert.equal(g.lives, 3); }
// A tap on the upper part of a tall thing means that thing; open ground stays open ground.
{ const y = boot(); y.g.mode('map'); y.run(2); y.T.w.thing = (i, j) => !i && !j ? { kind: 'home' } : null; Object.assign(y.adv, { x: 0, y: 1 }); const at = (i, j) => y.T.pickCell(i, j).join(); assert.equal(at(.5, -.2), '0,0'); assert.equal(at(.5, -.7), '0,-1'); assert.equal(at(2.5, .5), '2,0');
  y.adv.y = 2; y.T.pitch(); y.get('advKey0').onclick(); y.T.tap(0, 2); assert(y.T.card.title.startsWith('营地')); }
// Old and broken saves.
for (const bad of [undefined, null, {}, { seed: 'x' }, { seed: 5, x: 'a', done: 3, trip: { steps: null } }]) { const n = A.normalize(bad); assert(Number.isInteger(n.seed) && n.x === 0 && n.trip === undefined && n.camp.lv === 1 && typeof n.done === 'object'); }
const old = JSON.parse(x.db.rift_bistro_v7); delete old.adv; const up = boot({ rift_bistro_v7: JSON.stringify(old) }); assert(Number.isInteger(up.adv.seed)); up.g.mode('map'); up.run(3);
// Every beast on every level stays inside playable ring limits.
const sizes = []; for (const foe of A.FOES) for (let l = 1; l <= 5; l++) { const r = x.T.ringFor(foe, l); sizes.push(r.arcDeg / (r.speed * 115)); assert(r.hits >= 2 && r.hits <= 8); } const least = Math.min(...sizes); assert(least >= .07, 'shortest window ' + least);
assert.equal(A.FOES.length, 8);
console.log('Adventure passed: shortest hit window', Math.round(least * 1000), 'ms · 100k-step map', Math.round(packedMap.length / 1024), 'KB');

// The live dock launches encounters without starting map movement or opening the camera.
{
  const y = boot(), click = id => y.get(id).onclick(), a = y.adv, stock = y.g.state.vault;
  a.x = 12; a.y = 4; a.prev = { x: 11, y: 4 }; a.loot.blue_corn = 4;
  click('btnModeMap');
  assert.equal(y.get('advCanvas').hidden, true);
  assert.equal(y.get('arView').style.display, 'none');
  assert.equal(a.loot.blue_corn, 4);
  const kinds = new Set();
  for (let i=0; i<300; i++) {
    const r = y.A.rollRoute();
    assert(r.events.length >= 3 && r.events.length <= 5);
    r.events.forEach((id,j) => { kinds.add(id); assert.notEqual(id,r.events[j-1]); });
  }
  assert.equal(kinds.size,5);
  click('raid'); assert(y.g.adventure.busy()); assert(y.g.target.boss);
  const hp0 = y.g.target.battle.hp;
  const side = y.g.bonus; y.g.press(true, side); const hp = y.g.target.battle.hp;
  assert.equal(hp0-hp,20);
  y.g.press(true); assert.equal(y.g.target.battle.hp, hp);
  click('btnFarm'); y.run(10); assert.equal(y.g.target.battle.hp, hp);
  click('btnModeMap'); y.run(2);
  const second = !side, secondHit = y.g.bonus === second ? 15 : 10;
  y.g.edge(second); assert.equal(y.g.target.battle.hp,hp-secondHit); y.run(2);
  const thirdHit = y.g.bonus === side ? 15 : 10;
  y.g.edge(side); assert.equal(y.g.target.battle.hp,hp-secondHit-thirdHit-12-20, 'alternation and torch stack'); y.run(2);
  const fourth = y.g.target.battle.hp;
  y.g.edge(!y.g.bonus); assert.equal(y.g.target.battle.hp,fourth-10,'opposite hand still hits'); y.run(2);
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
      assert.equal(battle.hp,Math.max(0,prev-60));
      breaks++; y.run(58);
    } else { y.g.press(true); assert(y.g.stop <= 80); y.run(2); }
  }
  assert.equal(stages.size,3); assert(breaks>=3);
  assert(!y.g.adventure.busy()); assert(a.bxp >= 5);
  assert.deepEqual([a.x, a.y, Object.keys(a.done).length], [12, 4, 0]);
  click('advKey0'); click('raid');
  for (let i = 0; i < 6; i++) { y.g.press(false); y.run(3); }
  assert.equal(a.x, 12); assert(!y.g.adventure.busy()); click('advKey0');
  const before = a.sta;
  a.route = { events: ['pickLock','fish','gather','duel','search'], index: 0, foe: 0 };
  click('expedition'); click('advKey0');
  for (let i = 0; i < 3; i++) { y.g.press(false); y.run(3); }
  assert(a.sta >= before); click('advKey0');
  for (const [id, hits] of [['pickLock',3],['fish',2],['gather',1],['duel',12],['search',2]]) {
    if (id !== 'pickLock') { click('advKey0'); click('advKey0'); }
    assert.equal(!!y.g.target.arena,id === 'duel');
    for(let i=0;i<hits && !y.g.target.rush;i++){ assert(y.g.adventure.busy()); y.g.press(true); y.run(3); }
    assert(y.g.target.rush);
    for(let j=0;j<6;j++) y.g.rush();
    y.run(48); assert(!y.g.adventure.busy());
    if (id === 'fish') assert.equal(boot(y.db).adv.route.index,2);
  }
  assert.equal(a.route,undefined); click('advKey1');
  assert(a.loot.scrap_wire >= 1);
  click('btnGoHome'); assert.equal(Object.keys(a.loot).length, 0);
  const wire = stock.scrap_wire;
  click('btnGoHome'); assert.equal(stock.scrap_wire, wire);
  click('btnCamp'); assert(a.camp.up); click('advKey0');
  click('btnFarm'); const corn = stock.blue_corn || 0, eels = stock.neon_eel || 0;
  const collect = y.get('plot0').onclick;
  collect(); collect(); assert.equal(stock.blue_corn, corn + 2);
  click('grow-blue_corn'); collect(); assert.equal(stock.blue_corn, corn + 2);
  click('plot1'); click('grow-neon_eel'); assert.equal(stock.blue_corn, corn + 1);
  click('plot2'); click('grow-deer_mushroom'); assert.equal(stock.scrap_wire, wire - 1);
  now += 16 * 60000;
  const z = boot(y.db); z.get('btnFarm').onclick(); z.get('plot1').onclick();
  assert.equal(z.g.state.vault.neon_eel, eels + 2);
  assert.equal(z.g.state.farm[1].end, 0);
  console.log('Direct battles, stop time, jobs, camp, harvest, feeding, repairs and offline saves passed');
}
