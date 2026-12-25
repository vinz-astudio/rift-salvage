// Run from the game root: node tests/visit.cjs
// Another player's diner at work while we visit: guests, kitchen, staff, our own order. First by the clock, then in the real live view.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};

let clock = 1.8e12, raf = null;
let drawn = null, people = null, signs = null, base = null;      // people: where each figure is drawn and from which picture; signs: where 你 is written
const pen = new Proxy({}, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'drawImage' && drawn) drawn.add([a[0].file, a[1], a[2]].join());
  if (people) {
    if (k === 'save') base = null; if (k === 'translate') base ||= a;
    if (k === 'drawImage' && base && ['people.png', 'sit.png', 'act.png', 'sit-looks.webp'].includes(a[0].file)) people.push([...base, a[0].file, a[1], a[2]]);
    if (k === 'fillText' && a[0] === '你') signs.push([a[1], a[2] + 124]);   // right above the head
  }
  for (const v of a) if (typeof v === 'number') assert(Number.isFinite(v), String(k) + ' got ' + v); return k === 'measureText' ? { width: 20 } : { addColorStop: noop }; } });
const canvas = () => ({ clientWidth: 390, clientHeight: 585, width: 0, height: 0, getContext: () => pen, addEventListener: noop, removeEventListener: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 585 }) });
const ctx = vm.createContext({ console, Date: class extends Date { static now() { return clock; } }, document: { hidden: false, createElement: canvas },
  Image: class { set src(v) { this.file = String(v).split('/').pop(); this.naturalWidth = this.naturalHeight = 100; Promise.resolve().then(() => this.onload()); } }, requestAnimationFrame: f => { raf = f; return 1; }, cancelAnimationFrame: noop });
ctx.window = ctx.globalThis = ctx;
for (const f of ['data', 'items-extra', 'recipes-ur', 'iso-scene', 'visit']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), ctx, { filename: f + '.js' });
const D = ctx.RIFT_DATA, furnitureMap = Object.fromEntries(D.FURNITURE.map(f => [f.id, f]));
const stove = D.FURNITURE.find(f => f.cat === 'stove'), other = D.FURNITURE.find(f => f.cat === 'stove' && !f.methods.some(m => stove.methods.includes(m)));

const dish = (id, methods) => ({ id, name: 'dish' + id, price: 50, recipe: { name: 'dish' + id, steps: methods.length, methods, materials: { rad_fish: 1 }, edibleStars: 3 } });
const STAFF = { nobody: [], chef: ['chef'], waiter: ['waiter'], full: ['chef', 'chef', 'waiter', 'waiter'] };
const shopOf = (crew, more = {}) => ({ uid: 'u', name: 'x', rep: 300, floor: 4, menu: [dish('a', [stove.methods[0]]), dish('b', [stove.methods[0], stove.methods[0]])], posts: {}, walls: { base: 'salvage', paper: 'none', color: 'plain', items: [] }, front: { door: .5, doorSide: 'R', style: 0, items: [] },
  layout: [['f_counter', 1, 1], [stove.id, 0, 0], [stove.id, 3, 0], ['f_scrap_table', 1, 3], ['f_scrap_table', 3, 3], ['f_scrap_table', 4, 1]].map(([id, x, y], i) => ({ uid: 'v' + i, id, x, y, rot: 0 })),
  staff: STAFF[crew].map((role, i) => ({ uid: 's' + i, role, onDuty: true, spriteId: 5 + i })), ...more });

// Everything stays consistent: one task per worker, one guest per table, one cook per stove, nobody twice.
function check(sc) {
  const workers = sc.seats.flatMap(x => x ? [x.cook, x.carrier, x.greeter].filter(Boolean) : []);
  assert.equal(new Set(workers).size, workers.length, 'a worker has two tasks: ' + workers);
  const stoves = sc.seats.filter(x => x?.cook && x.stove).map(x => x.stove);
  assert.equal(new Set(stoves).size, stoves.length, 'two cooks at one stove');
  const people = [...sc.seats.filter(Boolean), ...sc.guests, ...sc.queue, ...sc.checkoutQueue].map(x => x.uid);
  assert.equal(new Set(people).size, people.length, 'somebody is in two places');
  for (const i of sc.dirtyTables) assert(!sc.seats[i], 'a guest at a dirty table');
}

// Every look a player can choose has its own sitting pictures, in the column order the scene uses.
assert.deepEqual(Array.from(D.BOSS_LOOKS, x => x.sprite).sort((a, b) => a - b), JSON.parse(fs.readFileSync('iso-scene.js', 'utf8').match(/SIT_LOOKS = (\[[^\]]*\])/)[1]), 'a new look needs its sitting pictures (sit-looks.webp)');

(async () => {
  for (const crew of Object.keys(STAFF)) {
    const lines = [], life = ctx.RIFT_VISIT.open(shopOf(crew), t => lines.push(t)), sc = life.scene;
    assert.equal(lines.length, 0, 'what happened before we came is not told');
    assert(life.info().open && life.info().inside > 0, crew + ': guests are inside when we walk in');
    for (let i = 0; i < 600; i++) { clock += 1000; life.step(); check(sc); }
    assert(lines.filter(t => t.includes('结账')).length > 20, crew + ': guests eat and pay by the clock');
  }

  // The real live view, for every crew: people walk, cook and serve, and our own order is brought to us.
  await ctx.RIFT_SCENE.ready;
  let life, shop;
  const on = new Proxy({}, { get: (_, k) => (...a) => life.scene.on[k]?.(...a) });
  const view = () => Object.defineProperties({ diner: shop.uid, editMode: false, layout: shop.layout, posts: {}, floor: D.FLOORS[shop.floor], front: shop.front, walls: shop.walls, staff: shop.staff, furnitureMap,
    hasFullStaff: shop.staff.some(e => e.role === 'chef') && shop.staff.some(e => e.role === 'waiter') }, Object.getOwnPropertyDescriptors(life.scene));
  ctx.RIFT_SCENE.createRestaurantRenderer(canvas(), view, on);
  await new Promise(r => setTimeout(r, 0));
  let ms = 0, called = 0;
  const run = (sec, each = noop) => { for (let i = 0; i < sec * 20; i++) { ms += 50; clock += 50; const f = raf; f(ms); if (i % 20 === 19) { life.step(); check(life.scene); called += Object.values(life.scene.tasks).some(t => t.kind === 'door'); each(); } } };
  for (const crew of Object.keys(STAFF)) {
    const lines = []; shop = { ...shopOf(crew), uid: 'live-' + crew }; life = ctx.RIFT_VISIT.open(shop, t => lines.push(t));
    run(20); life.order(shop.menu[0], 13); life.order(shop.menu[1], 13);
    const mine = () => life.scene.seats.find(x => x?.me), eaten = new Set(); let gone = false, looks = new Set(); drawn = new Set();
    run(240, () => { const me = mine() || life.scene.guests.find(x => x.me); if (me) looks.add(me.spriteId); if (mine()?.phase === 'eating') eaten.add(mine().dishName); gone ||= eaten.size === 2 && !mine(); });
    assert.deepEqual([...eaten].sort(), ['disha', 'dishb'], crew + ': we are served what we ordered'); assert(gone, crew + ': and we leave afterwards'); assert.deepEqual([...looks], [13], crew + ': we look like ourselves the whole time');
    // The picture itself, not only its number: seated and eating, front or back, column 4 of the looks (people 13).
    const seen = [...drawn].map(x => x.split(',')).filter(x => x[0] === 'sit-looks.webp'); drawn = null;
    assert(seen.length && seen.every(x => x[1] === '800'), crew + ': our own look sits at the table'); assert(seen.some(x => +x[2] >= 400) && seen.some(x => +x[2] < 400), crew + ': and eats there');
    assert(!lines.some(t => t.includes('undefined')));
    assert(lines.filter(t => t.includes('结账')).length > 5, crew + ': guests pay in the live view: ' + lines.length);
  }

  // Every look, in every frame from the street to the table and back out: the figure with the sign is the player's own.
  for (const look of D.BOSS_LOOKS.map(l => l.sprite)) {
    shop = { ...shopOf('full', { rep: 900 }), uid: 'look-' + look }; life = ctx.RIFT_VISIT.open(shop); run(4);
    life.order(shop.menu[0], look);
    const at = { waiting: 0, sitting: 0, leaving: 0 };
    for (let i = 0; i < 90 * 20; i++) {
      people = []; signs = []; run(.05); if (i % 20 === 19) life.step();
      const guest = life.scene.guests.find(x => x.me), seat = life.scene.seats.find(x => x?.me);
      assert(new Set(signs.map(p => p.map(Math.round).join())).size <= 1, 'one player'); assert(signs.length || !(guest || seat), 'the sign is always there');
      if (!signs.length) { if (at.leaving) break; continue; }
      const mine = people.filter(p => Math.abs(p[0] - signs[0][0]) < .01 && Math.abs(p[1] - signs[0][1]) < .01);
      const own = ([, , file, x, y]) => file === 'people.png' ? Math.floor(x / 200) === look % 8 && Math.floor(y / 400) === Math.floor(look / 8) : file === 'sit-looks.webp' && x / 200 === [7, 8, 9, 11, 13, 15].indexOf(look);
      assert(mine.some(own), `look ${look} is drawn as ${mine.map(p => p.slice(2).join())}`);
      if (guest?.phase === 'waiting') at.waiting++; if (mine.some(p => p[2] === 'sit-looks.webp')) at.sitting++; if (!guest && !seat) at.leaving++;
    }
    people = signs = null;
    assert(at.sitting > 100 && at.leaving > 20, `look ${look}: sits and leaves ${JSON.stringify(at)}`);
  }

  // One table in a crowded diner: our patience runs down while we wait, for the table and for a slow dish, but we never leave before we have eaten.
  {
    let empty = 0;
    for (let round = 0; round < 40; round++) {
      const small = shopOf('nobody', { rep: 20, menu: [dish('slow', Array(12).fill(stove.methods[0]))] });
      small.layout = small.layout.filter(n => n.id !== 'f_scrap_table' || n.x === 1);
      const slow = ctx.RIFT_VISIT.open(small), me = () => slow.scene.seats.find(x => x?.me) || slow.scene.guests.find(x => x.me);
      slow.order(small.menu[0]); let ate = false, least = 100;
      for (let i = 0; i < 900 && !(ate && !me()); i++) {
        slow.step(); check(slow.scene);
        assert(ate || me(), 'we left hungry');
        if (me()) { least = Math.min(least, me().patienceLeft); ate ||= me().phase === 'eating'; }
      }
      assert(ate && !me(), 'we eat, then leave'); assert(least < 100, 'patience runs down'); empty += least === 0;
    }
    assert(empty > 0, 'also with no patience left');
  }

  assert(called > 20, 'idle waiters go to the door on a visit too: ' + called);

  // Nothing on the menu, or no stove for it: closed, as at home. Our own order still comes, if there is a table.
  for (const more of [{ menu: [] }, { menu: [dish('z', [other.methods[0]])] }]) {
    shop = shopOf('full', more); const shut = ctx.RIFT_VISIT.open(shop);
    for (let i = 0; i < 60; i++) shut.step();
    assert.deepEqual({ ...shut.info() }, { open: false, inside: 0, queue: 0, chefs: 2, waiters: 2 });
    if (!shop.menu.length) continue;
    shut.order(shop.menu[0]); let fed = false;
    for (let i = 0; i < 120; i++) { shut.step(); fed ||= shut.scene.seats.some(x => x?.me && x.phase === 'eating'); }
    assert(fed); assert.equal(shut.info().inside, 0);
  }
  const bare = shopOf('nobody'); bare.layout = bare.layout.slice(0, 2);
  { const none = ctx.RIFT_VISIT.open(bare); none.order(bare.menu[0]); none.step(); assert.equal(none.info().open, false); assert.equal(none.info().inside, 0); }
  console.log('Visit passed: guests, kitchen, staff and our own order, by the clock and in the live view');
})().catch(e => { console.error(e); process.exit(1); });
