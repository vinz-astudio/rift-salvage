// Run from the game root: node tests/ledger.cjs   (about a minute; prints the table)
// The books of whole diners, from 3 tables to 18, with dishes of 1, 2, 3 and 5 stars. The real restaurant tick runs for two hours and the
// second one is counted: income - food ordered by the chef + change of the stock at its fair price - an hour of pay for everybody.
// No diner that is staffed for its size may lose money on dishes of two stars or more; more stars and more tables must not earn less.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), os = require('node:os'), { fork } = require('node:child_process');
const STARS = [1, 2, 3, 5];
// tables, reputation, tier of the food, pieces in a dish, steps, chefs = waiters, their skills, upgrades: chef, thrift, decor
const DINERS = [[3, 60, 0, 2, 1, 1, 3, 4, 2, 1, 0], [5, 300, 1, 3, 2, 1, 6, 6, 4, 2, 2], [7, 800, 1, 3, 2, 2, 8, 8, 6, 3, 3], [9, 1500, 2, 4, 3, 3, 9, 8, 7, 3, 3],
  [10, 3000, 2, 4, 3, 3, 9, 10, 8, 4, 4], [12, 6000, 2, 4, 3, 4, 10, 10, 9, 4, 5], [15, 12000, 3, 5, 3, 6, 10, 10, 10, 5, 6], [18, 20000, 3, 5, 3, 8, 10, 10, 10, 5, 6]];

// One hour of a small diner swings by a tenth with the luck of the guests, so those are the average of a few hours with different luck; up to 12 tables of two (10 tables: 50 to 60 thousand).
const SEEDS = [20261, 777, 4242, 91919], luck = d => d[0] < 6 ? SEEDS : SEEDS.slice(0, d[0] < 13 ? 2 : 1);
function books(diner, stars) {
  const all = luck(diner).map(seed => hour(diner, stars, seed));
  return { net: Math.round(all.reduce((n, r) => n + r.net, 0) / all.length), pay: all[0].pay };
}
function hour([tables, rep, tier, per, steps, crew, skill, wskill, chef, thrift, decor], stars, seed) {
  let now = 1.8e12;
  const noop = () => {}, els = {}, get = id => els[id] ??= { innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null,
    querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, wall: () => now, localStorage: { getItem: () => null, setItem: noop },
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: true },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
  vm.runInContext('Date.now = () => wall(); let seed = ' + seed + '; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647', c);   // the same luck in every run: a failure means the numbers changed
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let src = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') src = src.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, tick: stepRestaurantTick, market: refreshMaterialMarket }; })();');
    vm.runInContext(src, c, { filename: f });
  }
  c.game.state.open.all = true;   // the ledger counts dishes of every tier; what a level opens is tested in unlocks.cjs
  const { D, tick, market } = c.game, s = c.game.state, of = cat => Object.keys(D.ITEMS).filter(i => D.ITEMS[i].tier === tier && D.ITEMS[i].cat === cat && !i.endsWith('__up') && !D.isVessel(i));
  const dishes = ['meat', 'sea', 'plant', 'meat', 'sea', 'plant'].map((cat, k) => {
    const b = of(cat), pair = [b[k * 2 % b.length], b[(k * 2 + 1) % b.length]], materials = {};
    for (let i = 0; i < per; i++) materials[pair[i % 2]] = (materials[pair[i % 2]] || 0) + 1;
    return { id: k + 1, name: 'd' + k, reqLevel: 1, steps, methods: Array(steps).fill('flame'), edibleStars: stars, darkStars: 0, materials };
  });
  const layout = [{ id: 'f_counter', x: 3, y: 0 }, ...Array.from({ length: crew }, (_, i) => ({ id: 'f_barrel_stove', x: i ? i + 4 : 0, y: 0 })), ...Array.from({ length: tables }, (_, i) => ({ id: 'f_scrap_table', x: 1 + i % 6 * 2, y: 2 + 2 * (i / 6 | 0) }))];
  const staff = ['chef', 'waiter'].flatMap(role => Array.from({ length: crew }, (_, i) => ({ uid: role + i, role, name: role + i, skill: role === 'chef' ? skill : wskill, onDuty: true, shiftMorning: true, shiftEvening: true,
    stamina: 100, maxStamina: 100, mood: 100, loyalty: 100, greetBonus: 8, wage: D.staffWage(role, role === 'chef' ? skill : wskill) })));
  s.guide.done = true;
  Object.assign(s, { rep, gold: 1e9, floor: Math.min(D.FLOORS.length - 1, 14), layout, vault: { cracked_bowl: 99 }, staff, dishes, menu: Object.fromEntries(dishes.map(d => [d.id, { active: true, price: D.getPriceLimit(d, rep) }])),
    seats: Array(30).fill(null), guests: [], queue: [], checkoutQueue: [], dirtyTables: [], events: [], autoClose: false, wasted: 0 });
  Object.assign(s.upgrades, { chef, thrift, decor }); market();
  const worth = () => s.gold + Object.entries(s.vault).reduce((n, [i, q]) => D.isVessel(i) ? n : n + q * D.getItemBasePrice(i), 0);
  let from = 0;
  // Reputation is held where it is: these are the books of a diner at that reputation. It moves towards the rating of the last guests
  // (D.FAME); how it moves is checked in tests/rating.cjs and tests/guests.cjs.
  for (let i = 0; i < 7200; i++) { if (i === 3600) from = worth(); now += 1000; for (const e of staff) e.stamina = e.mood = 100; s.rep = rep; tick(); }
  const pay = staff.reduce((n, e) => n + e.wage, 0);
  return { net: Math.round(worth() - from - pay), pay };
}

if (process.argv[2] === 'one') process.on('message', ([id, diner, stars]) => process.send([id, books(diner, stars)]));
else {
  const jobs = DINERS.flatMap(d => STARS.map(k => [d, k])), out = []; let next = 0, left = jobs.length;
  for (let n = Math.max(1, Math.min(jobs.length, os.cpus().length - 1)); n--;) {
    const w = fork(__filename, ['one']), give = () => next < jobs.length ? w.send([next, ...jobs[next++]]) : w.disconnect();
    w.on('message', ([id, r]) => { out[id] = r; left--; give(); }); w.on('exit', code => { if (code) process.exit(1); }); give();
  }
  process.on('exit', code => {
    if (code) return; assert.equal(left, 0);
    const rows = DINERS.map((d, i) => STARS.map((_, k) => out[i * STARS.length + k]));
    console.log('gold an hour after pay | tables | pay | ' + STARS.map(k => k + ' stars').join(' | ')); DINERS.forEach((d, i) => console.log(d[0], rows[i][0].pay, ...rows[i].map(r => r.net)));
    rows.forEach((row, i) => row.forEach((r, k) => {
      const who = `${DINERS[i][0]} tables, ${STARS[k]} stars: ${r.net}`;
      if (STARS[k] > 1) { assert(r.net > 0, 'a loss: ' + who); assert(r.net > row[k - 1].net * .93, 'more stars earn less: ' + who); if (i) assert(r.net > rows[i - 1][k].net * .93, 'more tables earn less: ' + who); }
      if (STARS[k] > 2) assert(r.pay < (r.net + r.pay) * .4, 'pay eats the profit: ' + who);
      if (DINERS[i][2] > 2 && STARS[k] === 1) assert(r.net < r.pay * .5 && r.net > -r.pay, 'rare food cooked badly hardly pays the crew, but the diner is not empty: ' + who);
    }));
    console.log('Ledger passed: ' + jobs.length + ' diners');
  });
}
