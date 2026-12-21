// Run from the game root: node tests/scene.cjs
// Real game loop and real renderer against a recording canvas.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8');
for (const [, file] of sw.matchAll(/'\.\/((?:art\/)?[^'?]+\.[a-z]+)(?:\?[^']*)?'/g)) assert(fs.existsSync(file), 'missing ' + file);
for (const f of fs.readdirSync('art')) assert(sw.includes('./art/' + f), f + ' is not cached offline');

function boot(save) {
  const els = {}, calls = [], said = [], db = save ? { rift_bistro_v7: JSON.stringify(save) } : {};
  let raf = null, ms = 0, at = null;
  const finite = (k, a) => a.forEach(v => { if (typeof v === 'number') assert(Number.isFinite(v), k + ' got ' + v); });
  const ctx = new Proxy({}, {
    get: (t, k) => k in t ? t[k] : (...a) => {
      finite(String(k), a);
      if (k === 'translate') at = a;
      if (k === 'fillText') said.push(a[0]);
      if (k === 'drawImage') { calls.push([a[0].file, ...a.slice(1)]); if (a[0].file === 'people.png') calls.at(-1).at = at; }
      if (k === 'createRadialGradient') return { addColorStop: noop };
      if (k === 'measureText') return { width: String(a[0]).length * 25 };
    },
    set: (t, k, v) => (t[k] = v, true)
  });
  const get = id => els[id] ??= {
    classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: {}, dataset: {}, clientWidth: 390,
    querySelectorAll: () => [], setAttribute: noop, appendChild: noop, removeEventListener: noop, getContext: () => ctx,
    addEventListener(k, f) { (this.on ??= {})[k] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 585 })
  };
  const c = vm.createContext({
    window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console,
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k], setItem: (k, v) => { db[k] = v; } },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, requestAnimationFrame: f => { raf = f; return 1; }, cancelAnimationFrame: noop,
    Image: class { set src(v) { assert(fs.existsSync(v), v); this.file = v.split('/').pop(); this.naturalWidth = this.naturalHeight = 1; this.onload(); } }
  });
  for (const file of ['data', 'items-extra', 'recipes-ur', 'iso-scene', 'feedback', 'app']) {
    let src = fs.readFileSync(file + '.js', 'utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, 'globalThis.game = { state, D, tick: stepRestaurantTick, start: startRestaurantView };})();');
    vm.runInContext(src, c, { filename: file + '.js' });
  }
  const S = c.window.RIFT_SCENE;
  return { ...c.game, S, get, calls, said, async open() { c.game.start(); await S.ready; await null; await null; },
    frames(n) { for (let i = 0; i < n; i++) { ms += 40; calls.length = 0; raf(ms); } },
    run(sec, each) { for (let s = 0; s < sec; s++) { c.game.tick(); for (let i = 0; i < 25; i++) { ms += 40; calls.length = 0; raf(ms); each?.(calls); } } } };
}
const items = calls => calls.filter(x => x[0] === 'furn.png').map(x => x[2] / 240 * 5 + x[1] / 240);
const stock = st => {
  st.vault = { cracked_bowl: 6, rotten_beef: 1e6 };
  st.dishes = [{ id: 1, name: 'd', steps: 1, reqLevel: 1, edibleStars: 2, darkStars: 0, materials: { rotten_beef: 1 } }];
  st.menu = { 1: { active: true, price: 40 } };
};

(async () => {
  // Tap geometry, and routes that never cross furniture.
  const { px, tileAt, route, COLS, ROWS } = boot().S;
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
  let bowls = 0, least = 99, back = 0, left = 0;
  const doorOnly = calls => calls.filter(x => x[0] === 'people.png').forEach(x => {
    // Undo the projection. Strips just outside the floor may only be crossed at the door.
    const u = (x.at[0] - 334) / 50, v = (x.at[1] - 4 - 505) / 25, gx = (u + v) / 2, gy = (v - u) / 2;
    assert(!(gx < 8 && gy > 6.05 && gy < 6.8), 'walked through the front-left edge at ' + gx);
    if (gx > 8.05 && gx < 8.8 && gy < 6) assert(Math.abs(gy - 3.5) < .1, 'walked through the front-right edge at ' + gy);
    if (Math.abs(gy - 6.95) < .02 && gx > 0 && gx < 8) left++;
  });
  g.run(240, calls => {
    doorOnly(calls);
    if (items(calls).includes(18)) bowls++;
    const people = calls.filter(x => x[0] === 'people.png');
    least = Math.min(least, people.length); back += people.some(x => x[2] % 400 >= 200);
  });
  assert(bowls > 500, 'food is served'); assert(least >= 20, 'walkers and chef stay visible: ' + least); assert(back > 500);
  const orders = g.said.filter(x => x.startsWith('来份'));
  assert(orders.length > 500 && orders.every(x => x === '来份「d」！'), 'guests call out the dish');
  assert(left > 100, 'guests also arrive from the left pavement');

  const n = boot(); stock(n.state); n.state.dishes[0].name = '【UR】' + '很长的菜名'.repeat(5);
  await n.open(); n.run(20);
  const long = n.said.find(x => x.startsWith('来份'));
  assert(long.endsWith('…」！') && long.length <= 12 && !long.includes('UR'), long);

  // Every piece of furniture has its own drawing, in every tile, through the real tap handler.
  const f = boot(); await f.open();
  f.state.layout = f.D.FURNITURE.map((d, i) => ({ uid: i, id: d.id, x: i % 8, y: Math.floor(i / 8) }));
  f.frames(2);
  assert.equal([...new Set(items(f.calls))].filter(i => i < 18).length, f.D.FURNITURE.length);
  f.state.layout = []; f.state.furnitureInv = { f_scrap_table: 48 };
  f.get('btnEditLayout').onclick(); f.frames(1);
  const view = f.get('restCanvas');
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const p = px(x + .5, y + .5), e = { clientX: p.x * 390 / 768, clientY: p.y * 585 / 1152 };
    view.on.pointerdown(e); view.on.pointerup(e);
    assert.equal(f.state.layout.length, y * COLS + x + 1);
    assert.equal([f.state.layout.at(-1).x, f.state.layout.at(-1).y].join(), [x, y].join());
  }
  f.get('btnEditLayout').onclick();
  stock(f.state); f.state.upgrades.seats = 6;
  f.run(60);                                                                   // completely full floor

  // An old save with guests mid-meal, then furniture removed while they sit.
  const seat = phase => ({ custName: 'x', phase, elapsed: 0, price: 10, edibleStars: 1, darkStars: 0, patienceLeft: 50, patienceMax: 100, cookDuration: 3, deliverDuration: 2, eatDuration: 30 });
  const o = boot({ seats: [seat('eating'), seat('delivering'), null, null, null, null, null, null] });
  stock(o.state); await o.open(); o.run(8);
  o.state.layout.splice(0, 1); o.run(30, doorOnly);
  for (let i = 0; i < 40; i++) { o.state.layout.push({ uid: 900 + i, id: 'f_scrap_table', x: i % 5, y: 5 }); o.run(2, doorOnly); o.state.layout.pop(); o.run(1, doorOnly); }
  o.state.layout.length = 0; o.run(10);
  assert(html.includes('./iso-scene.js?v='));
  console.log('Scene passed: 240 tap points,', free, 'routes, 18 items, service, full floor, old save');
})().catch(e => { console.error(e); process.exitCode = 1; });
