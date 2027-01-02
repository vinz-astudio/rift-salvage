// Run from the game root: node tests/guests.cjs
// Guests without a seat: who gets a table, waiting inside, waiters who help, and every way to lose reputation.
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
    globalThis.game = { get state() { return state; }, D, tick: stepRestaurantTick, plan: planStaff, tasks: staffTasks, touch: touchTable, admit: admitGuest, fresh: newGuest, see: staffFrame, frame: kitchenFrame, defaults: defaultState, fameForNew, fameForRecipe, guestsPerHour };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const { state, D, tick, plan, tasks, touch, admit, fresh, see } = c.game;
const flow = { ...D.FOOTFALL };
const worker = (uid, role) => ({ uid, role, name: uid, skill: 3, onDuty: true, shiftMorning: true, shiftEvening: true, stamina: 100, mood: 100, loyalty: 100, wage: 1 });
const eating = uid => ({ uid, phase: 'eating', arrived: true, elapsed: 0, eatDuration: 999, custName: 'e' + uid, dishName: 'd', price: 10 });
const cooking = () => ({ uid: 700, ticket: 1, phase: 'cooking', needsStove: true, arrived: true, methods: ['flame'], stages: [{ id: 'f_barrel_stove', end: 6 }], cookDuration: 6, elapsed: 0, patienceSeconds: 100, patienceMax: 100, patienceLeft: 100, custName: 'c', dishName: 'd', price: 10 });
// Nobody new arrives unless a check asks for it.
function setup({ tables = 2, staff = [], beef = 99, bowls = 9, rep = 500 } = {}) {
  Object.assign(D.FOOTFALL, { perHour: () => 1e-9, rival: 0 });
  Object.assign(state, { floor: 3, rep, layout: [{ uid: 1, id: 'f_counter', x: 5, y: 0 }, { uid: 2, id: 'f_barrel_stove', x: 0, y: 0 }, ...Array.from({ length: tables }, (_, i) => ({ uid: 10 + i, id: 'f_scrap_table', x: i * 2, y: 2 }))],
    vault: { cracked_bowl: bowls, rotten_beef: beef }, dishes: [{ id: 1, name: 'd', steps: 1, methods: ['flame'], edibleStars: 1, darkStars: 0, materials: { rotten_beef: 1 } }], menu: { 1: { active: true, price: 5 } },
    seats: Array(8).fill(null), queue: [], guests: [], checkoutQueue: [], dirtyTables: [], cleaners: {}, events: [], ratings: '', rateHold: 0, fameDay: null, staff });
  state.walls.items = [];   // nothing hung: the stove and the tables are the only decoration
  Object.assign(state.upgrades, { thrift: 0, decor: 0, chef: 5 });
  see({ cook: new Set(), clean: new Set(), pos: {}, guests: {} });
}
const add = (over = {}) => { let g = fresh(); while (g.isDark && !('isDark' in over)) g = fresh(); admit({ ...g, ...over }); return state.guests.at(-1); };
const events = word => state.events.filter(e => e.includes(word)).length;

{ // Two guests, one empty table: the first to touch it sits. The other finds nothing free and waits on the spot.
  setup({ tables: 1 });
  const a = add(), b = add();
  assert.equal(a.target, 0); assert.equal(b.target, 0, 'a table someone else walks to still counts as empty');
  touch(b.uid);
  assert.equal(state.seats[0].uid, b.uid, 'first touch wins, not first in the door');
  assert.equal(a.phase, 'waiting'); assert.equal(state.guests.length, 1);
  touch(a.uid); assert.equal(state.seats[0].uid, b.uid, 'a waiting guest cannot take a seat');
  // Patience runs like in the queue, and running out is a guest who left with nothing, once: a rating of 0 pulls 500 (34.2) down by 3.4.
  const sec = a.patienceSec; assert.equal(sec, D.getQueuePatienceSec(500));
  state.seats[0] = eating(1);
  for (let i = 0; i < sec - 1; i++) tick();
  assert.equal(state.guests.length, 1); assert.equal(state.rep, 500);
  tick(); tick(); tick();
  assert.equal(state.guests.length, 0); assert(state.rep >= 496 && state.rep <= 497, state.rep); assert.equal(events('等不到座位'), 1); assert.equal(state.ratings, D.FAME.mark(null, 0));
}
{ // Fame makes every wait longer, by one factor: 1 + the rating it stands for / 100, from 1 to 2, never falling as fame rises, and without a jump when a duel moves fame.
  const reps = [0, 30, 150, 750, 3750, 18750, 93750, 1e6], factor = reps.map(D.FAME.patience);
  assert.deepEqual(factor.map(x => Math.round(x * 100) / 100), [1, 1, 1.19, 1.39, 1.59, 1.79, 1.99, 2]);
  assert.equal(D.getQueuePatienceSec(0), 14); assert.equal(D.getQueuePatienceSec(93750), 147);
  assert.equal(D.patienceSeconds(3, 5), 16); assert.equal(D.patienceSeconds(3, 5, 93750), 32);
  assert(D.FAME.patience(8000) - D.FAME.patience(7500) < .02);
  // The order carries it, and the bill takes it over.
  const ordered = rep => { setup({ tables: 1, rep }); const g = add(); touch(g.uid); Object.assign(state.seats[0], { wish: null, thinkDuration: 0 }); tick(); return state.seats[0].patienceSeconds; };
  assert.equal(ordered(20), D.patienceSeconds(1, 5)); assert.equal(ordered(93750), 2 * D.patienceSeconds(1, 5));
}
{ // With another empty table the loser goes there. A dirty table is not empty.
  setup({ tables: 3 }); state.dirtyTables = [2]; state.seats[1] = eating(1);
  const a = add(), b = add();
  state.seats[1] = null; touch(a.uid);
  assert.equal(b.phase, 'walking'); assert.equal(b.target, 1);
  touch(b.uid); assert.equal(state.seats[1].uid, b.uid);
  assert.equal(add().phase, 'waiting', 'only the dirty table is left');
}
{ // All who wait go for a table as soon as it is empty.
  setup({ tables: 1 }); state.seats[0] = eating(1);
  const a = add(), b = add(); assert.equal(a.phase + b.phase, 'waitingwaiting');
  state.seats[0] = null; tick();
  assert.equal(a.target, 0); assert.equal(b.target, 0);
  touch(b.uid); assert.equal(state.seats[0].uid, b.uid); assert.equal(a.phase, 'waiting');
}
{ // A free waiter takes a waiting guest to the head of the queue: with the patience that is left, and the next empty table is kept for them.
  setup({ tables: 1, staff: [worker('w1', 'waiter')] }); state.seats[0] = eating(1);
  state.queue = [fresh(), fresh()];
  const a = add(); a.patienceLeft = 20; a.patienceSec = 1000; a.unhappy = true; a.slips = ['seat'];
  state.seats.push(); state.dirtyTables = []; plan();
  assert.equal(a.phase, 'escort'); assert.equal(tasks().w1.kind, 'escort'); assert.equal(tasks().w1.guest, a.uid);
  for (let i = 0; i < 5; i++) tick();
  assert.equal(state.queue[0].uid, a.uid, 'at the very front'); assert.equal(state.queue.length, 3);
  assert(state.queue[0].patienceLeft <= 20 && state.queue[0].patienceLeft > 18, 'no new patience outside'); assert.equal(state.queue[0].patienceSec, 1000);
  assert.equal(state.queue[0].unhappy, true); assert.equal(state.queue[0].slips.join(), 'seat'); assert.equal(state.rep, 500);
  const other = add(); other.phase = 'waiting'; other.escort = null; state.staff = [];
  state.seats[0] = null; tick();
  const back = state.guests.find(g => g.uid === a.uid);
  assert.equal(back.target, 0); assert.equal(other.target, null, 'the kept table is not empty for others');
}
{ // Other work comes first: a waiter with a dirty table or a guest to greet does not escort.
  setup({ tables: 2, staff: [worker('w1', 'waiter')] }); state.seats[0] = eating(1); state.dirtyTables = [1];
  const a = add(); plan();
  assert.equal(a.phase, 'waiting'); assert.equal(tasks().w1.kind, 'clean');
  setup({ tables: 1 }); state.seats[0] = eating(1); const b = add(); plan();
  assert.equal(b.phase, 'waiting', 'a boss alone does not escort');
}
{ // Guests waiting inside wear down everyone being served: 20% faster each, twice as fast at most.
  const loss = waiting => { setup({ tables: 1 }); state.seats[0] = cooking(); for (let i = 0; i < waiting; i++) add(); tick(); return Math.round((100 - state.seats[0].patienceLeft) * 100) / 100; };
  assert.deepEqual([0, 1, 3, 5, 9].map(loss), [1, 1.2, 1.6, 2, 2]);
}
{ // Only people waiting inside the diner count: not the queue at the door, not those a waiter took there, not guests still out on the pavement.
  const drain = prepare => { setup({ tables: 1 }); state.seats[0] = cooking(); prepare(); tick(); return Math.round((100 - state.seats[0].patienceLeft) * 100) / 100; };
  assert.equal(drain(() => { state.queue = Array.from({ length: 12 }, fresh); }), 1);
  assert.equal(drain(() => { state.queue = [{ ...fresh(), held: true }, fresh()]; }), 1, 'taken back to the head of the queue');
  assert.equal(drain(() => { state.queue = [fresh(), fresh()]; add(); }), 1.2, 'one inside, two at the door');
}
{ // The switch for closing: off by default. On, nobody comes while nothing can be cooked, nobody is blamed, and stock opens the doors again.
  assert.equal(c.game.defaults().autoClose, false);
  for (const lack of [{ beef: 0 }, { bowls: 0 }]) {
    setup({ tables: 2, ...lack }); state.autoClose = true; state.autoGatherSec = -1e9; D.FOOTFALL.perHour = () => 3600;
    add(); state.queue = [fresh()]; state.seats[1] = { uid: 5, phase: 'thinking', elapsed: 0, thinkDuration: 3, custName: 'x' };
    for (let i = 0; i < 60; i++) tick();
    assert.equal(state.rep, 500); assert.equal(state.guests.length + state.queue.length + state.seats.filter(Boolean).length, 0);
    assert.equal(events('自动停业'), 1, 'said once');
    Object.assign(state.vault, { cracked_bowl: 9, rotten_beef: 9 }); tick(); tick();
    assert(state.guests.length > 0, 'open again'); assert.equal(events('恢复营业'), 1);
  }
  // Running down to the last portion: nobody is let in who could not be served.
  setup({ tables: 4, beef: 6, staff: [worker('c1', 'chef'), worker('w1', 'waiter')] }); state.autoClose = true; state.autoGatherSec = -1e9;
  Object.assign(D.FOOTFALL, { perHour: () => 3600, rival: .3 }); const wish = D.GUESTS.wish; D.GUESTS.wish = 0;
  for (let i = 0; i < 300 && state.vault.rotten_beef; i++) { tick(); assert.equal(events('用完了，不满意'), 0); }
  assert.equal(state.vault.rotten_beef, 0); tick(); assert.equal(events('用完了，不满意'), 0); assert.equal(state.guests.length + state.queue.length, 0); D.GUESTS.wish = wish;
  // The same empty pantry with the switch off keeps costing reputation, up to 5% of what the day began with.
  setup({ tables: 2, beef: 0 }); state.autoClose = false; state.autoGatherSec = -1e9; D.FOOTFALL.perHour = () => 3600;
  for (let i = 0; i < 300; i++) tick(); assert.equal(state.rep, 475, 'guests who find nothing cost reputation: ' + state.rep);
}
{ // Guests cannot see the pantry. They come, find nothing, and leave unhappy.
  for (const lack of [{ beef: 0 }, { bowls: 0 }]) {
    setup({ tables: 1, ...lack }); state.autoGatherSec = -1e9;
    const a = add(); touch(a.uid); state.seats[0].wish = null; state.seats[0].thinkDuration = 0;
    tick(); assert.equal(state.seats[0], null); assert(state.rep >= 496 && state.rep <= 497, state.rep); assert.equal(events('用完了'), 1);
    assert.equal(state.dirtyTables.length, 0);
    D.FOOTFALL.perHour = () => 3600; tick(); assert.equal(state.guests.length, 1, 'an empty pantry keeps nobody away');
  }
  // Every dish off the menu closes the diner: nobody comes, and nobody is angry.
  add(); state.queue = [fresh()]; state.menu[1].active = false; const rep = state.rep; tick(); tick();
  assert.equal(state.guests.length + state.queue.length, 0); assert.equal(state.rep, rep);
}
{ // One bowl: the second dish waits for it.
  setup({ tables: 2, bowls: 1 }); state.seats[0] = eating(1); state.seats[1] = { ...cooking(), needsStove: false };
  for (let i = 0; i < 5; i++) tick();
  assert.equal(state.seats[1].elapsed, 0); state.seats[0] = null; tick(); tick(); assert(state.seats[1].elapsed > 0);
}
{ // At the counter every guest goes into the rating (D.FAME) and the reputation takes a step towards what it deserves; one guest is the whole
  // rating here. Poison takes 10 at once on top. A long meal pays a tenth more. (Math.random is 0 here: fractions round up.)
  const random = vm.runInContext('Math.random', c);
  const pay = ({ rep = 100, ...over }) => {
    setup({ rep }); D.FOOTFALL.perHour = () => 600; state.gold = 1000;
    state.layout = [state.layout[0]];   // no decoration: the counter alone is none, the numbers below are dishes and satisfaction
    state.checkoutQueue = [{ uid: 1, custName: 'g', dishName: 'd', price: 100, edibleStars: 1, darkStars: 0, patienceMax: 100, patienceLeft: 100, patienceSec: 60, elapsed: 0, ...over }];
    c.__r = () => 0; vm.runInContext('Math.random = __r', c); tick(); c.__r = random; vm.runInContext('Math.random = __r', c);
    return [state.rep - rep, state.gold - 1000];
  };
  assert.deepEqual(pay({ rep: 800 }), [0, 100], 'a satisfied guest of a 1-star dish: 10 + 30 = 40, what 800 deserves');
  assert.deepEqual(pay({ rep: 800, tasteResult: 'broken' }), [0, 100], 'the sick face itself is no slip');
  assert.deepEqual(pay({ rep: 800, edibleStars: 3, perfect: true }), [2, 110], 'better: 28 + 30 = 58, up 1.8');
  assert.deepEqual(pay({ rep: 800, unhappy: true, slips: ['food'], tasteResult: 'love' }), [-2, 100], 'late food: half satisfied, 25, down 1.5');
  assert.deepEqual(pay({ rep: 800, unhappy: true, tasteResult: 'broken' }), [-2, 100], 'unhappy without a named slip counts as one');
  assert.deepEqual(pay({ unhappy: true, slips: ['seat', 'food', 'taste', 'wish'], rep: 4000, edibleStars: 4 }), [-3, 110], 'two slips or more: not satisfied, 36 against 60');
  assert.deepEqual(pay({ darkStars: 3 }), [3, 100], 'nobody falls ill in the opening of the main quest'); state.guide.done = true;
  assert.deepEqual(pay({ unhappy: true, darkStars: 3 }), [-11, -220], 'poison: 10 at once, and a guest who ate and was not satisfied (10 against 12.9)');
  assert.equal(state.ratings, D.FAME.mark(1, 0));
  assert.deepEqual(pay({}), [3, 100], '40 against 14.2 at 100'); assert.deepEqual(pay({ perfect: true, linger: true }), [3, 110]);
  const { chance } = D.LINGER; assert.equal(chance(0), 0); assert.equal(chance(1000), .05); assert.equal(chance(10000), .5); assert.equal(chance(1e6), .5);
}
{ // However many guests leave unhappy, a diner loses at most 5% of what the day began with, and nothing below 20.
  // What each reputation promises, in dish stars: the stars whose points fill the rating beyond full satisfaction and decor (rating - 50), at most 5.
  assert.deepEqual([20, 1000, 4000, 20000, 1e5, 1e6].map(r => +D.FAME.expect(r).toFixed(2)), [0, 0, 1, 3.25, 5, 5]);
  const empty = (rep, sec) => {
    setup({ tables: 4, beef: 0, rep }); state.autoGatherSec = -1e9; Object.assign(D.FOOTFALL, flow); let left = 0;
    for (let i = 0; i < sec; i++) { const e = state.events[0]; tick(); if (state.events[0] !== e) left++; }
    return [state.rep, left];
  };
  const [rep, left] = empty(3000, 600); assert.equal(rep, 2850, 'only 5% a day'); assert(left > 90, left);
  const [young] = empty(25, 1200); assert(young >= 25 && young <= D.FAME.deserved(3), 'a table and a stove are 3 of the rating: nothing is lost, and the reputation comes up towards that, by chance: ' + young); assert.equal(empty(60, 1200)[0], 57, '5% of 60'); assert(empty(7, 300)[0] >= 7, 'below 20 nothing is lost');
  assert(!state.events.some(e => e.includes('名声 -')), 'the ticker names a loss only when there is one');
}
{ // With real arrivals nobody is lost or counted twice, and every seat change keeps its guest.
  setup({ tables: 4, staff: [worker('c1', 'chef'), worker('w1', 'waiter')], rep: 5000 }); Object.assign(D.FOOTFALL, flow);
  let rivals = 0;
  for (let i = 0; i < 3000; i++) {
    tick();
    const uids = [...state.queue, ...state.guests, ...state.seats.filter(Boolean), ...state.checkoutQueue].map(x => x.uid);
    assert.equal(new Set(uids).size, uids.length, 'one guest in two places');
    assert(state.seats.slice(4).every(x => !x)); assert(state.queue.length <= 14 && state.guests.length < 30);
    for (const g of state.guests) if (g.phase === 'walking' && state.guests.some(x => x !== g && x.target === g.target)) rivals++;
  }
  assert(rivals > 20, 'guests do race for tables: ' + rivals);
}
{ // People queuing outside come first: a passer-by never takes, or races for, a table from the street.
  setup({ tables: 2 });
  state.queue = [fresh()]; const head = state.queue[0].uid;
  Object.assign(D.FOOTFALL, { perHour: () => 3600 * 100, rival: 1 }); const random = Math.random; Math.random = () => .5;
  state.seats[1] = eating(1); tick(); Math.random = random;
  assert.deepEqual(state.guests.map(g => g.uid), [head], 'only the head of the queue comes in');
  assert.equal(state.queue.length, 1, 'the passer-by joins the line');
  Object.assign(D.FOOTFALL, { perHour: () => 1e-9, rival: 0 });
  // The head has left the queue: the table stays theirs against someone who came in later.
  const late = add(); assert.equal(late.target, null); assert.equal(state.guests[0].target, 0);
}
{ // No seat cap: every placed table takes a guest, however many there are.
  setup({ tables: 14 });
  for (let i = 0; i < 14; i++) add();
  for (let i = 0; i < 14; i++) touch(state.guests[0].uid);
  assert.equal(state.seats.filter(Boolean).length, 14); assert.equal(state.guests.length, 0);
  assert.equal(add().phase, 'waiting', 'the fifteenth finds no table');
}
{ // Thrift: 2% per level that an order uses up nothing.
  const random = vm.runInContext('Math.random', c), { thriftChance, UPGRADES } = D;
  assert(!UPGRADES.seats); assert.equal(thriftChance(1), .02); assert(Math.abs(thriftChance(UPGRADES.thrift.max) - .12) < 1e-9);
  const left = (lv, roll) => {
    setup({ tables: 1 }); state.upgrades.thrift = lv; const a = add(); touch(a.uid); Object.assign(state.seats[0], { wish: null, thinkDuration: 0 });
    c.__r = () => roll; vm.runInContext('Math.random = __r', c); tick(); c.__r = random; vm.runInContext('Math.random = __r', c);
    assert.equal(state.seats[0].dishName, 'd'); return state.vault.rotten_beef;
  };
  assert.equal(left(6, .11), 99); assert.equal(left(6, .13), 98); assert.equal(left(1, .03), 98); assert.equal(left(1, .01), 99);
}
{ // A waiter with nothing to do goes to the door: the queue gets patience back, more guests come, and any work ends it at once.
  const crew = n => Array.from({ length: n }, (_, i) => worker('w' + i, 'waiter')), kinds = () => Object.values(tasks()).map(t => t.kind).join();
  const door = n => { setup({ tables: 1, staff: crew(n) }); state.seats[0] = { ...eating(1), eatDuration: 1e6 }; tick(); state.queue = [{ ...fresh(), patienceLeft: 25, unhappy: true, slips: ['seat'] }]; };
  door(1); const [q] = state.queue, step = 100 / q.patienceSec, calm = c.game.guestsPerHour();
  tick(); assert(q.patienceLeft < 25, 'still on the way: patience runs');
  for (let i = 0; i < D.DOOR.rest + D.DOOR.walk; i++) tick();
  assert.equal(kinds(), 'door'); let before = q.patienceLeft; tick(); assert(Math.abs(q.patienceLeft - before - step * D.DOOR.calm(3)) < 1e-9, 'patience comes back');
  assert(Math.abs(c.game.guestsPerHour() / calm - 1 - D.DOOR.lure(3)) < 1e-9, 'and more guests come');
  assert.equal(q.unhappy, true); while (q.patienceLeft < 50) tick(); assert.equal(q.unhappy, false); assert.equal(q.slips.length, 0, 'the long wait is forgotten');
  for (let i = 0; i < 300; i++) tick(); assert.equal(q.patienceLeft, 100, 'never more than full');
  state.seats[1] = null; state.dirtyTables = [0]; state.seats[0] = null; plan(); assert.equal(kinds(), 'clean', 'work comes first');
  before = q.patienceLeft; state.queue = [q]; tick(); assert(q.patienceLeft < before || !state.queue.length, 'nobody at the door any more'); assert.equal(c.game.guestsPerHour(), calm);
  // Two at most, the second for half; a boss alone never; a closed diner nobody.
  door(4); for (let i = 0; i < 9; i++) tick(); assert.equal(kinds(), 'door,door'); assert(Math.abs(c.game.guestsPerHour() / calm - 1 - D.DOOR.lure(3) * 1.5) < 1e-9);
  door(0); for (let i = 0; i < 9; i++) tick(); assert.equal(kinds(), ''); assert.equal(c.game.guestsPerHour(), calm);
  door(1); state.menu[1].active = false; for (let i = 0; i < 9; i++) tick(); assert.equal(kinds(), '', 'closed'); assert.equal(c.game.guestsPerHour(), calm);
  assert.deepEqual([2, 10].map(D.DOOR.lure), [.06, .14]);
  assert.deepEqual([2, 4, 6, 8, 10].map(D.DOOR.calm), [.5, .65, .8, .95, 1.1], 'better waiters calm the queue faster');
  assert(Math.abs(D.DOOR.work([2, 10]).calm - 1.35) < 1e-9, 'the best one counts in full, the second for half');
}
{ // Last, because the live view then counts as open for a moment: a guest who finds the diner full while still outside is not waiting inside yet.
  const drain = prepare => { setup({ tables: 1 }); state.seats[0] = cooking(); prepare(); tick(); return Math.round((100 - state.seats[0].patienceLeft) * 100) / 100; };
  const at = x => drain(() => { const g = add(); c.game.frame(false, null); see({ cook: new Set(), clean: new Set(), pos: {}, guests: { [g.uid]: { x, y: 1 } } }); });
  assert.equal(at(99), 1); assert.equal(at(2), 1.2);
}
{ // The people remember the diner: one more day at most once an hour, the last visit as it went.
  const pay = over => { state.checkoutQueue = [{ uid: 5, spriteId: 9, custName: 'x', dishId: 1, dishName: 'd', price: 5, edibleStars: 3, darkStars: 0, slips: [], patienceMax: 100, patienceLeft: 100, patienceSec: 999, elapsed: 5, seatIdx: 0, arrived: true, ...over }]; for (let i = 0; i < 3 && state.checkoutQueue.length; i++) tick(); };
  setup(); state.regulars = {};
  pay({ perfect: true }); assert.deepEqual({ ...state.regulars[9], day: 0 }, { days: 1, day: 0, last: 'good', dish: 1 });
  pay({}); assert.equal(state.regulars[9].days, 1); assert.equal(state.regulars[9].last, 'fine');
  state.regulars[9].day--; pay({ slips: ['food'] }); assert.equal(state.regulars[9].days, 2); assert.equal(state.regulars[9].last, 'food');
  setup({ tables: 1, bowls: 0 }); state.autoClose = false; state.regulars = {};
  state.seats[0] = { uid: 8, spriteId: 12, phase: 'thinking', arrived: true, elapsed: 5, thinkDuration: 0, custName: 'y', slips: [] };
  tick(); assert.equal(state.regulars[12].last, 'wish', 'nothing to eat'); assert.equal(state.regulars[12].days, 0);
}
{ // A new dish raises reputation once, by its stars; a learned collection recipe by its rarity. The same foods with the same methods never count
  // twice, the same foods (seasoning left out) at most twice, three dishes a day. An old save's dishes count as already rewarded.
  setup({ rep: 1000 }); const { fameForNew, fameForRecipe } = c.game, D = c.game.D;
  const food = Object.keys(D.ITEMS).filter(k => !D.isSpice(k) && !D.isVessel(k) && D.ITEMS[k].cat !== 'junk'), salt = Object.keys(D.ITEMS).find(k => D.isSpice(k));
  const dish = (foods, methods, stars = 3) => ({ id: Math.random(), name: 'x', edibleStars: stars, methods, steps: methods.length, materials: Object.fromEntries(foods.map(k => [k, 1])) });
  state.fameNew = null; state.dishes = [dish([food[0]], ['flame'])];
  assert.equal(fameForNew(dish([food[0]], ['flame'])), 0, 'an old dish is not new');
  assert.equal(fameForNew(dish([food[1]], ['flame'], 5)), D.FAME.newDish[5]); assert.equal(state.rep, 1000 + D.FAME.newDish[5]);
  assert.equal(fameForNew(dish([food[1], salt], ['flame'], 5)), 0, 'seasoning makes no new dish');
  assert.equal(fameForNew(dish([food[1]], ['flame', 'flame'], 5)), 0, 'nor does the same method again');
  assert.equal(fameForNew(dish([food[1]], ['steam'], 2)), D.FAME.newDish[2], 'the same foods another way: once more');
  assert.equal(fameForNew(dish([food[1]], ['smoke'], 2)), 0, 'but not a third time');
  assert.equal(fameForNew(dish([food[2]], ['flame'], 1)), D.FAME.newDish[1]); assert.equal(fameForNew(dish([food[6]], ['flame'], 4)), 0, 'three a day');
  state.fameNew.day = 'yesterday'; assert.equal(fameForNew(dish([food[3]], ['flame'], 0)), 0, 'an inedible dish is no news'); assert.equal(fameForNew(dish([food[4]], ['flame'], 1)), D.FAME.newDish[1]);
  const ur = D.UR_RECIPES.find(r => r.tier === 5), rep = state.rep; fameForRecipe(ur, { ...dish([food[5]], ['flame']), name: ur.name }); assert.equal(state.rep - rep, D.FAME.recipe[5]);
}
{ // Order weights: 1.0 for I-IV, 0.5 for V, 0.3 for VI; solo VI dish still gets ordered 100% of the time.
  const D = c.game.D, t5 = Object.keys(D.ITEMS).find(k => D.ITEMS[k].tier === 4 && !k.endsWith('__up') && !D.isVessel(k));
  const t6 = Object.keys(D.ITEMS).find(k => D.ITEMS[k].tier === 5 && !k.endsWith('__up') && !D.isVessel(k));
  assert.equal(D.dishOrderWeight({ materials: { rotten_beef: 1 } }), 1);
  assert.equal(D.dishOrderWeight({ materials: { [t5]: 1 } }), .5);
  assert.equal(D.dishOrderWeight({ materials: { [t6]: 1 } }), .3);
  // Every place where a guest picks a dish goes by the weight, and so does the list of what the diner ran out of.
  for (const f of ['src/app/65-diner-kitchen.js', 'src/app/75-guests-service.js', 'src/app/B0-factory.js']) assert(!/(dishes|pick|short|dish: list)\[Math\.floor\(Math\.random\(\) \* \w+\.length\)\]/.test(fs.readFileSync(f, 'utf8')), f + ': a dish picked without its weight');
  setup({ tables: 1, beef: 0 }); state.vault[t6] = 20; state.dishes = [{ id: 9, name: 'top', steps: 1, methods: ['flame'], edibleStars: 5, darkStars: 0, materials: { [t6]: 1 } }];
  state.menu = { 9: { active: true, price: D.getPriceLimit(state.dishes[0], state.rep) } };
  state.seats[0] = { uid: 99, spriteId: 1, phase: 'thinking', arrived: true, elapsed: 5, thinkDuration: 0, custName: 'z', slips: [] };
  tick(); assert.equal(state.seats[0].dishId, 9);
}
{ // Manual open/close toggle (state.closed): sets state.shut = 'manual', blocks new arrivals, clears queue/unordered guests without rep loss or lost orders, keeps eating guests, and reopens cleanly.
  setup({ tables: 2 });
  state.wasted = 0;
  state.closed = true;
  state.queue = [fresh()];
  add({ uid: 801 });
  state.seats[0] = { uid: 802, spriteId: 1, phase: 'thinking', arrived: true, elapsed: 0, thinkDuration: 30, custName: 'u', slips: [] };
  state.seats[1] = eating(803);
  const repBefore = state.rep;
  D.FOOTFALL.perHour = () => 36000;
  tick();
  assert.equal(state.shut, 'manual', 'manual close sets state.shut to manual');
  assert.equal(state.queue.length, 0, 'queue cleared on manual close');
  assert.equal(state.guests.length, 0, 'walking guests cleared on manual close');
  assert.equal(state.seats[0], null, 'unordered seated guest leaves without harm');
  assert.equal(state.seats[1]?.uid, 803, 'eating guest stays to finish meal');
  assert.equal(state.rep, repBefore, 'no reputation lost when closing manually');
  assert.equal(state.wasted || 0, 0, 'manual close does not count lost orders');
  state.closed = false;
  tick();
  assert.equal(state.shut, false, 'reopening clears manual shut state');
  D.FOOTFALL.perHour = flow.perHour;
}
console.log('Guests passed: first touch, waiting inside, escorts, crowding, empty pantry, bowls, unhappy, poison, long meals, new dishes');
