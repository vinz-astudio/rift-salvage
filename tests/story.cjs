// Run from the game root: node tests/story.cjs
// Stories told in the real live view: every piece waits for a tap, also the last one, and the diner goes on meanwhile.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {};
let clock = 1.8e12, raf = null, base = null, view = null, people = [], bubble = null;
const LINES = ['piece one', 'piece two', 'the last piece'];
const pen = new Proxy({}, { get: (t, k) => k in t ? t[k] : (...a) => {
  if (k === 'setTransform') view = a;
  if (k === 'save') base = null; if (k === 'translate') base ||= a;
  if (k === 'drawImage' && base && ['people.png', 'sit.png', 'act.png', 'travelers.webp'].includes(a[0].file)) people.push(base);
  if (k === 'fillText' && (LINES.includes(a[0]) || a[0] === 'small talk')) bubble = { text: a[0], at: base, keys: [] };
  else if (k === 'fillText' && bubble && !bubble.done) bubble.keys.push(a[0]);
  if (k === 'restore' && bubble) bubble.done = true;
  return k === 'measureText' ? { width: 20 } : { addColorStop: noop };
} });
const hear = {}, box = { left: 0, top: 0, width: 390, height: 585 };
const canvas = main => ({ clientWidth: 390, clientHeight: 585, width: 0, height: 0, getContext: () => main ? pen : new Proxy({}, { get: (t, k) => k in t ? t[k] : () => k === 'measureText' ? { width: 20 } : { addColorStop: noop } }), addEventListener: (n, f) => { if (main) hear[n] = f; }, removeEventListener: noop, getBoundingClientRect: () => box });
const ctx = vm.createContext({ console, setTimeout, clearTimeout, Date: class extends Date { static now() { return clock; } }, document: { hidden: false, createElement: () => canvas() },
  Image: class { set src(v) { this.file = String(v).split('/').pop(); this.naturalWidth = this.naturalHeight = 100; Promise.resolve().then(() => this.onload()); } }, requestAnimationFrame: f => { raf = f; return 1; }, cancelAnimationFrame: () => { raf = null; } });
ctx.window = ctx.globalThis = ctx;
vm.runInContext('let seed=5; Math.random=()=>(seed=seed*16807%2147483647)/2147483647', ctx);
for (const f of ['data', 'items-extra', 'recipes-ur', 'iso-scene']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), ctx, { filename: f + '.js' });
const D = ctx.RIFT_DATA, S = ctx.RIFT_SCENE;
let tale = true, said = [];
ctx.RIFT_TALK = { chat: () => null, say(who, voice) {
  said.push(who.role);
  if (!tale) return { text: 'small talk', more: false, seconds: 3 };
  const n = voice.story ? voice.part : 0, more = n < 2;
  voice.story = more ? 'x' : null; voice.part = n + 1;
  return { text: LINES[n], more, end: !more, seconds: 3 };
} };

(async () => {
  await S.ready;
  const guest = phase => ({ uid: 'g1', phase, spriteId: 1, elapsed: 5, patienceLeft: 9, patienceMax: 9, dishName: 'Soup', price: 9 });
  const st = { diner: 'a', editMode: false, floor: D.FLOORS[0], front: { door: .5, doorSide: 'R', style: 0, items: [] }, walls: { base: 'salvage', paper: 'none', color: 'plain', items: [] }, posts: {}, staff: [], queue: [], guests: [], checkoutQueue: [], seats: [null], bossOut: true,
    furnitureMap: Object.fromEntries(D.FURNITURE.map(f => [f.id, f])), layout: [['f_counter', 1, 1], ['f_scrap_table', 3, 3]].map(([id, x, y], i) => ({ uid: 'v' + i, id, x, y, rot: 0 })) };
  const live = S.createRestaurantRenderer(canvas(true), () => st, new Proxy({}, { get: () => noop }));
  await new Promise(r => setTimeout(r, 0));
  let ms = 0;
  const run = (sec, each = noop) => { for (let i = 0; i < sec * 20; i++) { ms += 50; clock += 50; people = []; bubble = null; raf(ms); each(); } };
  const tap = ([x, y]) => {                                 // a spot of the picture, back to the screen
    const k = view, el = 390 / live_px;
    const e = { clientX: (k[0] * x + k[4]) * el, clientY: (k[3] * y + k[5]) * el };
    hear.pointerdown(e); hear.pointerup(e);
  };
  const live_px = S.W * Math.round(1e6 * (/SCALE = ([\d.]+)/.exec(fs.readFileSync('iso-scene.js', 'utf8'))?.[1] || 1)) / 1e6;
  const body = p => [p[0], p[1] - 60], onBubble = () => [bubble.at[0], bubble.at[1] - 22];
  const seen = p => { const x = (view[0] * p[0] + view[4]) / live_px, y = (view[3] * p[1] + view[5]) / (live_px * 1.5); return x > .1 && x < .9 && y > .2 && y < .9; };
  const walker = () => { for (let i = 0; i < 100; i++) { run(.5); const p = people.find(seen); if (p) return p; } throw Error('nobody in sight'); };

  // 1. Ordinary words still go by themselves.
  tale = false; tap(body(walker())); run(.1); assert.equal(bubble?.text, 'small talk'); run(4); assert.equal(bubble, null);

  // 2. A story on the street: every piece waits, the end shows its key and closes with a tap on the bubble. Others keep walking.
  tale = true; tap(body(walker()));
  run(.1); assert.equal(bubble?.text, LINES[0]); run(120); assert.equal(bubble?.text, LINES[0], 'a piece waits');
  tap(onBubble()); run(.5); assert.equal(bubble.text, LINES[1]); tap(onBubble()); run(.5); assert.equal(bubble.text, LINES[2]);
  assert(bubble.keys.includes('关闭') && bubble.keys.includes('— 完 —'), 'the end looks like one: ' + bubble.keys);
  const spot = [...bubble.at], still = new Map(); let most = 0;
  run(300, () => { assert.equal(bubble?.text, LINES[2], 'the end waits'); assert.deepEqual(bubble.at, spot, 'the teller stands');
    const now = new Set(people.map(p => p.map(v => v.toFixed(1)).join())); for (const k of still.keys()) if (!now.has(k)) still.delete(k); for (const k of now) { still.set(k, (still.get(k) || 0) + 1); } most = Math.max(most, [...still.values()].filter(n => n > 20 * 40).length); });
  assert(most <= 1, 'nobody else is held up for long: ' + most);
  const n = said.length; tap(onBubble()); run(.1); assert.equal(bubble, null, 'closed'); assert.equal(said.length, n, 'and nothing new is said');
  // Everybody back in line: walkers of a lane keep their distance again.
  run(60);

  // 3. A tap on the teller closes the end as well.
  let who = walker(); tap(body(who)); run(.1); tap(onBubble()); run(.1); tap(onBubble()); run(.1); assert.equal(bubble.text, LINES[2]);
  tap([bubble.at[0], bubble.at[1] + 70]); run(.1); assert.equal(bubble, null, 'closed by a tap on the person');

  // 4. A guest in the middle of a story sits down, eats, pays and goes. The diner never waits for it, and the story goes on outside.
  st.guests = [{ ...guest('walking'), target: 0, elapsed: 5 }]; run(2);
  const g = S.px(...(() => { const c = [3.5, 3.5]; return c; })()), nearest = () => [...people].sort((a, b) => Math.hypot(a[0] - g.x, a[1] - g.y) - Math.hypot(b[0] - g.x, b[1] - g.y))[0];
  tap(body(nearest())); run(.1); assert.equal(bubble?.text, LINES[0]);
  st.guests = []; st.seats = [guest('thinking')]; run(5); assert.equal(bubble?.text, LINES[0], 'seated'); assert.equal(said.at(-1), 'walk');
  tap(onBubble()); run(.2); assert.equal(bubble.text, LINES[1]); assert.equal(said.at(-1), 'think');
  st.seats = [null]; st.checkoutQueue = [{ ...guest(), pay: 9 }]; run(5); assert.equal(bubble?.text, LINES[1], 'at the counter'); const inside = bubble.at;
  st.checkoutQueue = []; run(20); assert.equal(bubble?.text, LINES[1], 'on the way out'); const out = [...bubble.at]; assert.notDeepEqual(out, [...inside]);
  run(60); assert.deepEqual([...bubble.at], out, 'waits on the pavement');
  tap(onBubble()); run(.2); assert.equal(bubble.text, LINES[2]); run(60); assert.equal(bubble.text, LINES[2]);
  tap(onBubble()); run(.2); assert.equal(bubble, null); run(30);

  // 5. Another page, building, or another diner: the bubble is gone and the story starts over.
  for (const leave of [() => { live.active(false); live.active(true); }, () => { st.editMode = true; run(.2); st.editMode = false; }, () => { st.diner += 'b'; }]) {
    tap(body(walker())); run(.1); assert.equal(bubble?.text, LINES[0]); tap(onBubble()); run(.1); assert.equal(bubble.text, LINES[1]);
    leave(); run(.2); assert.equal(bubble, null, 'gone');
  }
  console.log('Stories in the live view passed: they wait for the player, the diner does not');
})().catch(e => { console.error(e); process.exitCode = 1; });
