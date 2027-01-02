// Run from the game root: node tests/scene.cjs
// Real game loop and real renderer against a recording canvas.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8');
for (const [, file] of sw.matchAll(/'\.\/((?:art\/)?[^'?]+\.[a-z]+)(?:\?[^']*)?'/g)) assert(fs.existsSync(file), 'missing ' + file);
for (const f of fs.readdirSync('art')) if (f !== 'story') assert(sw.includes('./art/' + f), f + ' is not cached offline');   // art/story: precached in sw.js and checked by tests/art.py

// Map the actual drawing coordinate back through the canvas transform at both edges.
{
  const source = fs.readFileSync('iso-scene.js','utf8');
  const fn = source.slice(source.indexOf('function bubbleCenter('),source.indexOf('function atLabel('));
  for (const k of [1,.75,.5,.25]) for (const x of [10,390]) {
    const cx = vm.runInNewContext(fn+';bubbleCenter(x,100)',{x,view:[0,400],labelScale:()=>k,clamp:(v,l,h)=>Math.min(h,Math.max(l,v))});
    const center = x + (cx-x)*k;
    assert(center >= 106*k-1e-8 && center <= 400-106*k+1e-8);
  }
}
function boot(save, pixelCanvas, more = {}) {
  const els = {}, calls = [], said = [], timers = [], db = { ...more.db, ...(save ? { rift_bistro_v7: JSON.stringify(save) } : {}) };
  const labelSizes = [], scales = []; let scale = 1;
  let raf = null, ms = 0, at = null, tf = null;
  const finite = (k, a) => a.forEach(v => { if (typeof v === 'number') assert(Number.isFinite(v), k + ' got ' + v); });
  const ctx = new Proxy({}, {
    get: (t, k) => k in t ? t[k] : (...a) => {
      finite(String(k), a);
      if (k === 'save') scales.push(scale);
      if (k === 'restore' && scales.length) scale = scales.pop();
      if (k === 'setTransform') scale = a[0];
      if (k === 'scale') scale *= a[0];
      if (k === 'fillText' && a[0] === '+999') labelSizes.push(scale);
      if (k === 'translate') at = a;
      if (k === 'setTransform') tf = a;
      if (k === 'fillText') said.push(a[0]);
      if (k === 'drawImage') { calls.push([a[0].file, ...a.slice(1)]); calls.at(-1).at = at; calls.at(-1).m = tf; }
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return { addColorStop: noop };
      if (k === 'measureText') return { width: String(a[0]).length * 25 };
    },
    set: (t, k, v) => (t[k] = v, true)
  });
  const get = id => els[id] ??= {
    classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, clientWidth: 390,
    querySelectorAll: () => [], querySelector: () => ({classList:{add:noop}, focus: noop}), setAttribute: noop, appendChild: noop, removeEventListener: noop, getContext: () => ctx,
    addEventListener(k, f) { (this.on ??= {})[k] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 585 })
  };
  const c = vm.createContext({
    window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console,
    document: { getElementById: get, createElement: tag => pixelCanvas && tag === 'canvas' ? pixelCanvas(get(tag)) : get(tag), querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k], setItem: (k, v) => { db[k] = v; } },
    setTimeout: f => timers.push(f), clearTimeout: n => { delete timers[n - 1]; }, setInterval: noop, requestAnimationFrame: f => { raf = f; return 1; }, cancelAnimationFrame: noop,
    Image: class { get src() { return this.file; } set src(v) { assert(fs.existsSync(v), v); this.file = v.split('/').pop(); this.complete = true; this.naturalWidth = this.naturalHeight = 1; this.onload(); } }
  });
  let skipped = 0, still = 0; c.wall = () => (still || Date.now()) + skipped; vm.runInContext('Date.now = () => wall()', c);
  vm.runInContext('let seed=107; Math.random=()=> (seed=seed*16807%2147483647)/2147483647',c);
  for (const file of more.files || ['data', 'items-extra', 'recipes-ur', 'iso-scene', 'feedback','adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    more.before?.[file]?.(c);
    let src = fs.readFileSync(file + '.js', 'utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, 'globalThis.game = { state, D, window: openDrawer, windows: WINDOWS, tick: stepRestaurantTick, at: () => chefReady && chefStation?.id, where: () => staffPos, plan: methods => kitchenPlan(methods, getLayoutBonuses()), start: startRestaurantView, upgrades: renderRestaurantUpgrades, looks: renderWallLooks, buyWall: buyWallItem, craft: craftFurniture, pieceAt, fits: draftFits, postFree, cashierOk, hold: startDraft, drag: dragDraft, drop: dropDraft, store: storeDraft, undo: undoPlace, deselect, undoes: () => undoList.length, slots: outdoorTiles, ' + (more.expose || '') + 'hand: () => draft, pick: id => { draft = null; buildPick = id; liftSheet(true); renderBuild(); }, tab: id => { buildTab = id; renderBuild(); } };})();');
    vm.runInContext(src, c, { filename: file + '.js' });
  }
  const S = c.window.RIFT_SCENE;
  require('./saves/older.cjs')(c.game.state, c.window.RIFT_DATA);
  return { ...c.game, S, get, calls, said, labelSizes, away(sec) { skipped += sec * 1000; }, freeze(on) { still = on ? Date.now() : 0; }, wait() { timers.splice(0).forEach(f => f?.()); }, async open() { c.game.start(); await S.ready; await null; await null; },
    frames(n) { for (let i = 0; i < n; i++) { ms += 40; calls.length = 0; raf(ms); } },
    run(sec, each) { for (let s = 0; s < sec; s++) { c.game.tick(); for (let i = 0; i < 25; i++) { ms += 40; calls.length = 0; raf(ms); each?.(calls); } } } };
}
const items = calls => calls.filter(x => x[0] === 'furn.png').map(x => x[2] / 240 * 5 + x[1] / 240);
const stock = st => { st.upgrades.decor=6; st.bossSprite = 0; st.open.all = true;   // the build lists are counted with everything open; a level-1 diner shows closed pieces apart (tests/unlocks.cjs)
   // the painted chef, who has his own cooking pose
  st.vault = { cracked_bowl: 6, rotten_beef: 1e6 };
  st.dishes = [{ id: 1, name: 'd', steps: 1, reqLevel: 1, edibleStars: 2, darkStars: 0, materials: { rotten_beef: 1 } }];
  st.menu = { 1: { active: true, price: 40 } };
};

module.exports = boot;
if (require.main === module) (async () => {
  // Tap geometry, and routes that never cross furniture.
  const { px, tileAt, route } = boot().S, COLS = 8, ROWS = 6;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) for (const [u, v] of [[.5, .5], [.05, .05], [.95, .05], [.05, .95], [.95, .95]]) {
    const p = px(x + u, y + v);
    assert.equal(tileAt(p.x, p.y).join(), [x, y].join());
  }
  let seed = 1, free = 0;
  const rnd = n => (seed = seed * 48271 % 2147483647) % n, gap = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]);
  for (let i = 0; i < 3000; i++) {
    const blocked = new Set(Array.from({ length: rnd(20) }, () => rnd(48))), a = [rnd(8), rnd(6)], b = [rnd(8), rnd(6)];
    const way = Array.from(route(a, b, blocked), p => [Math.floor(p.x), Math.floor(p.y)]);
    assert.equal(way.at(-1).join(), b.join());
    if (way[0].join() !== a.join() || way.length === 2 && gap(...way) !== 1) continue;   // fully enclosed
    way.slice(1, -1).forEach(([x, y]) => assert(!blocked.has(y * COLS + x)));
    free++;
  }
  assert(free > 2500);

  // Default save: the diner works end to end and nobody disappears.
  const g = boot(); stock(g.state);
  await g.open();
  let early = 0, dots = 0, bites = 0, cooks = 0, bowls = 0, least = 99, back = 0, left = 0, lifts = 0;
  // Undo the projection. The strips just outside the floor may only be crossed in the middle of the door.
  const doorOnlyAt = (game, cols, rows) => calls => calls.filter(x => x[0] === 'people.png').forEach(x => {
    const o = game.S.px(0, 0), u = (x.at[0] - o.x) / 50, v = (x.at[1] - 4 - o.y) / 25, gx = (u + v) / 2, gy = (v - u) / 2;
    const f = game.state.front, onLeft = f.doorSide === 'L', length = onLeft ? cols : rows, half = [2, 4].includes(f.style) ? .95 : .65;
    const margin = Math.min(half + .05, length / 2 - .1), door = margin + f.door * Math.max(.2, length - 2 * margin);
    if (gy > rows + .05 && gy < rows + .8 && gx > -.5 && gx < cols) assert(onLeft && Math.abs(gx - door) < .1, 'walked through the front-left edge at ' + gx + ', door ' + (onLeft && door));
    if (gx > cols + .05 && gx < cols + .8 && gy > -.5 && gy < rows) assert(!onLeft && Math.abs(gy - door) < .1, 'walked through the front-right edge at ' + gy + ', door ' + (!onLeft && door));
    if (Math.abs(gy - rows - .95) < .02 && gx > 0 && gx < cols) left++;
  });
  const doorOnly = doorOnlyAt(g, 4, 3);
  assert.equal(g.state.floor, 0); assert.equal(g.state.layout.every(n => n.x < 4 && n.y < 3), true);
  g.D.FOOTFALL.perHour = () => 1200;      // enough guests to see everything within the run
  g.run(240, calls => {
    doorOnly(calls);
    if (g.state.seats.some(s=>s?.phase==='eating')) { assert(items(calls).includes(18)); bowls++; const pose = calls.filter(x => x[0] === 'sit.png' || x[0] === 'act.png' && x[1] >= 200); assert(pose.length, 'a guest who eats must sit'); assert(pose.every(x => x[1] >= 0)); bites += pose.some(x => x[0] === 'act.png'); }
    cooks += calls.some(x => x[0] === 'act.png' && x[1] === 0);
    if (g.state.seats.every(s => !s || s.phase === 'entering' || s.phase === 'thinking')) early += calls.some(x => x[0] === 'act.png' && x[1] === 0);
    dots += g.state.seats.some(s => s?.phase === 'thinking');
    for (const s of g.state.seats) if (s && s.phase !== 'entering') assert(s.arrived, 'nobody chooses or orders before sitting');
    for (const x of calls) if (x[0] === 'lift.webp') { lifts++; assert(x[3] === 120 || x[3] === 240, 'a figure that carries is drawn whole'); }
    const people = calls.filter(x => x[0] === 'people.png');
    least = Math.min(least, people.length); back += people.some(x => x[2] % 400 >= 200);
  });
  assert(lifts > 100, 'dishes are carried with both hands up: ' + lifts);
  assert(bowls > 500, 'food is served'); assert(bites > bowls * .3 && bites < bowls * .98, 'eating alternates between bite and chew: ' + bites + '/' + bowls); assert(cooks > 300, 'the chef cooks: ' + cooks); assert.equal(early, 0, 'no cooking before an order'); assert(dots > 200, 'guests take time to choose: ' + dots); assert(least >= 20, 'walkers and chef stay visible: ' + least); assert(back > 500);
  const orders = g.said.filter(x => x.startsWith('来份'));
  assert(orders.length > 500 && orders.every(x => x === '来份「d」！'), 'guests call out the dish');
  assert(left > 100, 'guests also arrive from the left pavement');

  // Every floor size, grown in place through the real button while the diner is open.
  const e = boot(); stock(e.state); e.state.gold = 5e9;
  await e.open(); e.run(20);
  const kept = JSON.stringify(e.state.layout);
  for (let i = 1; i < e.D.FLOORS.length; i++) {
    const { cols, rows, cost } = e.D.FLOORS[i], was = e.state.gold, prev = e.D.FLOORS[i - 1];
    assert(cost > prev.cost && cols + rows === prev.cols + prev.rows + 1);
    if (e.D.FLOORS[i].deed) {                               // gold alone does not pay for a big step
      Object.assign(e.state, { farmLv: 1, exploreLv: 1, bestTimes: {}, discoveredItems: [] }); e.upgrades(); e.get('btnExpand').onclick(); assert.equal(e.state.floor, i - 1);
      e.state.farmLv = 5; e.state.discoveredItems = Object.keys(e.D.ITEMS);
    }
    if (e.D.FLOORS[i].parts) { for (const id in e.D.FLOORS[i].parts) e.state.vault[id] = 0; e.upgrades(); e.get('btnExpand').onclick(); assert.equal(e.state.floor, i - 1, 'nor without the building materials'); for (const [id, n] of Object.entries(e.D.FLOORS[i].parts)) e.state.vault[id] = n; }
    e.upgrades(); e.get('btnExpand').onclick();
    assert.equal(e.state.gold, was - cost); assert.equal(e.state.floor, i); assert.equal(JSON.stringify(e.state.layout), kept);
    e.run(25, doorOnlyAt(e, cols, rows));
    assert.equal(e.S.tileAt(e.S.px(cols - .5, rows - .5).x, e.S.px(cols - .5, rows - .5).y).join(), [cols - 1, rows - 1].join());
    assert.equal(e.S.tileAt(e.S.px(cols + .5, 1).x, e.S.px(cols + .5, 1).y), null);
  }
  e.upgrades(); assert(e.get('restUpgPane').innerHTML.includes('已满级'));
  // Whoever is on duty looks in the diner as on their card. Look 0 (the young cook in white) was drawn as look 5 until v13.64.
  { const keep = { floor: e.state.floor, staff: e.state.staff }; e.state.floor = 5;
    for (const look of [...e.D.CHEF_LOOKS, ...e.D.WAITER_LOOKS]) {
      e.state.staff = [{ uid: 900 + look, role: e.D.CHEF_LOOKS.includes(look) ? 'chef' : 'waiter', onDuty: true, spriteId: look, name: 'x', skill: 3, stamina: 90, staminaMax: 90, wage: 1 }];
      const seen = new Set(); e.run(6, () => e.calls.forEach(([file, sx, sy, w]) => { if (/people/.test(file) && w <= 200) seen.add(Math.floor(sx / 200) + 8 * Math.floor(sy / 400)); if (/act/.test(file) && sx === 0) seen.add(0); }));
      assert(seen.has(look), 'look ' + look + ' is in the diner, seen: ' + [...seen]);
    }
    Object.assign(e.state, keep); }
  // Doors on either side, off the middle of a tile, wide and narrow: guests, staff and a trader all step through the opening.
  const { doorSide, door, style } = e.state.front;
  e.state.floor = 5; e.state.staff = [{ uid: 501, role: 'chef', onDuty: true, spriteId: 6, name: 'c', skill: 3, stamina: 90, staminaMax: 90, wage: 1 }, { uid: 502, role: 'waiter', onDuty: true, spriteId: 10, name: 'w', skill: 3, stamina: 90, staminaMax: 90, wage: 1 }];
  for (const side of ['L', 'R']) for (const [at, look] of [[0, 0], [.3, 2], [.55, 1], [1, 4]]) {
    Object.assign(e.state.front, { doorSide: side, door: at, style: look }); e.run(6);   // people already in the old doorway finish their step
    const check = doorOnlyAt(e, e.D.FLOORS[5].cols, e.D.FLOORS[5].rows);
    e.run(15, check);
    e.state.trader = { uid: 'tr' + side + at, ico: '🧳', until: 9e15, stock: [] }; e.state.staff.forEach(m => m.onDuty = false); e.run(8, check);
    e.state.trader = null; e.state.seats.forEach((g, i) => { if (i % 2) e.state.seats[i] = null; });   // some leave while still on their way
    e.state.staff.forEach(m => m.onDuty = true); e.run(8, check);
  }
  Object.assign(e.state.front, { doorSide, door, style }); e.state.staff = []; e.state.floor = e.D.FLOORS.length - 1; e.run(1);
  // The largest floor is wider than the view: drag reaches both far corners, a drag never places furniture, and taps still match.
  const canvas = e.get('restCanvas'), at = (x, y) => ({ clientX: x, clientY: y, pointerId: 1 });
  e.get('btnEditLayout').onclick(); e.state.furnitureInv = { f_scrap_table: 5 }; e.frames(2);
  for (const [dir, tile] of [[1, [0, 13]], [-1, [17, 0]]]) {
    const count = e.state.layout.length;
    canvas.on.pointerdown(at(195, 300)); canvas.on.pointermove(at(195 + dir * 850, 300)); canvas.on.pointerup(at(195 + dir * 850, 300)); e.frames(1);
    assert.equal(e.state.layout.length, count);
    const p = e.S.px(tile[0] + .5, tile[1] + .5), x = (p.x + dir * (18 + 14) * 25 + dir * 60 - dir * 384) * 390 / 768;
    assert(x > 0 && x < 390, 'corner reachable ' + x);
    e.hold('f_scrap_table');
    canvas.on.pointerdown(at(x, p.y * 585 / 1152)); canvas.on.pointerup(at(x, p.y * 585 / 1152));
    assert.equal(e.state.layout.length, count + 1);
    e.state.layout.at(-1).x = tile[0]; e.state.layout.at(-1).y = tile[1]; canvas.on.pointerdown(at(x, p.y * 585 / 1152)); canvas.on.pointerup(at(x, p.y * 585 / 1152));
    assert.equal(e.hand().from, e.state.layout.at(-1), 'taps still match after dragging the view'); e.deselect();
  }

  // Walls: every look paints on every floor size, decorations hang, block and return through real taps.
  const w = boot(); await w.open(); w.state.gold = 1e6; w.state.floor = 14; w.frames(1);
  for (const base of w.D.WALL_BASES) for (const paper of w.D.WALL_PAPERS) for (const color of w.D.WALL_COLORS) {
    Object.assign(w.state.walls, { base: base.id, paper: paper.id, color: color.id }); w.frames(1);
  }
  for (let i = 0; i < w.D.FLOORS.length; i++) { w.state.floor = i; w.frames(1); }
  const look = (wkey, wid) => { const b = { dataset: { wkey, wid } }; w.looks({ querySelectorAll: () => [b] }, () => {}); b.onclick(); };
  w.state.walls = { base: 'salvage', paper: 'none', color: 'plain', owned: [], inv: {}, items: [] };
  let purse = w.state.gold = 5000;
  look('base', 'wood'); assert.equal(w.state.gold, purse -= 3000); assert.equal(w.state.walls.base, 'wood');
  look('base', 'salvage'); look('base', 'wood'); assert.equal(w.state.gold, purse);   // owned looks switch for free
  look('paper', 'star'); assert.equal(w.state.walls.paper, 'none'); assert.equal(w.state.gold, purse);
  for (const x of w.D.WALL_ITEMS) for (const k in x.craftCost) w.state.vault[k] = 9;   // wall pieces take gold and plain materials
  for (const id of ['w_window', 'w_lamp']) assert(w.buyWall(w.D.WALL_ITEMS.find(x => x.id === id))); assert.equal(w.state.gold, purse - 1000);
  w.state.floor = 0; w.frames(1);
  const view2 = w.get('restCanvas'), wall = (side, slot) => {
    const o = w.S.px(side === 'R' ? slot + .5 : 0, side === 'R' ? 0 : slot + .5), z = 1.3;   // 4 x 3 is shown at 1.3x
    const e = { clientX: ((o.x - 384) * z + 384) * 390 / 768, clientY: ((o.y - 95 - 680) * z + 680) * 585 / 1152 };
    view2.on.pointerdown(e); view2.on.pointerup(e);
  };
  const hung = () => w.state.walls.items.map(n => n.id + n.side + n.slot).join();
  wall('R', 0); assert.equal(hung(), '');                        // nothing happens outside layout mode
  const wallAt = (side, slot) => {
    const o = w.S.px(side === 'R' ? slot + .5 : 0, side === 'R' ? 0 : slot + .5), z = 1.3;
    return { clientX: ((o.x - 384) * z + 384) * 390 / 768, clientY: ((o.y - 95 - 680) * z + 680) * 585 / 1152 };
  }, low = e => ({ ...e, clientY: e.clientY + 34 * 1.3 * 585 / 1152 });   // the finger stays below the lifted piece
  const carry = (from, to) => { view2.on.pointerdown(wallAt(...from)); w.wait(); view2.on.pointermove(low(wallAt(...to))); w.frames(1); view2.on.pointerup(low(wallAt(...to))); w.frames(1); };
  w.get('btnEditLayout').onclick(); w.hold('w_window'); assert.equal(hung(), 'w_windowR0', 'it hangs at once');
  w.deselect(); carry(['R', 0], ['R', 3]); assert.equal(hung(), 'w_windowR2'); assert.equal(w.hand().id, 'w_window', 'it stays selected after the drop');   // a wide window slides back to fit
  w.hold('w_lamp'); w.deselect(); assert.equal(hung(), 'w_windowR2,w_lampR0');
  carry(['R', 0], ['L', 2]); assert.equal(hung(), 'w_windowR2,w_lampL2'); w.deselect();
  carry(['L', 2], ['R', 2]); assert.equal(hung(), 'w_windowR2,w_lampL2', 'an occupied place sends it back'); w.deselect();
  wall('R', 2); assert.equal(w.hand().id, 'w_window'); w.get('draftStore').onclick(); assert.equal(hung(), 'w_lampL2'); assert.equal(w.state.walls.inv.w_window, 1);
  const bad = boot({ walls: { base: 'x', items: [{ id: 'nope', side: 'R', slot: 0 }], inv: null } });
  assert.equal(bad.state.walls.base, 'salvage'); assert.equal(bad.state.walls.items.length, 0);
  await bad.open(); bad.run(3);

  // Build mode: hold to lift, the piece follows the finger, the tile below lights up, letting go puts it there. A tap opens the keys.
  const r = boot(); stock(r.state); Object.assign(r.state.layout[0], { x: 0, y: 1, rot: 1 }); // the two-cell desk leaves the back row free for dragging
 await r.open(); r.frames(1);
  const spot = (x, y, up = 0) => { const p = r.S.px(x + .5, y + .5), z = 1.3; return { clientX: ((p.x - 384) * z + 384) * 390 / 768, clientY: ((p.y - up - 680) * z + 680) * 585 / 1152 }; };
  const v = r.get('restCanvas'), tapTile = (x, y) => { v.on.pointerdown(spot(x, y)); v.on.pointerup(spot(x, y)); };
  const table = r.state.layout[2], oven = r.state.layout[3], count = r.state.layout.length, press = id => r.get(id).onclick(), where = () => [table.x, table.y].join();
  const lift = (x, y) => { v.on.pointerdown(spot(x, y)); r.wait(); }, over = (x, y) => { v.on.pointermove(spot(x, y, -34)); r.frames(1); }, drop = (x, y) => { v.on.pointerup(spot(x, y, -34)); r.frames(1); };
  lift(2, 2); assert.equal(r.hand(), null, 'nothing lifts outside build mode'); drop(2, 2);
  press('btnEditLayout'); assert.equal(r.get('buildPanel').hidden, false);
  lift(2, 2); assert.equal(r.hand().from, table); over(3, 1); over(3, 0); assert.equal([r.hand().x, r.hand().y].join(), '3,0'); assert.equal(where(), '2,2', 'still in the air');
  assert.equal(r.get('buildKeys').style.visibility, 'hidden', 'the keys and the card step aside while it is in the air'); assert.equal(r.get('buildTray').style.opacity, '0');
  drop(3, 0); assert.equal(where(), '3,0'); assert.equal(r.get('buildKeys').style.visibility, 'visible'); assert.equal(r.get('buildTray').style.opacity, ''); assert.equal(r.hand().from, table, 'the piece stays selected after the drop'); assert.equal(r.get('buildKeys').hidden, false);
  assert.equal(r.get('draftUndo').disabled, false, 'the move can be undone'); r.deselect();
  lift(3, 0); over(1, 0); drop(1, 0); assert.equal(where(), '3,0', 'an occupied tile sends it back'); r.deselect();
  lift(3, 0); v.on.pointermove({ clientX: 5, clientY: 5 }); r.frames(1); v.on.pointerup({ clientX: 5, clientY: 5 }); assert.equal(where(), '3,0', 'so does the street'); r.deselect();
  lift(3, 0); over(2, 1); v.on.pointercancel({}); r.frames(1); assert.equal(where(), '3,0', 'so does an interrupted touch'); r.deselect();
  lift(3, 0); v.on.pointerup(spot(3, 0)); r.frames(1); assert.equal(where(), '3,0', 'a hold that goes nowhere moves nothing'); assert.equal(r.hand().from, table, 'and selects'); r.deselect();
  v.on.pointerdown(spot(3, 0)); v.on.pointermove(spot(2, 1)); r.wait(); v.on.pointerup(spot(2, 1)); assert.equal(where(), '3,0', 'a quick swipe is not a lift'); assert.equal(r.hand(), null);
  tapTile(3, 0); v.on.pointerdown(spot(3, 0, 60)); v.on.pointermove(spot(2, 1, 60 - 34)); r.frames(1); v.on.pointerup(spot(2, 1, 60 - 34)); assert.equal(where(), '2,1', 'a selected piece can be dragged at once by its body');
  for (const want of [1, 2, 3, 0]) { press('draftTurn'); assert.equal(table.rot, want); r.frames(1); } press('draftTurn'); assert.equal(table.rot, 1);
  // Undo: a turn, a move and a store each go back by one step, and the piece is selected again.
  press('draftUndo'); assert.equal(table.rot, 0, 'undo of a turn'); assert.equal(r.hand().from, table, 'and the piece is selected again');
  press('draftUndo'); assert.equal(table.rot, 3, 'one more step back'); press('draftTurn'); press('draftTurn'); assert.equal(table.rot, 1);
  r.deselect(); for (let i = 0; i < 40 && !r.get('draftUndo').disabled; i++) r.undo();      // back to where the build session began
  assert.equal(where(), '2,2', 'undo of a move'); assert.equal(table.rot || 0, 0, 'a piece that never had a turn has none again (no turn field means 0)'); assert.equal(r.get('draftUndo').disabled, true, 'nothing left to undo');
  assert.equal(r.state.layout.length, count); r.deselect(); assert.equal(r.get('buildKeys').hidden, true, 'no keys while nothing is selected');
  tapTile(2, 2); assert.equal(r.hand().from, table); drop(2, 2);
  lift(2, 2); over(3, 0); drop(3, 0); assert.equal(where(), '3,0'); press('draftUndo'); assert.equal(where(), '2,2', 'undo of one move'); assert.equal(r.hand().from, table);
  lift(2, 2); over(3, 0); drop(3, 0); press('draftTurn'); press('draftUndo'); press('draftUndo'); assert.equal(where(), '2,2'); r.deselect();
  lift(2, 2); over(3, 0); drop(3, 0); r.deselect();
  const bare = () => { const f = r.D.FLOORS[r.state.floor]; for (let y = 0; y < f.rows; y++) for (let x = 0; x < f.cols; x++) if (!r.state.layout.some(n => r.D.covers(n, x, y))) return [x, y]; };
  // Tapping nothing lets go of the piece and moves nothing: empty floor, the street, and outside the picture.
  tapTile(3, 0); assert.equal(r.hand().from, table); const was = JSON.stringify(r.state);
  tapTile(...bare()); assert.equal(r.hand(), null, 'a tap on empty floor lets go'); assert.equal(where(), '3,0', 'and moves nothing'); assert.equal(JSON.stringify(r.state), was, 'nor changes anything else'); assert.equal(r.get('buildKeys').hidden, true); assert.equal(r.get('buildTray').hidden, true, 'the card closes');
  tapTile(3, 0); v.on.pointerdown({ clientX: 2, clientY: 2 }); v.on.pointerup({ clientX: 2, clientY: 2 }); assert.equal(r.hand(), null, 'a tap outside the floor lets go too'); assert.equal(where(), '3,0');
  tapTile(3, 0); v.on.pointerdown({ clientX: 2, clientY: 300 }); v.on.pointermove({ clientX: 60, clientY: 300 }); v.on.pointerup({ clientX: 60, clientY: 300 }); assert.equal(r.hand().from, table, 'dragging the picture does not let go'); r.deselect();
  // Selecting shows the card of the piece at once.
  tapTile(3, 0); assert.equal(r.get('buildTray').hidden, false, 'a tap opens the card'); assert(r.get('buildTray').innerHTML.includes('data-tray="f_scrap_table"')); r.deselect();
  assert.equal(r.undoes() > 0, true);
  tapTile(1, 0); assert.equal(r.hand().from, oven); tapTile(1, 0); assert.equal(r.hand(), null, 'a second tap closes the keys'); tapTile(1, 0); press('draftStore');
  assert.equal(r.state.layout.length, count - 1); assert.equal(r.state.furnitureInv.f_barrel_stove, 1);
  assert.equal(r.get('buildKeys').hidden, false, 'right after store the undo key stays'); assert.equal(r.get('draftTurn').hidden, true); assert.equal(r.get('draftStore').hidden, true);
  press('draftUndo'); assert.equal(r.state.layout.length, count, 'undo of a store'); assert.equal(r.state.furnitureInv.f_barrel_stove || 0, 0, 'no duplicate'); assert.equal(r.hand().from.id, 'f_barrel_stove', 'the piece is selected again'); assert.equal(r.hand().from.uid, oven.uid);
  r.deselect(); tapTile(1, 0); press('draftStore'); tapTile(...bare()); assert.equal(r.get('buildKeys').hidden, true, 'the next tap on the diner takes the lone undo key away');
  press('btnBuildDone'); assert.equal(r.undoes(), 0, 'the list does not outlive the build session'); press('btnEditLayout');
  tapTile(1, 0); assert.equal(r.hand(), null); r.hold('f_barrel_stove'); Object.assign(r.state.layout.at(-1), { x: 1, y: 0 }); r.deselect();
  assert.equal(r.state.layout.length, count); assert.equal(r.state.furnitureInv.f_barrel_stove, 0);
  tapTile(1, 0); assert.equal(r.hand().from.id, 'f_barrel_stove'); press('draftStore');
  assert.equal(r.state.layout.length, count - 1); assert.equal(r.state.furnitureInv.f_barrel_stove, 1);
  // A card of the catalogue puts the piece on the tray, not in the diner. From there it is dragged in.
  r.tab('stove'); const tray = r.get('buildTray'), sheet = r.get('buildPanel'), up = new Set(); sheet.classList = { contains: k => up.has(k), add: k => up.add(k), remove: k => up.delete(k), toggle: (k, v) => v ? up.add(k) : up.delete(k) };
  const cardOf = { closest: q => q.startsWith('.tray-card') ? tray.innerHTML.includes('tray-card ready') ? { dataset: { tray: 'f_barrel_stove' } } : null : null }, finger = e => ({ ...e, target: cardOf, pointerId: 1 });
  const pullTo = (x, y) => { tray.onpointerdown(finger({ clientX: 60, clientY: 700 })); const cards = tray.innerHTML; tray.onpointermove(finger({ clientX: 60, clientY: 680 })); assert.equal(tray.innerHTML, cards, 'the held card must stay in the page'); tray.onpointermove(finger(spot(x, y, -34))); r.frames(1); tray.onpointerup(finger(spot(x, y, -34))); r.frames(1); };
  r.pick('f_barrel_stove'); assert.equal(r.state.layout.length, count - 1, 'picked, not placed'); assert(sheet.classList.contains('up') && tray.innerHTML.includes('id="buildGet"') && tray.innerHTML.includes('id="buildPlace"') && !tray.innerHTML.includes('tray-card ready'), 'the list is up, with a card to make or place it'); press('buildPlace'); assert(!sheet.classList.contains('up'), 'placing lowers both'); assert(tray.innerHTML.includes('tray-card ready') && !tray.hidden);
  tray.onpointerdown(finger({ clientX: 60, clientY: 700 })); tray.onpointerup(finger({ clientX: 61, clientY: 700 })); assert.equal(r.state.layout.length, count - 1, 'a tap on the card places nothing');
  pullTo(3, 2); assert.equal(r.state.layout.length, count); assert.equal([r.state.layout.at(-1).x, r.state.layout.at(-1).y].join(), '3,2'); assert.equal(r.state.furnitureInv.f_barrel_stove, 0);
  assert(tray.innerHTML.includes('id="buildGet"'), 'none left: the card offers to make one'); assert(tray.innerHTML.includes('id="buildStore"') && !tray.innerHTML.includes('id="buildPlace"'), 'a piece picked in the diner is stored, not placed'); press('buildStore'); assert.equal(r.state.furnitureInv.f_barrel_stove, 1); assert.equal(r.state.layout.length, count - 1); r.pick('f_barrel_stove'); press('buildPlace');
  pullTo(table.x, table.y); assert.equal(r.state.layout.length, count - 1, 'dropped on furniture it goes back to the card'); assert.equal(r.state.furnitureInv.f_barrel_stove, 1); assert(tray.innerHTML.includes('tray-card ready'));
  r.state.gold = 0; assert(!r.craft(r.D.FURNITURE[0])); r.state.gold = 1e5; Object.keys(r.D.FURNITURE[0].craftCost).forEach(k => { r.state.vault[k] = 9; });
  const had = r.state.furnitureInv.f_scrap_table; assert(r.craft(r.D.FURNITURE[0])); assert.equal(r.state.furnitureInv.f_scrap_table, had + 1);
  for (const [tab, n] of [['table', 10], ['stove', 10], ['decor', 36], ['rug', 10], ['wall', 15]]) { r.tab(tab); assert.equal(r.get('buildBody').innerHTML.split('data-card=').length - 1, n, tab + ' cards'); }
  // Handle drag up/down and tap toggle on #buildLift, plus Room/Front auto-lift and re-lift on collapsed tap.
  const liftBtn = r.get('buildLift'), bodyEl = r.get('buildBody');
  sheet.classList.toggle('up', false);
  liftBtn.onpointerdown({ clientY: 500, pointerId: 1 }); liftBtn.onpointermove({ clientY: 420, pointerId: 1 }); liftBtn.onpointerup({ clientY: 420, pointerId: 1 });
  assert(sheet.classList.contains('up'), 'dragging the handle up raises the sheet');
  liftBtn.onpointerdown({ clientY: 420, pointerId: 1 }); liftBtn.onpointermove({ clientY: 500, pointerId: 1 }); liftBtn.onpointerup({ clientY: 500, pointerId: 1 });
  assert(!sheet.classList.contains('up'), 'dragging the handle down lowers the sheet');
  liftBtn.onpointerdown({ clientY: 500, pointerId: 1 }); liftBtn.onpointerup({ clientY: 501, pointerId: 1 });
  assert(sheet.classList.contains('up'), 'tapping the handle toggles the sheet');
  await new Promise(done => setTimeout(done, 20)); liftBtn.onclick(); assert(sheet.classList.contains('up'), 'the late click of the same tap does not turn it round again');
  sheet.classList.toggle('up', false); r.tab('look');
  let stopped = false, prevented = false;
  bodyEl.on.click({ target: { closest: () => null }, stopPropagation: () => { stopped = true; }, preventDefault: () => { prevented = true; } });
  assert(sheet.classList.contains('up') && stopped && prevented, 'tapping collapsed Room list re-lifts it without firing option');
  sheet.classList.toggle('up', false); r.tab('front');
  stopped = false; prevented = false;
  bodyEl.on.click({ target: { closest: () => null }, stopPropagation: () => { stopped = true; }, preventDefault: () => { prevented = true; } });
  assert(sheet.classList.contains('up') && stopped && prevented, 'tapping collapsed Front list re-lifts it without firing option');
  press('btnBuildDone'); assert.equal(r.get('buildPanel').hidden, true);

  // Two fingers zoom while building. The place under the fingers stays there, and lifting, dragging and tapping meet the right tile at any zoom.
  {
    const q = boot(null,null,{expose:'seatPopups, '}); stock(q.state); q.state.layout[0].x = 0; await q.open(); q.frames(1);
    const g = q.get('restCanvas').on, piece = q.state.layout[2], at = () => [piece.x, piece.y].join(), M = [195, 330];
    const UP = 34 * 1.3 * 585 / 1152, below = e => ({ ...e, clientY: e.clientY + UP });   // a piece hangs this far above the finger, at every zoom
    const pt = (x, y, f = 1, up = 0) => { const p = q.S.px(x + .5, y + .5), X = ((p.x - 384) * 1.3 + 384) * 390 / 768, Y = ((p.y - up - 680) * 1.3 + 680) * 585 / 1152; return { clientX: M[0] + (X - M[0]) * f, clientY: M[1] + (Y - M[1]) * f }; };
    const one = (x, y) => ({ clientX: x, clientY: y, pointerId: 1, isPrimary: true }), two = (x, y) => ({ clientX: x, clientY: y, pointerId: 2, isPrimary: false });
    const pinch = (from, to, leave = true) => { g.pointerdown(one(M[0] - from, M[1])); g.pointerdown(two(M[0] + from, M[1])); g.pointermove(one(M[0] - to, M[1])); g.pointermove(two(M[0] + to, M[1])); q.frames(1); if (leave) { g.pointerup(one(M[0] - to, M[1])); g.pointerup(two(M[0] + to, M[1])); } };
    const lifts = f => { g.pointerdown(pt(2, 2, f)); q.wait(); const got = q.hand()?.from; g.pointermove(below(pt(2, 2, f))); g.pointerup(below(pt(2, 2, f))); q.frames(1); q.deselect(); return got === piece; };   // letting go keeps the piece selected: put it down for the next try
    q.freeze(true);      // on a busy machine the real clock let the text fade, or had the ground painted again, between two frames
    q.seatPopups.push({ seatIdx:0, born:Date.now(), text:'+999' });
    q.frames(1); const original = q.labelSizes.at(-1);
    for (const span of [90,240,15]) {
      q.labelSizes.length = 0; pinch(60,span);
      assert(Math.abs(q.labelSizes.at(-1)-original)<1e-6,'cash text stays the same size at every zoom');
    }
    q.seatPopups.length = 0; q.freeze(false);
    pinch(60, 90); q.get('btnEditLayout').onclick(); q.frames(1); assert(lifts(1), 'building starts at the whole diner, also after zooming at work'); assert.equal(at(), '2,2');
    pinch(60, 90); assert.equal(q.hand(), null, 'two fingers lift nothing'); assert(lifts(1.5), 'zoomed in, the piece is where it is seen'); assert.equal(at(), '2,2');
    g.pointerdown(pt(2, 2, 1.5)); q.wait(); g.pointermove(below(pt(3, 0, 1.5))); q.frames(1); assert.equal([q.hand().x, q.hand().y].join(), '3,0', 'and goes where the finger goes');
    q.away(1); g.pointerdown(two(300, 300)); g.pointermove(two(200, 200)); assert.equal([q.hand().x, q.hand().y].join(), '3,0', 'the second finger moves nothing');
    g.pointerup(two(200, 200)); assert.equal(at(), '2,2', 'a second finger does not drop it'); g.pointermove(below(pt(2, 2, 1.5))); g.pointerup(below(pt(2, 2, 1.5))); assert.equal(q.hand().from, piece, 'it stays selected'); q.deselect();
    assert.equal(q.state.lessons.n.zoom, 1, 'the lesson counts it once'); assert(q.state.lessons.n.zoom_move > 0, 'and a piece set down up close');
    pinch(90, 60); assert(lifts(1), 'back to the whole diner'); assert.equal(at(), '2,2');
    // The selected piece is under one of the two fingers: it does not come along.
    g.pointerdown(pt(2, 2)); g.pointerup(pt(2, 2)); assert.equal(q.hand().from, piece); const a = pt(2, 2, 1, 30);
    g.pointerdown({ ...a, pointerId: 1, isPrimary: true }); g.pointermove({ clientX: a.clientX - 12, clientY: a.clientY, pointerId: 1 }); g.pointerdown(two(300, 200)); g.pointerup(two(300, 200)); g.pointerup({ ...a, pointerId: 1 });
    assert.equal(at(), '2,2'); assert.equal(q.hand().x, 2); q.deselect();
    // One finger of the two stays down: it drags the picture, no piece.
    pinch(60, 90, false); g.pointerup(one(105, 330)); g.pointermove(two(205, 330)); q.frames(1); g.pointerup(two(205, 330)); assert.equal(q.hand(), null); assert(!lifts(1.5), 'the picture has moved');
    q.get('btnBuildDone').onclick(); q.frames(1); q.get('btnEditLayout').onclick(); q.frames(1);
    g.wheel({ clientX: M[0], clientY: M[1], deltaY: -200 }); q.frames(1); assert.equal(q.state.lessons.n.zoom, 2, 'the mouse wheel zooms too'); g.wheel({ clientX: M[0], clientY: M[1], deltaY: 200 });
    pinch(60, 30); pinch(60, 30); assert(lifts(1), 'a small diner does not get smaller than it is');
    q.get('btnBuildDone').onclick();
  }

  // The diner at work zooms too: never below the whole diner, it stays where it was put, building starts and ends at the whole diner,
  // and the ground is painted again for the zoom once the fingers rest (within the pixel budget), the plain one coming back at the whole diner.
  {
    const made = [], q = boot(null, base => { const el = Object.create(base); made.push(el); return el; }); stock(q.state); await q.open(); q.frames(1);
    const g = q.get('restCanvas').on, M = [195, 330], lessons = () => q.state.lessons?.n?.zoom || 0;
    const one = (x, y) => ({ clientX: x, clientY: y, pointerId: 1, isPrimary: true }), two = (x, y) => ({ clientX: x, clientY: y, pointerId: 2, isPrimary: false });
    const pinch = (from, to, leave = true) => { g.pointerdown(one(M[0] - from, M[1])); g.pointerdown(two(M[0] + from, M[1])); g.pointermove(one(M[0] - to, M[1])); g.pointermove(two(M[0] + to, M[1])); q.frames(1); if (leave) { g.pointerup(one(M[0] - to, M[1])); g.pointerup(two(M[0] + to, M[1])); } };
    const zoomOf = () => q.calls.find(x => !x[0])?.m[0] / 1.5;       // the transform the ground is drawn with
    const fit = zoomOf(), plain = Math.max(...made.map(e => e.width * e.height)), before = made.length; assert(fit > 0, 'the ground is drawn');
    pinch(60, 30); q.frames(1); assert(Math.abs(zoomOf() - fit) < 1e-9, 'not smaller than the diner at work');
    pinch(60, 90); q.frames(1); const near = zoomOf(); assert(near > fit * 1.4 && near < fit * 1.6, 'two fingers zoom in at work');
    q.frames(5); assert.equal(zoomOf(), near, 'and it stays: nothing pulls it back'); assert.equal(lessons(), 0, 'the lesson of building is not told by zooming at work');
    q.away(1); q.frames(2);
    const sharp = made.slice(before).filter(e => e.width * e.height > 0);
    assert(sharp.length && sharp.every(e => e.width * e.height <= 8.1e6), 'the ground is painted again within the pixel budget');
    assert(Math.max(...sharp.map(e => e.width * e.height)) > plain, 'and finer than the plain one');
    pinch(90, 10); q.frames(1); assert(Math.abs(zoomOf() - fit) < 1e-9, 'all the way out is the whole diner again'); q.frames(1);
    assert(made.slice(before).every(e => !e.width), 'the large ground is let go at the whole diner');
    g.wheel({ clientX: M[0], clientY: M[1], deltaY: -200 }); q.frames(1); assert(zoomOf() > fit * 1.1, 'the mouse wheel zooms in at work'); assert.equal(lessons(), 0);
    g.wheel({ clientX: M[0], clientY: M[1], deltaY: 400 }); q.frames(1); assert(Math.abs(zoomOf() - fit) < 1e-9, 'and not below the whole diner');
    // Building starts at the whole diner, and finishing brings it back.
    pinch(60, 90); q.frames(1); assert(zoomOf() > fit * 1.4); q.get('btnEditLayout').onclick(); q.frames(1); assert(Math.abs(zoomOf() - fit) < 1e-9, 'building starts at the whole diner');
    pinch(60, 90); q.frames(1); assert(zoomOf() > fit * 1.4); assert.equal(lessons(), 1, 'building tells the lesson'); q.get('btnBuildDone').onclick(); q.frames(1); assert(Math.abs(zoomOf() - fit) < 1e-9, 'finishing puts the picture back');
  }

  // The picture follows the shape of its space: no stretching, floor and road in view, taps still exact.
  for (const [cw, ch] of [[440, 640], [440, 500], [375, 330], [820, 900]]) for (const floor of [0, 7, 14, 25]) {
    const q = boot(); q.state.floor = floor; await q.open(); const cv = q.get('restCanvas');
    Object.assign(cv, { clientWidth: cw, clientHeight: ch, getBoundingClientRect: () => ({ left: 0, top: 0, width: cw, height: ch }) }); q.frames(2);
    assert(Math.abs(cv.height / cv.width - Math.min(2.2, Math.max(.6, ch / cw))) < .01, 'distorted at ' + cw + 'x' + ch);
    const plate = q.calls.find(x => x[0] === 'plate.jpg'); assert(Math.abs(plate[4] / plate[3] - 1.5) < .001);
    assert(plate[1] <= .5 && plate[2] <= .5 && plate[1] + plate[3] >= 767.5 && plate[2] + plate[4] >= q.S.H - .5, 'landscape must cover the view');
  }
  for (let rot = 0; rot < 4; rot++) { table.rot = rot; r.run(25, doorOnlyAt(r, 4, 3)); }
  for (const file of ['app.js', 'iso-scene.js', 'index.html', 'data.js']) assert(!fs.readFileSync(file, 'utf8').includes('🪙'), file + ' uses a second coin sign');

  // Windows: one key opens, switches and closes; only the open one is coloured; the cross closes too.
  const u = boot(), on = {};
  const winKeys = ['btnRest', 'btnMenu', 'btnKitchen', 'btnTrip', 'btnCamp', 'btnProbTable', 'btnBag', 'btnDaily'];
  for (const id of ['drawer', ...winKeys]) u.get(id).classList = { contains: () => !!on[id], add: () => { on[id] = true; }, remove: () => { on[id] = false; }, toggle: (k, v) => { on[id] = v; } };
  const lit = () => Object.keys(on).filter(k => on[k]).sort().join();
  u.get('btnBag').onclick(); assert.equal(lit(), 'btnBag,drawer'); assert.equal(u.get('drawerTitle').textContent, '收纳');
  u.get('btnRest').onclick(); assert.equal(lit(), 'btnRest,drawer'); u.get('btnRest').onclick(); assert.equal(lit(), '');
  u.get('btnDaily').onclick(); u.get('closeDrawer').onclick(); assert.equal(lit(), '');
  u.get('btnKitchen').onclick(); u.get('btnModeRest').onclick(); assert.equal(lit(), '');
  // Colour: all keys when nothing is open, only the open one otherwise. Transfer follows teleport energy and works with the bag open.
  const css = fs.readFileSync('styles.css', 'utf8'), has = {};
  for (const id of ['app', 'btnTeleBox', 'btnTeleBag']) u.get(id).classList = { contains: () => false, add: noop, remove: noop, toggle: (k, v) => { has[id + '.' + k] = v; } };
  assert(!/(^|[\n,] ?)\.win-btn:not\(\.open\)/.test(css) && css.includes('.has-window .win-btn:not(.open)'), 'keys must not be grey while no window is open');
  for (const id of ['btnEditLayout', ...winKeys]) assert(new RegExp('class="[^"]*win-btn[^"]*" id="' + id + '"').test(html), id);
  assert(!/win-btn[^>]*id="btnTeleBox"/.test(html));
  u.get('btnBag').onclick(); assert.equal(has['app.has-window'], true);
  u.state.boxes = [[{ uid: 1, id: 'rotten_beef', count: 3, x: 0, y: 0, shape: [[0, 0]] }]]; u.state.energy = u.D.BOX_TELEPORT_COST; u.state.vault = {};
  u.get('btnTeleBag').onclick(); assert.equal(u.state.vault.rotten_beef, 3); assert.equal(on.btnBag, true, 'the bag stays open'); assert.equal(has['btnTeleBox.no-energy'], true); assert.equal(has['btnTeleBag.no-energy'], true);
  u.state.energy = 12; u.get('btnAddCol'); u.state.gold = 1e5; u.get('btnAddCol').onclick(); assert.equal(has['btnTeleBox.no-energy'], false);
  u.get('closeDrawer').onclick(); assert.equal(has['app.has-window'], false);
  // The lowest row picks the scene, the row above it belongs to the scene, and corner keys sit in the scene itself.
  const row = (from, to) => [...html.slice(html.indexOf(from), html.indexOf(to, html.indexOf(from))).matchAll(/<button[^>]* id="(\w+)"/g)].map(m => m[1]).join();
  assert.equal(row('id="restKeys"', '</div>'), 'btnLessons,btnDaily,btnRankDiner'); assert.equal(row('id="arKeys"', '</div>'), 'btnRetryCam,btnBag,btnTeleBox,btnReturnCruise');
  assert.equal(row('class="mode-row"', '</div>'), 'btnModeRest,btnModeMap,btnFarm,btnCodex');
  const bars = { restBar: 'btnRest,btnMenu,btnKitchen', exploreBar: 'btnTrip,btnCamp,btnProbTable', farmBar: 'farmOrders,farmHalls,farmHelpers', codexBar: 'btnCodexMat,btnCodexTool,btnCodexWar,btnCodexMore' };
  for (const [id, keys] of Object.entries(bars)) { assert.equal(row(`id="${id}"`, '</div>'), keys); assert.equal(new RegExp(`id="${id}" hidden`).test(html), id !== 'restBar', 'the page starts with the diner keys'); }
  for (const [mode, bar] of [['btnFarm', 'farmBar'], ['btnModeMap', 'exploreBar'], ['expedition', 'exploreBar'], ['btnCodex', 'codexBar'], ['btnModeRest', 'restBar']]) {
    u.get(mode).onclick(); assert.equal(Object.keys(bars).filter(id => !u.get(id).hidden).join(), bar, mode);
  }
  // Every tab on the page belongs to a window, and draws its own pane only.
  const pages = [...html.matchAll(/data-page="(\w+):(\w+)"/g)].map(m => m.slice(1));
  assert.equal(pages.length, 14);
  for (const [win, page] of pages) { u.window(win, page); const shown = u.windows[win].pages.filter(([, pane]) => u.get(pane).style.display !== 'none').map(([id]) => id); assert.deepEqual([...shown], [page]); }
  u.get('closeDrawer').onclick();
  assert(html.indexOf('</main>') < html.indexOf('id="restBar"'), 'an open window must not cover its own key');

  const n = boot(); stock(n.state); n.state.dishes[0].name = '【UR】' + '很长的菜名'.repeat(5);
  n.D.FOOTFALL.perHour = () => 1800; await n.open(); n.run(40);
  const long = n.said.find(x => x.startsWith('来份'));
  assert(long.endsWith('…」！') && long.length <= 12 && !long.includes('UR'), long);

  // Every piece of furniture has its own drawing, in every tile, through the real tap handler.
  const f = boot(); await f.open();
  f.state.floor = 7;
  f.state.layout = f.D.FURNITURE.map((d, i) => ({ uid: i, id: d.id, x: i % 8, y: Math.floor(i / 8) }));
  f.frames(2);
  assert.equal([...new Set(items(f.calls))].filter(i => i < 18).length, f.D.FURNITURE.filter(f=>f.id!=='f_counter' && f.pair == null && f.rug == null).length);   // rugs of rugs.webp: tests/rugs.cjs
  f.state.layout = []; f.state.furnitureInv = { f_scrap_table: 48 };
  f.get('btnEditLayout').onclick(); f.frames(1);
  const view = f.get('restCanvas');
  const entry = f.D.roomDoor(f.D.FLOORS[f.state.floor], f.state.front);
  let placed = 0;
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (x === entry[0] && y === entry[1]) continue;
    const p = f.S.px(x + .5, y + .5), e = { clientX: p.x * 390 / 768, clientY: p.y * 585 / 1152 };
    f.hold('f_scrap_table'); assert.equal(f.state.layout.length, ++placed, 'a piece stands on a free tile at once');
    assert.equal(new Set(f.state.layout.map(n => n.x + ',' + n.y)).size, f.state.layout.length);
  }
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (x === entry[0] && y === entry[1]) continue;
    const p = f.S.px(x + .5, y + .5), e = { clientX: p.x * 390 / 768, clientY: p.y * 585 / 1152 };
    f.deselect(); view.on.pointerdown(e); view.on.pointerup(e); assert.equal([f.hand().from.x, f.hand().from.y].join(), [x, y].join());
  }
  f.state.furnitureInv.f_scrap_table = 1; assert.equal(f.hold('f_scrap_table'), false, 'a full floor takes nothing more'); assert.equal(f.state.furnitureInv.f_scrap_table, 1);
  f.get('btnBuildDone').onclick();
  stock(f.state);
  f.run(60);                                                                   // completely full floor

  // An old save with guests mid-meal, then furniture removed while they sit.
  const seat = phase => ({ custName: 'x', phase, elapsed: 0, price: 10, edibleStars: 1, darkStars: 0, patienceLeft: 50, patienceMax: 100, cookDuration: 3, deliverDuration: 2, eatDuration: 30 });
  const o = boot({ layout: [['f_scrap_table', 2, 3], ['f_scrap_table', 5, 3], ['f_barrel_stove', 3, 1]].map(([id, x, y], uid) => ({ uid, id, x, y })), seats: [seat('eating'), seat('delivering'), null, null, null, null, null, null] });
  assert.equal(o.D.FLOORS[o.state.floor].cols + 'x' + o.D.FLOORS[o.state.floor].rows, '6x4');   // smallest floor that holds the old layout
  // Table 2 ordered first. Table 1 must not steal the chef, even after the old timer expires.
  const pair = boot({ layout: o.state.layout, seats: [
    { ...seat('cooking'), ticket: 2 }, { ...seat('cooking'), ticket: 1, deliverDuration: 30 },
    null, null, null, null, null, null] });
  // Give both tables enough patience to exercise the full two-trip rendering path.
  pair.state.upgrades.decor = 6; pair.state.bossSprite = 0;
  for (const s of pair.state.seats.filter(Boolean)) { s.patienceLeft=100; s.patienceSeconds=5; }
  await pair.open();
  const [second, first] = pair.state.seats;
  let handed = 0, returned = false;
  pair.run(18, calls => {
    const cooking = calls.some(x => x[0] === 'act.png' && x[1] === 0);
    if (first.phase !== 'eating') {
      assert.equal(second.elapsed, 0, 'second meal started before the first was served');
      assert.equal(second.phase, 'cooking');
    } else if (!handed) {
      assert.equal(items(calls).filter(i => i === 18).length, 1, 'one bowl on handoff frame');
      handed++;
    } else if (cooking) returned = true;
    if (second.phase === 'eating' && handed === 1) {
      assert(returned, 'chef must return and cook again');
      assert.equal(items(calls).filter(i => i === 18).length, 2, 'second bowl on handoff frame');
      handed++;
    }
  });
  assert.equal(handed, 2, 'serve on arrival, without waiting for the 30s timer');
  console.log('Two distinct stove trips and same-frame handoffs passed');
  // Monitor the actual renderer reports, including the walking frames between stations.
  const kitchen = boot({ layout: ['f_barrel_stove','f_gas_range','f_reactor_oven','f_scrap_table']
    .map((id,i) => ({uid: 70+i,id,x:i===3?2:i*2,y:i===3?3:0})) });
  await kitchen.open(); kitchen.frames(60);
  assert.equal(kitchen.at(), 'f_reactor_oven');
  const order = seat('cooking');
  order.patienceLeft=100; order.patienceSeconds=11; kitchen.state.upgrades.decor=2;
  order.stages = kitchen.plan(['smoke','pan_sear','precision_bake']);
  order.cookDuration = order.stages.at(-1).end;
  assert.equal(order.stages.map(s=>s.id).join(), 'f_barrel_stove,f_gas_range,f_reactor_oven');
  kitchen.state.seats[0] = order;
  kitchen.tick(); assert(order.patienceLeft<100, 'walking consumes patience'); assert.equal(order.elapsed,0,'no work at an incompatible station');
  const visited = [];
  for(let i=0;i<25 && order.phase==='cooking';i++){
    kitchen.frames(25);
    const here = kitchen.at();
    if(here && visited.at(-1)!==here) visited.push(here);
    kitchen.tick();
  }
  assert.equal(visited.join(), 'f_barrel_stove,f_gas_range,f_reactor_oven');
  assert.equal(order.phase,'delivering');
  kitchen.frames(110);
  assert.equal(order.phase,'eating');
  assert.equal(kitchen.at(),'f_reactor_oven');
  assert.equal(kitchen.plan(['boil'])[0].id,'f_gas_range');
  assert.equal(kitchen.plan(['steam'])[0].id,'f_reactor_oven');
  assert.equal(kitchen.plan(['grind'])[0].id,undefined);
  // One fast stove among slower ones: the orders are shared out, they do not all wait for the fast one.
  const mixed = boot({ layout: [['f_kiln', 0, 0], ['f_gas_range', 2, 0], ['f_gas_range', 4, 0], ['f_counter', 6, 0], ...[0, 2, 4, 6].map(x => ['f_scrap_table', x, 3])].map(([id, x, y], uid) => ({ uid, id, x, y })), floor: 5 });
  const [vessel] = Object.keys(mixed.D.ITEMS).filter(mixed.D.isVessel), meal = { id: 1, name: 'a', reqLevel: 1, steps: 2, methods: ['flame', 'flame'], edibleStars: 3, darkStars: 0, materials: { rotten_beef: 1 } };
  Object.assign(mixed.state, { dishes: [meal], menu: { 1: { active: true, price: 5 } }, vault: { [vessel]: 9, rotten_beef: 99 }, seats: Array(8).fill(null), guests: [], queue: [], autoClose: false });
  for (let i = 0; i < 3; i++) mixed.state.seats[i] = { ...seat('thinking'), dishName: undefined, stages: undefined, methods: undefined, wish: null, elapsed: 9, thinkDuration: 0 };
  mixed.tick();
  assert.equal(mixed.state.seats.slice(0, 3).map(s => s?.stages?.[0].id).sort().join(), 'f_gas_range,f_gas_range,f_kiln', 'mixed stoves share the orders');
  console.log('Three stations, arrival timing, handoff and idle return passed');
  // The cook works in front of the stove, whichever way it faces, also when another side is nearer. A covered front: the nearest free side.
  for (const [rot, x, y] of [[0, 3, 2], [1, 2, 3], [2, 1, 2], [3, 2, 1]]) for (const shut of [false, true]) {
    const k = boot({ layout: [{ uid: 1, id: 'f_grill', x: 2, y: 2, rot }, { uid: 2, id: 'f_scrap_table', x: 5, y: 3, rot: 0 }, ...(shut ? [{ uid: 3, id: 'f_scrap_table', x, y, rot: 0 }] : [])], floor: 3 });
    await k.open(); k.frames(120); const at = k.where().boss, p = [Math.round(at.x), Math.round(at.y)];
    assert.equal(p + '' === x + ',' + y, !shut, `stove facing ${rot}${shut ? ', covered' : ''}: ${p}`); assert.equal(Math.abs(p[0] - 2) + Math.abs(p[1] - 2), 1, 'beside the stove');
  }
  console.log('Cooks stand in front of the stove');
  { // Two guests walk to the only table. The first to arrive on screen sits, the other waits on the spot, and a free waiter leads them out to the head of the queue.
    const d = boot({ layout: [['f_counter', 5, 0], ['f_barrel_stove', 0, 0], ['f_scrap_table', 1, 2]].map(([id, x, y], uid) => ({ uid, id, x, y })), floor: 3 });
    stock(d.state); d.D.FOOTFALL.perHour = () => 1e-9; await d.open(); d.run(3);
    const guest = uid => ({ uid, spriteId: 1, custName: 'g' + uid, custIco: '', phase: 'walking', target: 0, elapsed: 0, walkSec: 99, patienceLeft: 100, patienceMax: 100, patienceSec: 90 });
    const { cols, rows } = d.D.FLOORS[d.state.floor], check = doorOnlyAt(d, cols, rows);
    d.state.guests.push(guest(8001)); d.run(1, check); d.state.guests.push(guest(8002));
    for (let i = 0; i < 20 && !d.state.seats[0]; i++) d.run(1, check);
    assert.equal(d.state.seats[0].uid, 8001, 'the one a second ahead touches the table first');
    assert.equal(d.state.guests[0].uid, 8002); assert.equal(d.state.guests[0].phase, 'waiting');
    d.state.seats[0].wish = null; d.run(4, check); assert(d.state.guests[0].patienceLeft < 100);
    d.state.seats[0] = { ...seat('eating'), uid: 8001, eatDuration: 999, arrived: true };
    d.state.staff = [{ uid: 502, role: 'waiter', onDuty: true, shiftMorning: true, shiftEvening: true, spriteId: 10, name: 'w', skill: 3, stamina: 90, staminaMax: 90, mood: 90, loyalty: 90, wage: 1 }];
    let led = 0; for (let i = 0; i < 24 && !d.state.queue.length; i++) { d.run(1, check); led += d.state.guests[0]?.phase === 'escort'; }
    assert(led > 0, 'the waiter walks over and leads the way: ' + led);
    assert.equal(d.state.queue[0].uid, 8002); assert(d.state.queue[0].patienceLeft < 100); assert(d.said.includes('🙋'));
    console.log('Race for a table, waiting inside and escort passed');
  }
  for (const side of ['R', 'L']) for (const door of [0, .5, 1]) {      // Nothing to do: through the door to the pavement, in sight, and the queue calms down. A dirty table calls the waiter in.
    const d = boot({ layout: [['f_counter', 1, 0], ['f_barrel_stove', 0, 0], ['f_scrap_table', 1, 2]].map(([id, x, y], uid) => ({ uid, id, x, y })), floor: 2 });
    stock(d.state); d.D.FOOTFALL.perHour = () => 1e-9; Object.assign(d.state.front, { doorSide: side, door }); await d.open();
    d.state.seats[0] = { ...seat('eating'), uid: 1, eatDuration: 999, arrived: true };
    d.state.staff = ['w1', 'w2'].map((uid, i) => ({ uid, role: 'waiter', onDuty: true, shiftMorning: true, shiftEvening: true, spriteId: 10 + i, name: uid, skill: 6, stamina: 90, staminaMax: 90, mood: 90, loyalty: 90, wage: 1 }));
    d.run(6); d.state.queue = [{ uid: 9, spriteId: 1, custName: 'q', patienceLeft: 40, patienceMax: 100, patienceSec: 60, unhappy: false }];
    const { cols, rows } = d.D.FLOORS[d.state.floor], check = doorOnlyAt(d, cols, rows), out = p => p && (side === 'R' ? p.x > cols : p.y > rows);
    d.run(14, check); assert(out(d.where().w1) && out(d.where().w2), 'both waiters stand outside'); assert(d.said.includes('招客 +15%'), 'the sign tells what it brings');
    const first = d.S.px(d.where().w1.x + .5, d.where().w1.y + .5), two = d.S.px(d.where().w2.x + .5, d.where().w2.y + .5);
    for (const p of [first, two]) assert(Math.abs(p.x - 384) < 384 / 1.3 - 30, `door ${side} ${door}: in the picture, not at ${p.x}`);
    assert(Math.hypot(first.x - two.x, first.y - two.y) > 45, 'side by side, not in one spot');
    const now = d.state.queue[0].patienceLeft; d.run(5); assert(d.state.queue[0].patienceLeft > now, 'patience comes back');
    d.state.seats[0] = null; d.state.queue = []; d.state.dirtyTables = [0]; d.run(12, check); assert.equal(d.state.dirtyTables.length, 0, 'the table is cleared');
  }
  console.log('Waiters at the door passed');
  { // Back after a while: everyone stands where they are due at once and nobody who left is still walking out. A short look away changes nothing.
    const spots = d => [...new Set(d.calls.filter(x => x[0] === 'people.png').map(x => x.at.map(n => Math.round(n)).join()))];   // one entry per person
    const back = async sec => {
      const d = boot(); stock(d.state); d.D.FOOTFALL.perHour = () => 1e-9; await d.open();
      const line = from => Array.from({ length: 6 }, (_, i) => ({ uid: from + i, spriteId: 1, custName: 'q', custIco: '', patienceLeft: 100, patienceMax: 100, patienceSec: 999 }));
      d.state.queue = line(7000); d.frames(200); const before = spots(d).length;
      d.state.queue = line(7100); d.away(sec); d.frames(1); const first = spots(d); d.frames(5); const later = spots(d);
      return { extra: first.length - before, still: first.filter(s => later.includes(s)).length };
    };
    const long = await back(10), short = await back(1);
    assert.equal(long.extra, 0, 'nobody who left is still on screen: ' + long.extra); assert(long.still >= 6, 'the whole line stands in place: ' + long.still);
    assert(short.extra > 0, 'after a short look away they walk off as before'); assert(short.still < 6);
    console.log('Return after a gap passed');
  }
  const old = doorOnlyAt(o, 6, 4);
  stock(o.state); await o.open(); o.run(8);
  o.state.layout.splice(0, 1); o.run(30, old);
  for (let i = 0; i < 40; i++) { o.state.layout.push({ uid: 900 + i, id: 'f_scrap_table', x: i % 5, y: 3 }); o.run(2, old); o.state.layout.pop(); o.run(1, old); }
  o.state.layout.length = 0; o.run(10);
  // Clearing a table shows on the table top, whichever side the worker stands on, for a waiter and for a boss alone.
  for (const hired of [true, false]) for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
    const w = boot(); await w.open();
    const at = [3, 2], walls = [[0, -1], [1, 0], [-1, 0], [0, 1]].filter(([x, y]) => x !== dx || y !== dy);
    w.state.staff = hired ? [{ uid: 502, role: 'waiter', onDuty: true, shiftMorning: true, shiftEvening: true, spriteId: 10, name: 'w', skill: 3, stamina: 90, staminaMax: 90, mood: 90, loyalty: 90, wage: 1 }] : [];
    w.state.layout = [{ uid: 1, id: 'f_scrap_table', x: at[0], y: at[1], rot: 0 }, ...walls.map(([x, y], i) => ({ uid: 2 + i, id: 'f_potted_moss', x: at[0] + x, y: at[1] + y, rot: 0 }))];
    w.state.dirtyTables = [0]; w.said.length = 0;
    const who = (hired ? 'waiter' : 'boss') + ' from ' + [dx, dy];
    let seen = 0;
    w.run(12, calls => { const spot = w.S.px(at[0] + .5, at[1] + .5); for (const k of calls) if (k[0] === 'pack.webp') { seen++; assert(Math.abs(k.at[0] - spot.x) < 26 && Math.abs(k.at[1] - (spot.y - 44)) < 20, who + ' wipes at ' + k.at); } });
    assert(seen > 10, who + ' never wiped the table'); assert(!w.state.dirtyTables.includes(0), who + ' never finished');
    assert(!w.said.some(x => x === '🧽' || x === '🧹'), 'no cleaning sign beside the worker');
  }
  assert(html.includes('./iso-scene.js?v='));
  console.log('Scene passed: 240 tap points,', free, 'routes, 18 items, 26 floor sizes, walls, drag, service, full floor, old save');
})().catch(e => { console.error(e); process.exitCode = 1; });
