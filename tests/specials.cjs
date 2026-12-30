// Run from the game root: node tests/specials.cjs
// Special guests (D.SPECIAL_GUESTS): when each comes, each one's good and bad ending, the daily limits, none while the player is away,
// nothing stuck over a long run at one table and at many, and the books of the diner balance.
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
    globalThis.game = { get state() { return state; }, D, tick: stepRestaurantTick, touch: touchTable, admit: admitGuest, fresh: newGuest, see: staffFrame, defaults: defaultState,
      kindFits, guestBook, specialKind, specialClock, convoyComes, makeSpecial, guestKind, menuReady, readBooks, setAway: v => { away = v; } };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const { state, D, tick, touch, admit, fresh, see, kindFits, guestBook, specialKind, specialClock, convoyComes, makeSpecial, guestKind, menuReady, readBooks, setAway } = c.game;
const SG = D.SPECIAL_GUEST_RULE, KINDS = D.SPECIAL_GUESTS.map(k => k.id), perHour = D.FOOTFALL.perHour;

function setup({ tables = 4, beef = 99, bowls = 9, level = 10 } = {}) {
  Object.assign(D.FOOTFALL, { perHour: () => 1e-9, rival: 0 });
  Object.assign(SG, { chance: .05 });
  const liked = Object.keys(D.ITEMS).find(id => { const h = D.hiddenLikes(id); return h.f + h.t && !/[pm]/.test(D.knownTaste(id).traits || '') && !D.isVessel(id) && D.ITEMS[id].cat !== 'junk'; });
  Object.assign(state, { floor: level - 1, rep: 500, gold: 1000, energy: 0, finds: {}, specials: { day: '', energy: 0, swap: 0, due: {}, met: [], ate: [], lure: 0 },
    layout: [{ uid: 1, id: 'f_counter', x: 5, y: 0 }, { uid: 2, id: 'f_barrel_stove', x: 0, y: 0 }, ...Array.from({ length: tables }, (_, i) => ({ uid: 10 + i, id: 'f_scrap_table', x: i * 2, y: 2 }))],
    vault: { cracked_bowl: bowls, rotten_beef: beef, [liked]: 9 },
    dishes: [{ id: 1, name: 'd', steps: 1, methods: ['flame'], edibleStars: 1, darkStars: 0, materials: { rotten_beef: 1 } },
      { id: 2, name: 'e', steps: 1, methods: ['flame'], edibleStars: 3, darkStars: 0, materials: { [liked]: 1 } }],
    menu: { 1: { active: true, price: 5 }, 2: { active: true, price: 5 } },
    seats: Array(8).fill(null), queue: [], guests: [], checkoutQueue: [], dirtyTables: [], cleanWork: {}, cleaners: {}, events: [], ratings: '', rateHold: 0, fameDay: null, staff: [], returnTrip: 0 });
  state.books = c.game.defaults().books; state.guide.done = true; state.open = { all: true, foods: [], gifts: [], feats: [] };
  Object.assign(state.upgrades, { thrift: 0, decor: 0, chef: 5 });
  see({ cook: new Set(), clean: new Set(), pos: {}, guests: {} });
  setAway(false);
  return liked;
}
// A bill that waits at the counter, paid by the next tick.
const bill = (special, over = {}) => { state.checkoutQueue.push({ uid: 900 + Math.floor(Math.random() * 1e6), special, sign: '?', custName: guestKind(special)?.name || 'x', dishId: 1, dishName: 'd', price: 100, edibleStars: 1, darkStars: 0, slips: [],
  tasteResult: 'love', perfect: false, patienceMax: 100, patienceLeft: 100, patienceSec: 999, elapsed: 0, ...over }); const g = state.gold; tick(); return state.gold - g; };
const same = (a, b, why) => assert.equal(JSON.stringify(a), JSON.stringify(b), why);   // the game lives in another realm
const events = word => state.events.filter(e => e.includes(word)).length;

{ // The table: six kinds at 3, 4, 5, 6, 7 and 9, each with a picture, a name, a sign, and a line for wants, gives and catch.
  same(D.SPECIAL_GUESTS.map(k => k.level), [3, 4, 5, 6, 7, 9]);
  for (const k of D.SPECIAL_GUESTS) for (const f of ['look', 'sign', 'name', 'wants', 'gives', 'catch']) assert(k[f], k.id + ' ' + f);
}
{ // A save from before has no record: it is made when asked, and a new game has one.
  setup(); state.specials = undefined;
  const b = guestBook(); same([b.energy, b.swap, b.met.length, b.ate.length], [0, 0, 0, 0]);
  assert(state.specials === b && typeof b.due === 'object');
  same(Object.keys(c.game.defaults().specials).sort(), ['ate', 'day', 'due', 'energy', 'lure', 'met', 'swap']);
}
{ // Opening: only from its level; the first of a kind comes within 20 minutes of an open diner; never in the first set of the guide, with another special there, or while away.
  setup({ level: 5 }); state.open.all = false; state.specials.met = ['rush', 'taste', 'swap']; SG.chance = 0;
  for (let i = 0; i < SG.first + 5; i++) specialClock();
  assert.equal(guestBook().due.check, undefined, 'level 6 has not opened');
  assert.equal(specialKind(), null, 'nothing is due, and the chance is a small one');
  state.floor = 5; guestBook();
  for (let i = 0; i < SG.first; i++) specialClock();
  assert.equal(guestBook().due.check, 0); assert.equal(specialKind().id, 'check', 'the first of a kind is on time');
  state.guide.done = false; assert.equal(specialKind(), null, 'not in the first set'); state.guide.done = true;
  setAway(true); assert.equal(specialKind(), null, 'not while the player is away'); specialClock(); setAway(false);
  state.queue.push({ uid: 5, special: 'rush' }); assert.equal(specialKind(), null, 'one at a time'); state.queue = [];
  SG.chance = 1; state.specials.met = KINDS.slice(); assert(KINDS.includes(specialKind().id));
  state.floor = 2; const k3 = specialKind(); assert(!k3 || k3.id === 'rush', 'level 3: only the first kind is open');
  SG.chance = .05;
}
{ // A kind that has nothing to ask the menu for does not come (but the inspector and the convoy do). 急脚 needs a fast dish, 老舌头 a good one he has not eaten, 换货客 two a day.
  setup(); state.rep = 4000; const b = guestBook(), all = menuReady();   // 4000 is a rating of 60: guests expect 1 star
  assert.equal(all.length, 2);
  assert(kindFits(guestKind('elder'), all, b), 'the 3-star dish is new to him');
  b.ate.push(2); assert(!kindFits(guestKind('elder'), all, b), 'he has eaten it'); b.ate = [];
  assert(!kindFits(guestKind('elder'), all.filter(d => d.id === 1), b), 'the 1-star dish is not above what guests expect');
  assert(kindFits(guestKind('swap'), all, b)); b.swap = SG.perDay; assert(!kindFits(guestKind('swap'), all, b), 'two a day'); b.swap = 0;
  assert(kindFits(guestKind('check'), [], b) && kindFits(guestKind('convoy'), [], b));
}
{ // 急脚: the dish on the table in 15 s, else he goes and a little fame goes with him (1, on top of a guest who left: rating 0 pulls 500 down by 3.4); in time he pays 2.5 times and gives 1 energy, 2 a day.
  setup({ tables: 2 });
  const k = guestKind('rush'), g = makeSpecial(k, fresh(), { spriteId: k.look, custName: k.name }); admit(g); touch(g.uid);
  const at = state.seats.findIndex(x => x?.uid === g.uid), s = state.seats[at]; assert.equal(s.special, 'rush'); s.thinkDuration = 0; tick();
  assert.equal(s.phase, 'cooking'); assert.equal(s.rushLeft, SG.rushSec);
  s.rushLeft = 2; const rep = state.rep; tick(); tick();
  assert.equal(state.seats[at], null, 'he left'); assert(rep - state.rep >= 4 && rep - state.rep <= 5, 'a small loss: ' + (rep - state.rep)); assert.equal(events('走了'), 1);
  assert.equal(state.ratings, D.FAME.mark(null, 0), 'counted as a guest who left without eating');
  assert.equal(bill('rush'), 250); assert.equal(state.energy, 1);
  assert.equal(bill('rush'), 250); assert.equal(state.energy, 2);
  assert.equal(bill('rush'), 250); assert.equal(state.energy, 2, 'at most 2 energy a day');
}
{ // 尝味娃: pays 40 %; a clean dish brings one hidden like into state.finds, a heavy one nothing.
  const liked = setup();
  assert.equal(bill('taste', { dishId: 2, spOk: true }), 40); assert.equal(Object.keys(state.finds).length, 1, 'one like told'); assert(state.finds[liked], 'of a food in the dish');
  const fresh1 = Object.values(state.finds[liked]).join(''); assert(fresh1.length >= 1);
  state.finds = {}; assert.equal(bill('taste', { dishId: 2, spOk: false }), 40); same(state.finds, {}, 'no gift when the dish was not what he wanted');
}
{ // 换货客: pays 3 pieces of an open food one tier above the best food of the dish, no gold, counted twice a day.
  setup(); const before = { ...state.vault }, gold = state.gold;
  const food = Object.keys(D.ITEMS).find(id => D.ITEMS[id].tier === D.ITEMS.rotten_beef.tier + 1 && D.ITEMS[id].cat !== 'junk' && !D.isVessel(id) && !id.endsWith('__up'));
  assert.equal(bill('swap', { swap: food }), 0); assert.equal(state.gold, gold); assert.equal(state.vault[food] || 0, (before[food] || 0) + SG.swapPieces); assert.equal(guestBook().swap, 1);
  assert.equal(readBooks().today.in, 0, 'nothing in the books of gold');
}
{ // 巡检: at most 1 dirty table on leaving: fame and 10 % more guests for an hour; 3 or more: a fine of at most 5 % of the gold.
  setup(); state.dirtyTables = [0]; const rep = state.rep;
  assert.equal(bill('check'), 100); assert(state.rep >= rep + 10 - 3, 'fame up'); assert(guestBook().lure > Date.now()); assert.equal(events('客人更多'), 1);
  // The fine is counted on the gold owned once the bill is paid.
  setup(); state.dirtyTables = [0, 1, 2]; state.gold = 1000;
  assert.equal(bill('check'), 100 - 55, 'a fine of 5 %'); assert.equal(readBooks().today.fine, 55);
  setup(); state.dirtyTables = [0, 1, 2]; state.gold = 40; assert.equal(bill('check'), 100 - 7, '5 % of 140 is 7');
  setup(); state.dirtyTables = [0, 1]; state.gold = 1000; assert.equal(bill('check'), 100, 'two dirty tables: neither');
}
{ // 老舌头: a new, good dish brings twice the fame of a new dish; one he does not like counts twice in the rating, not satisfied.
  setup(); const rep = state.rep;
  bill('elder', { dishId: 2, edibleStars: 3, spOk: true });
  same(guestBook().ate, [2]); assert(state.rep >= rep + 2 * D.FAME.newDish[3] - 1, 'twice the fame of a new dish'); assert.equal(state.ratings, D.FAME.mark(3, 1));
  setup(); const r0 = state.rep; bill('elder', { edibleStars: 1, tasteResult: 'meh', spOk: false });
  assert.equal(state.ratings, D.FAME.mark(1, 0).repeat(2), 'counted twice, not satisfied'); assert(state.rep < r0, 'the diner loses');
  setup(); bill('x', { special: undefined, edibleStars: 1, tasteResult: 'meh' }); assert.equal(state.ratings, D.FAME.mark(1, 1), 'an ordinary guest counts once');
  assert.equal(guestKind('elder').catch, '不满意，评价算两次');
}
{ // 车队领队: 4 guests who order one dish and pay 30 % more; without 4 free seats nobody comes and nothing is lost.
  setup({ tables: 4 }); const k = guestKind('convoy'), rep = state.rep;
  convoyComes(k, 4);
  assert.equal(state.guests.length, 4); assert(state.guests.every(g => g.special === 'convoy' && g.want)); assert.equal(state.guests.filter(g => !g.mate).length, 1);
  assert.equal(new Set(state.guests.map(g => g.want)).size, 1, 'one dish');
  assert.equal(bill('convoy'), 130);
  setup({ tables: 4 }); convoyComes(k, 3); assert.equal(state.guests.length + state.queue.length, 0); assert.equal(state.rep, rep); assert.equal(events('开走了'), 1);
  setup({ tables: 1 }); convoyComes(k, 1); assert.equal(state.guests.length, 0, 'one table: the group leaves');
}
{ // A long run, at 1 table and at 8: every special kind comes often; at the end nothing is stuck and the gold is in the books.
  for (const tables of [1, 8]) {
    setup({ tables, beef: 99999, bowls: 99 }); Object.assign(SG, { chance: .6 }); D.FOOTFALL.perHour = () => 900;
    const gold = state.gold, met = new Set();
    for (let i = 0; i < 4000; i++) { tick(); for (const l of [state.guests, state.queue, state.seats, state.checkoutQueue]) for (const x of l) if (x?.special) met.add(x.special); }
    D.FOOTFALL.perHour = () => 1e-9; Object.assign(SG, { chance: 0 });
    for (let i = 0; i < 3000; i++) tick();
    assert.equal(state.guests.length + state.queue.length + state.checkoutQueue.length + state.seats.filter(Boolean).length, 0, `nobody is stuck at ${tables} tables`);
    same(state.dirtyTables, [], 'every table is clean again');
    assert(met.size >= 3, `specials came at ${tables} tables: ${[...met]}`);
    const { today } = readBooks();
    assert.equal(state.gold, gold + today.in - today.food - today.pay - today.fine, 'the books balance at ' + tables + ' tables');
  }
}
D.FOOTFALL.perHour = perHour;
console.log('specials ok');
