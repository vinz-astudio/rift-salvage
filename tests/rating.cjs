// Run from the game root: node tests/rating.cjs
// Reputation is a restaurant rating (D.FAME): the last 300 guests give a score of 0 to 100, the score a deserved reputation, and the reputation
// moves towards it after every guest, up or down; falling at most 5% of what the day began with, never above 100000 by any rise.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = new Date(2027, 2, 1, 12, 0, 0).getTime();
const day = 86400e3, J = v => JSON.stringify(v);   // values made in the game's own realm are compared as JSON text
function boot(save) {
  const els = {}, db = save ? { rift_bistro_v7: JSON.stringify(save) } : {};
  const get = id => els[id] ??= { innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: true },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
  vm.runInContext('Date.now = () => wall()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, rate: rateGuest, clock: runClock, stake: stakeFame, fameForNew, decor: decorSum, readRating, info: renderDinerInfo };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  return { ...c.game, get state() { return c.game.state; }, get };
}
const g = boot(), s = g.state, D = g.D, F = D.FAME, fresh = J([s.ratings, s.rateHold]);
const copy = () => { const o = JSON.parse(J(s)); o.seenAt = now; o.lastStaffMin = Math.floor(now / 60000); return o; };   // saved now: nothing runs as hours away on load
const reset = over => Object.assign(s, { rep: 1000, ratings: '', rateHold: 0, fameDay: null, layout: [], ...over });
const times = (n, f) => { for (let i = 0; i < n; i++) f(i); };

{ // The table Vinz approved: points by stars, deserved reputation by score and back, what guests expect, how patient they are.
  assert.equal(J(F.points), '[0,10,20,28,36,43,50]');
  assert.deepEqual([0, 60, 80, 100, 120].map(F.deserved), [32, 4000, 20000, 100000, 100000]); assert.equal(F.deserved(-60), 20, 'never below 20');
  assert.deepEqual([4000, 20000, 1e5].map(r => Math.round(F.score(r) * 1e6) / 1e6), [60, 80, 100]); assert.deepEqual([0, 20, 1e6].map(F.score), [0, 0, 100]);
  for (const score of [41, 61.5, 77, 99]) assert(Math.abs(F.score(F.deserved(score)) - score) < .01, 'score is the inverse of deserved: ' + score);
  assert.deepEqual([[0, false], [1, false], [2, false], [5, false], [0, true]].map(([n, gone]) => F.content(n, gone)), [1, .5, 0, 0, 0]);
  // One guest is one mark: stars eaten (or none) and how satisfied. Dishes are the average of those who ate, satisfaction of everybody.
  const r = F.rate(F.mark(6, 1) + F.mark(0, .5) + F.mark(null, 0), 50);
  assert.equal(J(r), J({ dish: 25, happy: 15, decor: 20, score: 60, n: 3 }));
  assert.equal(J(F.rate('', 0)), J({ dish: 0, happy: 0, decor: 0, score: 0, n: 0 }), 'nobody yet: nothing but decor');
  assert.equal(F.rate(F.mark(9, 1), 0).dish, 50, 'stars clamp at 6'); assert.equal(F.rate('?!' + F.mark(2, 1), 7).score, 20 + 30 + 3.5, 'what is no mark is skipped');
  assert.equal(F.weakest({ dish: 40, happy: 10, decor: 20 }), 'happy'); assert.equal(F.weakest({ dish: 20, happy: 25, decor: 15 }), 'dish');
  assert.deepEqual([20, 1000, 4000, 20000, 1e5].map(r => +F.expect(r).toFixed(2)), [0, 0, 1, 3.25, 5]);
  assert.deepEqual([0, 4000, 1e5].map(r => +F.patience(r).toFixed(2)), [1, 1.6, 2]);
  for (const k of ['served', 'change', 'slip', 'best', 'even', 'up', 'down', 'stars', 'perMinute']) assert(!(k in F), 'gone: ' + k);
}
{ // Decor: 3 for each different piece, indoors, on the street or on the wall, at most so many of a category; the front counts once. Half the sum, 20 at most.
  const style = s.front.styleId;
  s.walls.items = []; s.front.items = []; s.front.styleId = 'wood';
  reset({ layout: [{ id: 'f_rust_cat', x: 0, y: 0 }, { id: 'f_rust_cat', x: 1, y: 0 }, { id: 'f_scrap_table', x: 2, y: 2 }, { id: 'f_counter', x: 5, y: 0 }] });
  assert.equal(g.decor(), 6, 'the same piece twice counts once, the counter not at all'); assert.equal(g.readRating().decor, 3);
  s.front.styleId = 'neon'; assert.equal(g.decor(), 9, 'a front other than the plain one counts'); s.front.styleId = 'wood';
  s.front.items = [{ id: 'o_toxic_sign', x: 5, y: 0 }, { id: 'f_rust_cat', x: 5, y: 1 }]; assert.equal(g.decor(), 9, 'street pieces count, once with those inside'); s.front.items = [];
  s.walls.items = [{ id: 'w_window', side: 'R', slot: 0 }, { id: 'w_porthole', side: 'R', slot: 2 }, { id: 'w_chef', side: 'L', slot: 0 }, { id: 'w_warning_tape', side: 'L', slot: 1 }];
  assert.equal(g.decor(), 12, 'wall pieces count, dark ones too, windows do not'); s.walls.items = [];
  s.layout = D.FURNITURE.filter(f => f.cat === 'table').map(f => ({ id: f.id, x: 0, y: 0 })); assert.equal(g.decor(), D.DECOR.each * D.DECOR.max.table, 'a category has its most');
  s.layout = D.FURNITURE.map(f => ({ id: f.id, x: 0, y: 0 })); assert(g.decor() > 40); assert.equal(g.readRating().decor, 20);
  s.front.styleId = style;
}   // the walls and the street stay empty for the numbers below
{ // A new game moves from its first guest; a rise stops at the deserved reputation.
  assert.equal(fresh, J(['', 0]), 'a new game has no guests and nothing to hold');
  reset({ rep: 20 }); g.rate(6, 1); assert(s.rep > 20, 'up from the first guest: ' + s.rep); assert.equal(s.ratings, F.mark(6, 1));
  reset({ rep: 700, ratings: F.mark(1, 1).repeat(300) }); let top = 0;   // 10 + 30: deserves 800
  times(20000, () => { g.rate(1, 1); top = Math.max(top, s.rep); });
  assert.equal(s.rep, 800); assert.equal(top, 800, 'never past it'); assert.equal(s.ratings.length, 300, 'the last 300 guests');
}
{ // Falling: at most 5% of what the day began with, the rest the next day. Never below 20.
  reset({ rep: 10000, ratings: F.mark(null, 0).repeat(300) });
  times(3000, () => g.rate(null, 0)); assert.equal(s.rep, 9500, 'one day: 5%'); assert.equal(J(s.fameDay.lost), '500');
  now += day; times(3000, () => g.rate(null, 0)); assert.equal(s.rep, 9025, 'the next day: 5% of 9500');
  reset({ rep: 25, ratings: F.mark(null, 0).repeat(300) }); times(30, () => { now += day; g.rate(null, 0); }); assert(s.rep >= 20, 'never below 20: ' + s.rep);
}
{ // Two diners: a small one that does better ends above a big one that does worse, from any start.
  const small = { stars: 5, happy: 1, layout: [] };   // 43 + 30 + 0 = 73: deserves about 11400
  const big = { stars: 2, happy: .5, layout: D.FURNITURE.filter(f => f.repBonus).map(f => ({ id: f.id, x: 0, y: 0 })) };   // 20 + 15 + 20 = 55: deserves about 2700
  const run = (start, d) => { reset({ rep: start, layout: d.layout }); times(60, () => { now += day; times(400, () => g.rate(d.stars, d.happy)); }); return s.rep; };
  for (const a of [20, 50000]) for (const b of [20, 50000]) { const ra = run(a, small), rb = run(b, big); assert(ra > rb, `small from ${a}: ${ra}, big from ${b}: ${rb}`); }
}
{ // 100000 is the top for every rise: guests, a new dish, a won duel. A save above it keeps what it has and falls by the normal rule.
  reset({ rep: 99990, ratings: F.mark(6, 1).repeat(300), layout: D.FURNITURE.filter(f => f.repBonus).map(f => ({ id: f.id, x: 0, y: 0 })) });
  g.fameForNew({ id: 77, name: 'x', edibleStars: 5, methods: ['flame'], steps: 1, materials: { rotten_beef: 1 } }); assert.equal(s.rep, 100000, 'a new dish');
  times(500, () => g.rate(6, 1)); assert.equal(s.rep, 100000, 'the best rating');
  s.rep = 99990; assert.equal(g.stake(50), 10); assert.equal(s.rep, 100000, 'a won duel');
  const high = boot({ ...copy(), rep: 150000, ratings: F.mark(1, 1).repeat(300), rateHold: 0, fameDay: null }), h = high.state;
  assert.equal(h.rep, 150000, 'nothing cuts it at load'); assert.equal(high.stake(100), 0, 'no rise above the top');
  times(3000, () => high.rate(1, 1)); assert.equal(h.rep, 142500, 'it falls by the normal rule, 5% a day');
}
{ // A save from before the rating collects its first 300 guests before its reputation moves, then the rating starts.
  const old = copy(); delete old.ratings; delete old.rateHold; delete old.fameDay; old.rep = 5000; old.layout = []; old.fameLoss = { sec: 5, left: 3 };
  const o = boot(old), t = o.state;
  assert.equal(J([t.ratings, t.rateHold, t.rep, 'fameLoss' in t]), J(['', 300, 5000, false]));
  o.info(); assert(o.get('dinerInfo').innerHTML.includes('再接待 300 位客人后开始评分'));
  times(300, () => o.rate(null, 0)); assert.equal(t.rep, 5000, 'held for 300 guests'); assert.equal(J([t.ratings.length, t.rateHold]), '[300,0]');
  o.rate(null, 0); assert(t.rep < 5000, 'then it moves: ' + t.rep);
  o.info(); const html = o.get('dinerInfo').innerHTML; assert(html.includes('评分 <b>0</b> / 100') && html.includes('名声在下降，最多每天 5%') && html.includes('菜或装潢不够好'), html);
}
{ // A duel moves reputation at once and outside the allowance; afterwards the rating brings lost points back and takes won ones off again.
  reset({ rep: 4000, ratings: F.mark(5, .5).repeat(300) });   // 43 + 15 + 3 = 61 with two pieces (decor 6)
  s.layout = [{ id: 'f_jukebox', x: 0, y: 0 }, { id: 'f_iron_booth', x: 1, y: 0 }]; const due = F.deserved(g.readRating().score);
  s.rep = due;
  g.rate(5, .5); const lost = J(s.fameDay);
  assert.equal(g.stake(-200), -200); assert.equal(J(s.fameDay), lost, 'a duel is outside the allowance');
  times(8000, () => g.rate(5, .5)); assert(s.rep > due - 60 && s.rep <= due, 'lost points come back: ' + s.rep);
  s.rep = due; s.fameDay = null; assert.equal(g.stake(200), 200);
  times(8000, () => g.rate(5, .5)); assert(s.rep < due + 60 && s.rep >= due, 'won points fade: ' + s.rep);
}
{ // The rating survives a reload; broken values are repaired, the old minute limit is dropped.
  reset({ rep: 3000, ratings: F.mark(3, 1).repeat(120) + F.mark(null, 0).repeat(5), rateHold: 7, fameDay: { day: '2027-03-09', base: 2900, lost: 12 } });
  const back = boot(copy()).state; assert.equal(J([back.ratings, back.rateHold, back.fameDay, back.rep]), J([s.ratings, 7, s.fameDay, 3000]));
  const bad = boot({ ...copy(), ratings: 'ab?Z' + 'x'.repeat(400), rateHold: 'lots', fameDay: 'nope', fameLoss: { sec: 1, left: 2 } }).state;
  assert.equal(J([bad.ratings, bad.rateHold, bad.fameDay, 'fameLoss' in bad]), J(['x'.repeat(300), 0, { day: '', base: 0, lost: 0 }, false]));
  assert.equal(J([boot({ ...copy(), ratings: 7 }).state.rateHold, boot({ ...copy(), rateHold: 999 }).state.rateHold, boot({ ...copy(), rateHold: -5 }).state.rateHold, boot({ ...copy(), rateHold: 12.7 }).state.rateHold]), '[300,300,0,12]');
  assert.equal(boot({ ...copy(), ratings: 7 }).state.ratings, '');
}
{ // Offline runs the same code: hours away of a diner that serves nobody lose at most 5% a day, across midnight too.
  const o = boot(), t = o.state;
  now = new Date(2027, 4, 1, 20, 0, 0).getTime();
  Object.assign(t, { rep: 10000, ratings: F.mark(null, 0).repeat(300), rateHold: 0, fameDay: null, gold: 0, staff: [], vault: {}, autoClose: false, autoGatherSec: -1e9, floor: 3,
    layout: [{ uid: 1, id: 'f_counter', x: 5, y: 0 }, { uid: 2, id: 'f_barrel_stove', x: 0, y: 0 }, { uid: 3, id: 'f_scrap_table', x: 2, y: 2 }],
    dishes: [{ id: 1, name: 'd', steps: 1, methods: ['flame'], edibleStars: 1, darkStars: 0, materials: { rotten_beef: 1 } }], menu: { 1: { active: true, price: 5 } },
    seats: Array(8).fill(null), queue: [], guests: [], checkoutQueue: [], dirtyTables: [], seenAt: now - 8 * 3600e3, lastStaffMin: 0 });
  t.market.chefOrder = false; t.guide.done = true;
  o.clock(); assert.equal(t.rep, 9500, 'eight hours away in one day: 5%'); assert.equal(J(t.fameDay), J({ day: '2027-05-01', base: 10000, lost: 500 }));
  now = new Date(2027, 4, 2, 4, 0, 0).getTime(); o.clock(); assert.equal(t.rep, 9025, 'across midnight: 5% of what the new day began with');
}
console.log('rating ok: table, decor, rise, fall by the day, two diners, top, old saves, duels, reload, offline');
