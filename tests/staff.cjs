// Run from the game root: node tests/staff.cjs
// Several chefs and waiters split the work: one order, table or guest per worker, one cook per stove,
// one post per hired worker, a boss alone still works one job at a time, and the talent market reaches Lv.10 chefs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const elements = {};
const get = id => elements[id] ??= {
  classList: { contains: () => false, toggle: noop, add: noop, remove: noop },
  style: {}, dataset: {}, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop
};
const c = vm.createContext({
  window: { addEventListener: noop }, navigator: { userAgent: '' },
  document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null },
  localStorage: { getItem: noop, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop,
  requestAnimationFrame: noop, cancelAnimationFrame: noop, performance, console
});
for (const file of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    globalThis.game = { get state() { return state; }, D, tick: stepRestaurantTick, plan: planStaff, tasks: staffTasks, serve: serveDish, postRoles, visiblePosts, market: generateStaffCandidate, load: loadState, minutes: stepStaffMinutes, bossJob, see: staffFrame, fixCashier, floorFree, postFree, select, crew: renderCrewPane, get draft() { return draft; } };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const g = c.game, state = g.state;
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const worker = (uid, role, skill) => ({ uid, role, name: uid, skill, onDuty: true, shiftMorning: true, shiftEvening: true, stamina: 100, mood: 100, loyalty: 100, wage: 1 });
const order = (ticket, phase = 'cooking') => ({ uid: 900 + ticket, ticket, phase, arrived: true, methods: ['flame'], stages: [{ id: 'f_barrel_stove', end: 6 }],
  cookDuration: 6, elapsed: 0, patienceSeconds: 9999, patienceMax: 100, patienceLeft: 100, custName: 'g' + ticket, dishName: 'soup', price: 10, deliverDuration: 2, eatDuration: 50 });

// Two chefs, two waiters, two stoves of the same kind, three orders.
state.layout = [{ uid: 1, id: 'f_counter', x: 3, y: 0 }, { uid: 2, id: 'f_barrel_stove', x: 0, y: 0 }, { uid: 3, id: 'f_barrel_stove', x: 1, y: 0 },
  { uid: 4, id: 'f_scrap_table', x: 0, y: 2 }, { uid: 5, id: 'f_scrap_table', x: 2, y: 2 }, { uid: 6, id: 'f_scrap_table', x: 3, y: 2 }];
state.staff = [worker('c1', 'chef', 4), worker('c2', 'chef', 9), worker('w1', 'waiter', 3), worker('w2', 'waiter', 3)];
state.upgrades.thrift = 0; state.queue = []; state.checkoutQueue = []; state.dirtyTables = [];
state.seats = [order(1), order(2), order(3)];
g.plan();
const cooks = state.seats.map(s => s.cook);
same(cooks.slice(0, 2).sort(), ['c1', 'c2'], 'the two oldest orders go to the two chefs');
assert(!cooks[2], 'a third order waits: no third chef');
assert.notEqual(state.seats[0].stove, state.seats[1].stove, 'each chef has a stove of their own');
assert.equal(state.seats[1].cookSkill, 9, 'the dish remembers who cooked it');
g.tick();
assert(state.seats[0].elapsed > 0 && state.seats[1].elapsed > 0 && !state.seats[2].elapsed, 'two orders cook at the same time');

// Ready dishes go to different waiters; free waiters clear different tables.
for (let i = 0; i < 6; i++) g.tick();
const carriers = state.seats.filter(s => s?.phase === 'delivering').map(s => s.carrier);
assert.equal(carriers.length, 2); assert.notEqual(carriers[0], carriers[1], 'two waiters carry two different dishes');
assert.equal(state.seats[2].cook && state.seats[2].phase, 'cooking', 'the third order gets a chef as soon as one is free');
state.seats = [null, null, null, null]; state.dirtyTables = [0, 1, 2]; state.cleaners = {};
g.plan();
const cleaners = Object.values(state.cleaners);
same(cleaners.slice().sort(), ['w1', 'w2'], 'each waiter clears a different table'); assert.equal(Object.keys(state.cleaners).length, 2);
const t = g.tasks();
assert.equal(t.w1.kind, 'clean'); assert.notEqual(t.w1.table, t.w2.table);
g.tick();
assert.equal(state.dirtyTables.length, 3, 'cleaning takes more than one second');
for (let i = 0; i < 4; i++) g.tick();
assert(state.dirtyTables.length <= 1, 'two tables are cleared at the same time');

// Two new guests are greeted by two waiters.
state.dirtyTables = []; state.cleaners = {};
state.seats = [{ uid: 1, arrivedSeq: 1, phase: 'thinking', arrived: true, elapsed: 0, thinkDuration: 9 }, { uid: 2, arrivedSeq: 2, phase: 'thinking', arrived: true, elapsed: 0, thinkDuration: 9 }];
g.plan();
assert.notEqual(state.seats[0].greeter, state.seats[1].greeter); assert(state.seats[0].greeter && state.seats[1].greeter);

// Nearest first: the waiter standing by a table clears it, the chef by a stove uses it.
// Tables 0, 1, 2 stand at (0,2), (2,2), (3,2); stoves at (0,0) and (1,0).
state.seats = [null, null, null, null]; state.dirtyTables = [0, 2]; state.cleaners = {};
g.see({ cook: new Set(), clean: new Set(), pos: { w1: { x: 3, y: 3 }, w2: { x: 0, y: 3 } } });
g.plan();
assert.equal(state.cleaners[2], 'w1', 'w1 stands by table 2 and clears it'); assert.equal(state.cleaners[0], 'w2', 'w2 stands by table 0 and clears it');
state.dirtyTables = [1]; state.cleaners = {};
g.see({ cook: new Set(), clean: new Set(), pos: { w1: { x: 2, y: 3 }, w2: { x: 0, y: 3 } } });
g.plan(); assert.equal(state.cleaners[1], 'w1', 'one dirty table: the nearer waiter goes, not the first in the list');
state.dirtyTables = []; state.cleaners = {};
state.seats = [order(1)];
g.see({ cook: new Set(), clean: new Set(), pos: { c1: { x: 4, y: 4 }, c2: { x: 1, y: 1 } } });
g.plan();
assert.equal(state.seats[0].cook, 'c2', 'the chef nearer to a free stove takes the order'); assert.equal(state.seats[0].stove, 3, 'and uses the stove nearest to that chef');
state.seats = [order(1, 'delivering')]; state.seats[0].stove = 2;
g.see({ cook: new Set(), clean: new Set(), pos: { w1: { x: 3, y: 3 }, w2: { x: 0, y: 1 } } });
g.plan(); assert.equal(state.seats[0].carrier, 'w2', 'the waiter nearer to the finished dish carries it');
g.see({ cook: new Set(), clean: new Set(), pos: {} });

// A boss alone still does one job at a time.
state.staff = []; state.seats = [order(1), order(2)]; state.cleaners = {};
g.plan();
assert.equal(state.seats[0].cook, 'boss'); assert(!state.seats[1].cook);
assert.equal(g.bossJob(), state.seats[0]);

// Posts: one per hired worker of that role, at least one each.
same(g.postRoles().map(r => r.id), ['boss', 'chef', 'waiter']);
state.staff = [worker('c1', 'chef', 1), worker('c2', 'chef', 1), worker('w1', 'waiter', 1), worker('w2', 'waiter', 1), worker('w3', 'waiter', 1)];
same(g.postRoles().map(r => r.id), ['boss', 'chef', 'chef2', 'waiter', 'waiter2', 'waiter3']);
state.posts = { boss: null, chef: null, waiter: null, chef2: { x: 1, y: 1, rot: 0 }, chef3: { x: 2, y: 1, rot: 0 } };
same(Object.keys(g.visiblePosts()), ['boss', 'chef', 'chef2', 'waiter', 'waiter2', 'waiter3'], 'posts beyond the hired count stay hidden');
assert.equal(g.visiblePosts().chef2.x, 1);

// Cooking or stars below what the guest expects: a sick face. Only weak cooking is a slip; the stars count in the rating by themselves (rating.cjs).
for (const rep of [20, 100, 400, 1000, 4000, 20000]) for (const edibleStars of [0, 1, 2, 3, 4, 5]) {
  state.rep = rep; const seat = { uid: 1, phase: 'delivering', carrier: 'w', cookSkill: 0, edibleStars, darkStars: 0, isDark: false }; g.serve(seat);
  assert.equal(seat.tasteResult, 'broken', [rep, edibleStars].join()); same(seat.slips, ['taste']);
  const well = { uid: 2, phase: 'delivering', carrier: 'w', cookSkill: 10, edibleStars, darkStars: 0, isDark: false }; g.serve(well);
  assert.equal(well.tasteResult, edibleStars < g.D.FAME.expect(rep) - .25 ? 'broken' : 'love', 'good cook ' + [rep, edibleStars].join()); assert.equal((well.slips || []).length, 0, 'the face is no slip');
}
// Talent market: high reputation brings chefs up to the Lv.10 cap; so do waiters.
// Rule changed in v14.08: the market's best ability is 2 + diner level (tests/staff-special.cjs); this block is about a save with everything open.
const wasAll = state.open.all; state.open.all = true;
let top = 0, low = 99, waiterTop = 0;
for (let i = 0; i < 400; i++) {
  top = Math.max(top, g.market('chef', 2000, i, new Set()).skill);
  low = Math.min(low, g.market('chef', 0, i, new Set()).skill);
  waiterTop = Math.max(waiterTop, g.market('waiter', 2000, i, new Set()).skill);
}
assert.equal(top, g.D.UPGRADES.chef.max, 'a famous diner can hire a Lv.10 chef'); assert(low <= 2); assert.equal(waiterTop, g.D.CREW_TOP); assert(g.market('waiter', 0, 1, new Set()).skill <= 6);
state.open.all = wasAll;
// Guests never expect more than Lv.9 from the chef.
assert(g.D.getExpectedChefSkill(1e6) + 1 <= 9);
console.log('Staff passed: split orders, stoves, carrying, cleaning, greeting, posts, market');
{ // The cashier tile is always the tile right behind the counter. Nothing else may stand there, and turning skips blocked sides.
  const keep = { layout: state.layout, floor: state.floor, posts: state.posts };
  state.floor = 0;                                         // 4 x 3
  const ct = { uid: 50, id: 'f_counter', x: 0, y: 0, rot: 0 };   // rot 0 puts the back at x -1, outside the diner
  state.layout = [ct, { uid: 51, id: 'f_barrel_stove', x: 0, y: 1 }];
  state.posts = { boss: null, chef: null, waiter: null };
  g.fixCashier(state);
  const t = g.D.cashierTile(ct);
  assert(t.x >= 0 && t.y >= 0 && t.x < 4 && t.y < 3, 'old save: counter turned so its cashier tile is inside');
  assert(!state.layout.some(n => n.x === t.x && n.y === t.y), 'old save: cashier tile is free');
  assert(!g.floorFree(t.x, t.y) && !g.postFree(t.x, t.y, 'chef'), 'no furniture or stand spot on the cashier tile');
  const boxed = { uid: 60, id: 'f_counter', x: 0, y: 0, rot: 0 };
  state.layout = [boxed, { uid: 61, id: 'f_barrel_stove', x: 1, y: 0 }, { uid: 62, id: 'f_barrel_stove', x: 0, y: 1 }];
  g.fixCashier(state);
  const bt = g.D.cashierTile(boxed);
  assert(bt.x >= 0 && bt.y >= 0 && bt.x < 4 && bt.y < 3 && !state.layout.some(n => n.x === bt.x && n.y === bt.y), 'old save: a boxed-in counter moves');
  state.layout = [ct, { uid: 52, id: 'f_barrel_stove', x: 2, y: 1 }];
  Object.assign(ct, { x: 2, y: 2, rot: 1 });               // back at (2,1) is blocked
  g.select(ct); get('draftTurn').onclick();
  const nt = g.D.cashierTile(ct);
  assert(ct.rot !== 1 && !state.layout.some(n => n.x === nt.x && n.y === nt.y) && nt.x < 4 && nt.y < 3, 'turning skips sides whose cashier tile is blocked');
  g.select(null);
  Object.assign(state, keep);
  console.log('Cashier tile behind the counter passed');
}

{ // A name goes with the picture, new or from an old save.
  const N = g.D.STAFF_NAMES, all = Object.values(N).flat(), looks = [...g.D.CHEF_LOOKS, ...g.D.WAITER_LOOKS];
  assert.equal(new Set(all).size, all.length, 'every name belongs to one picture');
  for (const l of looks) assert(N[l]?.length >= 4, 'names for look ' + l);
  for (let k = 0; k < 300; k++) {
    const used = new Set(), team = Array.from({ length: 12 }, (_, i) => g.market(i % 2 ? 'chef' : 'waiter', 500, i, used));
    assert(team.every(t => N[t.spriteId].includes(t.name)), 'the name suits the picture');
    assert.equal(new Set(team.map(t => t.name)).size, 12, 'no name twice');
  }
  const crowd = new Set(), many = Array.from({ length: 30 }, (_, i) => g.market('chef', 500, i, crowd));
  assert(many.every(t => N[t.spriteId].includes(t.name.split('#')[0])) && crowd.size === 30, 'a number when the names run out');
  const who = (id, name, spriteId, role = 'chef') => ({ ...worker(id, role, 3), id, name, spriteId });
  const old = { boxes: [], staff: [who('mkt_chef_1_0', '椒盐小妹', 1), who('mkt_chef_1_1', '老铁', 1), who('mkt_chef_1_2', '老铁#3', 1), who('chef_ember', '余烬艾琳', 7)],
    staffMarket: { hourIdx: 1, list: [who('mkt_chef_1_0', '椒盐小妹', 1), who('mkt_waiter_1_3', '礼貌阿文', 12, 'waiter')] },
    dishes: [{ id: 1, name: 'x', materials: { blue_corn: 4 }, steps: 1, edibleStars: 1, darkStars: 0, methods: ['flame'] }], menu: { 1: { active: true, price: 0 } } };
  old.menu[1].price = g.D.oldSuggestedPrice(old.dishes[0]);
  for (const mark of [{}, { priceV: 2 }]) {                // 2: saved once by v13.59
    const s = g.load(JSON.stringify({ ...old, ...mark })), [a, b, c3, d] = s.staff;
    assert(N[1].includes(a.name) && a.name !== '老铁' && a.spriteId === 1, 'the picture stays, the name changes: ' + a.name);
    same([b.name, c3.name, d.name], ['老铁', '老铁#3', '余烬艾琳'], 'names that fit stay');
    assert.equal(s.staffMarket.list[0].name, a.name, 'the same person in the market'); assert(N[12].includes(s.staffMarket.list[1].name));
    assert.equal(s.menu[1].price, g.D.getDishMaxPrice(old.dishes[0]), 'a price never touched moves to the new one');
    s.staff[0].name = 'Miner'; assert.equal(g.load(JSON.stringify(s)).staff[0].name, 'Miner', 'only once, also after a change of language');
  }
  console.log('Staff names passed');
}

{ // Pay rises steeply with skill. People hired before v13.60 get the new pay once, with what their trait asked for.
  const { staffWage, WAGE, AWAY } = g.D, pay = Array.from({ length: 10 }, (_, i) => staffWage('chef', i + 1));
  assert(pay[0] < 60 && pay[8] > 2500 && pay.every((n, i) => !i || n > pay[i - 1] * 1.5), pay.join());
  const at = (id, role, skill, wage) => ({ ...worker(id, role, skill), id, wage, staminaMax: 60, greetBonus: role === 'waiter' ? .5 : 0 });
  const old = { boxes: [], staff: [at('mkt_chef_1_0', 'chef', 9, 159), at('mkt_chef_1_1', 'chef', 9, 231), at('chef_rift', 'chef', 9, 360), at('mkt_waiter_1_0', 'waiter', 1, 48)],
    staffMarket: { hourIdx: 1, list: [{ ...at('mkt_chef_1_9', 'chef', 5, 103), hireFee: 330 }] } };
  const s = g.load(JSON.stringify(old)), [plain, star, first, waiter] = s.staff.map(e => e.wage);
  assert(Math.abs(plain - pay[8]) < pay[8] * .02 && star > plain * 1.4 && first === pay[8] && waiter < 60, [plain, star, first, waiter].join());
  assert.equal(s.staffMarket.list[0].hireFee, Math.round(s.staffMarket.list[0].wage * WAGE.fee)); assert(s.payGrace > Date.now(), 'a day to get used to it');
  // The 5 levels of a waiter became 10: the same person, twice the level, the same pay and work; only once.
  same(s.staff.map(e => e.skill), [9, 9, 9, 2]); same(g.load(JSON.stringify(s)).staff.map(e => e.skill), [9, 9, 9, 2]);
  for (let n = 1; n <= 5; n++) assert.equal(staffWage('waiter', 2 * n), Math.round(40 * 2.1 ** (n - 1)));
  same(g.load(JSON.stringify(s)).staff.map(e => e.wage), s.staff.map(e => e.wage), 'only once');
  assert.equal(g.load(null).waiterV, 1); assert.equal(g.load(null).wageV, 1, 'a new game has the new pay from the start'); assert(AWAY.rate < 1);
  // Whoever takes the evening shift as well after the morning was paid pays that hour once; on the first day of the raise nobody leaves over wages.
  const H = 500000, both = { ...worker('p', 'chef', 5), wage: 100, lastPaidDay: H, shiftEvening: false }, paid = [];
  Object.assign(state, { gold: 1e6, staff: [both], lastStaffMin: H * 60, payGrace: 0 });
  for (let m = H * 60 + 1; m <= (H + 4) * 60; m++) { const was = state.gold; if (m === (H + 1) * 60 + 35) both.shiftEvening = true; g.minutes(m * 60000); if (state.gold < was) paid.push(m - H * 60); }
  same(paid, [90, 180, 240], 'once an hour');
  const rested = { stamina: 100, mood: 100, loyalty: 100 }; Object.assign(both, rested); Object.assign(state, { gold: 0, payGrace: Date.now() + 1e6 }); g.minutes((H + 5) * 3600e3); assert.equal(both.loyalty, 100); state.payGrace = 0; Object.assign(both, rested); g.minutes((H + 6) * 3600e3); assert.equal(both.loyalty, 70);
  // A wage paid on time gives 1 loyalty back, never above 100.
  Object.assign(state, { gold: 1e6 }); Object.assign(both, { stamina: 100, mood: 100 }); g.minutes((H + 7) * 3600e3); assert.equal(both.loyalty, 71); Object.assign(both, rested); g.minutes((H + 8) * 3600e3); assert.equal(both.loyalty, 100);
  console.log('Pay passed');
}

// The crew pane, seen as a manager: filter by job and shift, sort by skill, wage, value, loyalty or stamina.
{
  const pane = get('restCrewPane'), names = () => [...pane.innerHTML.matchAll(/<b>(\w+) <small/g)].map(m => m[1]);
  const emp = (uid, role, skill, wage, m, e, loyalty) => ({ ...worker(uid, role, skill), wage, shiftMorning: m, shiftEvening: e, loyalty, onDuty: false, restStartMin: null });
  state.staff = [emp('Ann', 'chef', 4, 200, true, false, 80), emp('Bo', 'waiter', 10, 400, false, true, 30), emp('Cy', 'chef', 9, 3000, true, true, 60), emp('Di', 'waiter', 3, 60, false, false, 90)];
  state.crewView = undefined; g.crew();
  same(names(), ['Ann', 'Bo', 'Cy', 'Di'], 'first look: order of hiring');
  assert(pane.innerHTML.includes('早班：厨师 2 · 服务员 0（缺人，老板顶上）') && pane.innerHTML.includes('晚班：厨师 1 · 服务员 1<'), 'each shift counts its chefs and waiters; a shift without a waiter is flagged');
  Object.assign(state.crewView, { sort: 'skill', dir: -1 }); g.crew();
  same(names(), ['Bo', 'Cy', 'Ann', 'Di'], 'best first, both jobs up to Lv.10');
  Object.assign(state.crewView, { sort: 'wage', dir: 1 }); g.crew();
  same(names(), ['Di', 'Ann', 'Bo', 'Cy'], 'cheapest first');
  Object.assign(state.crewView, { sort: 'loyalty', dir: 1 }); g.crew();
  same(names(), ['Bo', 'Cy', 'Ann', 'Di'], 'least loyal first: who may leave');
  Object.assign(state.crewView, { sort: 'value', dir: -1 }); g.crew();
  const v = e => g.D.staffWage(e.role, e.skill) / e.wage, want = state.staff.slice().sort((a, b) => v(b) - v(a)).map(e => e.uid);
  same(names(), want, 'value: market pay for that skill against the pay');
  Object.assign(state.crewView, { sort: 'hire', dir: 1, role: 'chef' }); g.crew();
  same(names(), ['Ann', 'Cy'], 'chefs only');
  Object.assign(state.crewView, { role: '', shift: 'evening' }); g.crew(); same(names(), ['Bo', 'Cy'], 'evening shift');
  // Each key says how many it would list next to the choice in the other row; the pay leaves out who has no shift.
  const keys = kind => [...pane.innerHTML.matchAll(new RegExp(`data-crew-${kind}="\\w*" [^>]*>[^<]*?(\\d+)</button>`, 'g'))].map(m => +m[1]), note = () => pane.innerHTML.match(/filter-note">(.*?)<\/div>/)[1].replace(/<[^>]*>/g, '');
  same(keys('role'), [2, 1, 1], 'jobs are counted within the evening shift'); same(keys('shift'), [4, 2, 2, 1, 1], 'shifts are counted within all jobs');
  assert(/显示 2 人，全店共 4 人.*这 2 人 3400，全店 3600$/.test(note()), 'pay of those listed and of the whole crew, without Di who is off: ' + note());
  Object.assign(state.crewView, { role: 'chef', shift: '' }); g.crew(); same(keys('role'), [4, 2, 2]); same(keys('shift'), [2, 2, 1, 1, 0], 'shifts are counted within the chefs');
  Object.assign(state.crewView, { role: '', shift: '' }); g.crew(); assert(/全店共 4 人 · 每小时薪水 3600$/.test(note()), note());
  // What the bar says is what the till pays in one hour: once for one shift, once for both, nothing off the rota.
  { const was = state.staff, gold = state.gold, last = state.lastStaffMin, H = 500000 * 60; state.staff = was.map(e => ({ ...e, stamina: 1e4 })); state.gold = 1e6; state.lastStaffMin = H - 1;
    g.minutes((H + 180) * 60000); const before = state.gold; g.minutes((H + 240) * 60000); assert.equal(before - state.gold, 3600, 'the bar and the till agree'); Object.assign(state, { staff: was, gold, lastStaffMin: last }); }
  state.crewView.shift = 'both'; g.crew(); same(names(), ['Cy'], 'both shifts');
  state.crewView.shift = 'none'; g.crew(); same(names(), ['Di'], 'off the rota');
  assert(/data-s-fire="3"/.test(pane.innerHTML), 'keys still point at the place in the staff list, not the place on screen');
  state.staff.pop(); g.crew();
  assert.equal(state.crewView.shift, '', 'a filter that matches nobody goes back to all'); same(names(), ['Ann', 'Bo', 'Cy']);
  state.crewView = { role: 'x', sort: 'nope', dir: 7 }; g.crew(); same(names(), ['Ann', 'Bo', 'Cy'], 'a bad saved view falls back to the default');
  console.log('Crew sort passed');
}
