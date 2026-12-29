// Run from the game root: node tests/books.cjs
// The diner's books on the upgrade page: they must add up to the gold that really moved, for the last hour and for today.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = new Date(2027, 0, 10, 12, 0, 5).getTime();
function boot(save) {
  const els = {}, db = save ? { rift_bistro_v7: JSON.stringify(save) } : {};
  const get = id => els[id] ??= { innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: true },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
  vm.runInContext('Date.now = () => wall()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, clock: runClock, book, read: readBooks, fame: readFame, move: moveFame, stake: stakeFame, info: renderDinerInfo, buy: buyWallItem };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  return { ...c.game, get state() { return c.game.state; }, get };
}
const g = boot(), s = g.state, { D } = g, min = 60e3;
const crew = role => ({ uid: role, id: role, role, name: role, skill: 5, onDuty: true, shiftMorning: true, shiftEvening: true, stamina: 100, staminaMax: 100, mood: 100, loyalty: 100, wage: 200 });
const dish = { id: 1, name: 'd', reqLevel: 1, steps: 1, methods: ['flame'], edibleStars: 3, darkStars: 2, materials: { rotten_beef: 1 } };   // two dark stars: now and then a guest is ill
s.guide.done = true; Object.assign(s, { rep: 500, gold: 1e6, floor: 4, vault: { cracked_bowl: 99 }, staff: [crew('chef'), crew('waiter')], dishes: [dish], menu: { 1: { active: true, price: 90 } }, seenAt: now, lastStaffMin: Math.floor(now / min),
  layout: [{ id: 'f_counter', x: 3, y: 0 }, { id: 'f_barrel_stove', x: 0, y: 0 }, ...[1, 3, 5].map(x => ({ id: 'f_scrap_table', x, y: 2 }))] });

// Two open hours, second by second: all gold that moved is in the books, whatever minute it moved in.
const run = sec => { for (let i = 0; i < sec; i++) { now += 1000; for (const e of s.staff) e.stamina = e.mood = 100; s.rep = 500; g.clock(); } };
const start = s.gold; run(3600);   // the big delivery of the first minute is out of the hour by now: food is looked for in the day
{ const { hour, today } = g.read(); assert.equal(today.net, s.gold - start); assert(hour.in > 0 && today.food > 0 && hour.pay > 0 && hour.fine > 0, JSON.stringify(hour)); assert.equal(hour.out, hour.food + hour.pay + hour.fine); }
run(1800); const mid = s.gold, at = g.read().today.net; run(1800);
{ const { mins, hour, today } = g.read(); assert.equal(mins, 60); assert.equal(today.net, s.gold - start); assert.equal(today.net - at, s.gold - mid); assert(hour.in < today.in * .7, 'only the last hour'); assert.equal(hour.pay, 400, 'one hour of pay for everybody'); assert(s.books.min.length <= 60); }

// Things bought once count for today only, never against the profit.
{ const before = g.read(), item = D.WALL_ITEMS.find(x => x.cost > 0); for (const k in item.craftCost) g.state.vault[k] = item.craftCost[k]; assert(g.buy(item)); const after = g.read(); assert.equal(after.big, before.big + item.cost); assert.deepEqual(after.hour, before.hour); assert.equal(after.today.net, before.today.net); }

// Hours away go to the hours they happened in: after five hours, the last hour holds a part of them only.
{ const gold = s.gold, net = g.read().today.net; now += 5 * 3600e3; g.clock(); const { hour, today } = g.read(); assert.equal(today.net - net, s.gold - gold); assert(hour.in > 0 && hour.in < (today.in) / 3); }

// A new day starts at zero, an hour of silence empties the hour, a clock set back starts again, and the card shows it all.
now += 24 * 3600e3; assert.deepEqual({ ...g.read().today }, { in: 0, food: 0, pay: 0, fine: 0, out: 0, net: 0 }); assert.equal(g.read().hour.in, 0);
g.book('in', 1234); g.book('pay', 2000); g.info(); const html = g.get('dinerInfo').innerHTML; assert(html.includes('1,234') && html.includes('净亏') && html.includes('−766'), html);
now -= 96 * 3600e3; assert.equal(g.read().mins, 1); g.book('in', 5); assert.equal(g.read().hour.in, 5);

// Older saves have no books, imported ones may hold nonsense; good ones are kept.
const old = JSON.parse(JSON.stringify(s)); delete old.books; { const o = boot(old); assert.equal(o.read().hour.net, 0); assert.equal(o.state.gold, s.gold, 'an older save loads whole'); }
const bad = boot({ ...old, books: { since: 'x', today: [-5, null], min: [null, ['a'], [5]] } }).read(); assert.equal(bad.today.net, 0); assert.equal(bad.hour.net, 0);
assert.equal(boot(JSON.parse(JSON.stringify(s))).read().hour.in, 5);

// The reputation has its own book: whatever moves it, gained less lost is the real change, and every loss has a reason.
{ const f = boot(JSON.parse(JSON.stringify(s))), t = f.state, all = { wait: 0, none: 0, poor: 0, ill: 0 };
  // Each spell starts with a fresh day's allowance for falling (D.FAME.dayShare). The rating takes its points under 'poor' or 'wait'; every unhappy guest counts under its own reason (times).
  const real = (what, n = 3600, before = noop) => { t.fameDay = null; const rep = t.rep, was = f.fame().today; for (let i = 0; i < n; i++) { now += 1000; for (const e of t.staff) e.stamina = e.mood = 100; before(); f.clock(); }
    const is = f.fame().today, by = {}; for (const k in all) { by[k] = is[k] - was[k]; all[k] += by[k]; } assert.equal(is.net - was.net, t.rep - rep, what); assert.equal(is.down, is.wait + is.none + is.poor + is.ill); return { ...by, up: is.up - was.up }; };
  now = new Date(2027, 5, 1, 8, 0, 5).getTime(); t.seenAt = now; t.lastStaffMin = Math.floor(now / min); t.rep = 500; t.menu = { 1: { active: true, price: 40 } };
  // From 320 reputation on guests want a better cook than level 5, and a dish that tastes wrong brings none: the good dishes get a good cook.
  const cook = t.staff.find(e => e.role === 'chef'), skill = cook.skill; cook.skill = 10;
  t.dishes[0].darkStars = 0; t.dishes[0].edibleStars = 5; assert(real('good dishes').up > 0); cook.skill = skill;
  t.dishes[0].edibleStars = 1; t.rep = 20000; assert(real('poor dishes').poor > 0);
  const shelf = t.vault; t.vault = {}; real('the last plates are eaten', 1200); t.rep = 20000; const none = real('sold out'), seen = f.fame().hour.times;
  assert(seen.none > 0 && !seen.ill && none.wait + none.poor > 0 && !none.none && !none.ill, 'sold out: counted under its reason, the points under what the rating lacks: ' + JSON.stringify([none, seen]));
  t.vault = shelf; const crewWas = t.staff; t.staff = []; t.rep = 20000; real('nobody to cook'); assert(f.fame().hour.times.wait > 0); t.staff = crewWas;
  t.dishes[0].edibleStars = 3; t.dishes[0].darkStars = 5; t.rep = 500; assert(real('ill guests').ill > 0);
  const rep = t.rep, away = f.fame().today.net; now += 5 * 3600e3; f.clock(); const { hour, today } = f.fame(); assert.equal(today.net - away, t.rep - rep, 'hours away'); assert(hour.down < today.down, 'the last hour only');
  t.rep = 4; const d = f.fame().today.down; f.move('ill', 10); assert.equal(t.rep, 0); assert.equal(f.fame().today.down - d, 4, 'only what was really lost');
  f.info(); assert(f.get('dinerInfo').innerHTML.includes('今天净'));
  const again = boot(JSON.parse(JSON.stringify(t))); assert.deepEqual(JSON.parse(JSON.stringify(again.state.books)), JSON.parse(JSON.stringify(t.books)), 'kept over a restart');
  const v1365 = JSON.parse(JSON.stringify(t)); delete v1365.books.fame; const o = boot(v1365); assert.equal(o.fame().today.net, 0); assert.equal(o.read().today.in, f.read().today.in); assert.equal(o.state.rep, t.rep); }
// How many times: one event is one count, however many points it took; old points have no count and are never shown as one.
{ const f = boot(JSON.parse(JSON.stringify(s))), t = f.state, json = x => JSON.stringify(x), at = () => f.fame().hour.times;
  now = new Date(2027, 7, 1, 9, 0, 5).getTime(); t.books.fame = { since: 0, day: '', today: [0, 0, 0, 0, 0], min: [] }; t.rep = 5000;
  f.move('ill', 10); f.move('ill', 10); assert.equal(json(at()), json({ wait: 0, none: 0, poor: 0, ill: 2 }), 'one poisoning = one count'); assert.equal(f.fame().hour.ill, 20);
  f.move('wait', 2); f.move('none', 1); assert.equal(json(at()), json({ wait: 1, none: 1, poor: 0, ill: 2 }), 'one loss is one event, not one per point');
  f.move('poor', 0); f.move('wait', 0); assert.equal(at().poor, 0); assert.equal(at().wait, 1, 'taking nothing counts nothing');
  t.rep = 4; f.move('ill', 10); assert.equal(t.rep, 0); assert.equal(json(at()), json({ wait: 1, none: 1, poor: 0, ill: 3 }), 'capped loss: a count, points from the reputation left'); assert.equal(f.fame().hour.ill, 24);
  f.move('ill', 10); assert.equal(at().ill, 3, 'nothing left to lose');
  f.info(); let html = f.get('dinerInfo').innerHTML; assert(html.includes('3 次 · −24') && html.includes('0 次 · 0'), html);
  t.seenAt = now; t.lastStaffMin = Math.floor(now / min);   // the clock jumped months ahead of the copied save: no hours away to run on load
  const kept = boot(JSON.parse(JSON.stringify(t))); assert.equal(json(kept.fame().hour.times), json(at()), 'counts survive a reload'); assert.equal(json(kept.state.books.fame), json(t.books.fame));
  // An old save: points, no counts. The same minute then gets new events.
  const o = JSON.parse(JSON.stringify(t)), m = Math.floor(now / min); o.books.fame = { since: m, day: o.books.fame.day, today: [0, 0, 0, 0, 0], min: [[m, 0, 0, 0, 0, 310]] };
  const old2 = boot(o); assert.equal(old2.fame().hour.times.ill, null); assert.equal(old2.fame().hour.times.wait, 0, 'no loss, no doubt');
  old2.info(); html = old2.get('dinerInfo').innerHTML; assert(html.includes('中毒 <b>−310</b>') && html.includes('等太久 <b>0 次 · 0</b>'), html);
  old2.state.rep = 5000; old2.move('ill', 10); old2.move('wait', 5); assert.equal(old2.fame().hour.times.ill, null, 'old points and a new event in one minute'); assert.equal(old2.fame().hour.times.wait, 1);
  old2.info(); html = old2.get('dinerInfo').innerHTML; assert(html.includes('中毒 <b>−320</b>') && html.includes('等太久 <b>1 次 · −5</b>'), html);
  old2.state.seenAt = now; old2.state.lastStaffMin = Math.floor(now / min);
  assert.equal(json(boot(JSON.parse(JSON.stringify(old2.state))).fame().hour.times), json(old2.fame().hour.times), 'still unknown after a reload'); }
// A new way to change the reputation must go through moveFame, or the card tells a wrong story. Knife duels (stakeFame) are the one other way: the card shows their sum of the day.
assert.equal(fs.readFileSync('app.js', 'utf8').match(/state\.rep\s*[-+]?=[^=]/g).length, 2);
{ const g = boot(); g.info(); assert(!g.get('dinerInfo').innerHTML.includes('踢馆')); g.state.rep = 500; assert.equal(g.stake(-600), -480, 'never below the floor'); assert.equal(g.stake(200), 200); assert.equal(g.state.rep, 220);
  g.state.duel.day = Math.floor((now + 28800000) / 86400000); g.state.duel.net = -50; g.info(); assert(/踢馆 <b class="loss">−50/.test(g.get('dinerInfo').innerHTML)); }
console.log('books ok');
