// Run from the game root: node tests/economy.cjs
// Gold and materials: ordering at a rising price, the hourly limit of free gathering, what big expansions ask for, and hours away.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = 1.8e12;
function boot(save) {
  const els = {}, db = save ? { rift_bistro_v7: JSON.stringify(save) } : {};
  const get = id => els[id] ??= { innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: true },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
  vm.runInContext('Date.now = () => wall()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, tick: stepRestaurantTick, clock: runClock, order: orderIn, crew, shop: stepShopping, goal: stockGoal, ready: floorReady, market: refreshMaterialMarket };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  c.game.state.open.all = true;   // the market tests use foods of every tier; what a level opens is tested in unlocks.cjs
  return { ...c.game, get state() { return c.game.state; }, get };
}
const g = boot(), s = g.state, { D } = g, gold = Object.keys(D.ITEMS).find(id => D.ITEMS[id].tier === 3), red = Object.keys(D.ITEMS).find(id => D.ITEMS[id].tier === 4);

// The price rises with every lot and starts over the next hour. Bigger orders cost the same as many small ones.
g.market(); s.gold = 1e6; s.vault = {};
const first = D.orderPrice('rotten_beef', 0); assert(first > D.getMerchantSellPrice('rotten_beef', 2), 'dearer than the market');
const ten = g.order('rotten_beef', 10); assert.equal(ten, first * 10); assert.equal(s.gold, 1e6 - ten); assert.equal(s.vault.rotten_beef, 10);
assert(D.orderPrice('rotten_beef', 120) > first); assert.equal(D.orderPrice('rad_fish', 0), first, 'each kind has a price of its own');
assert.equal(D.orderCost('rad_fish', 0, 25), D.orderCost('rad_fish', 0, 7) + D.orderCost('rad_fish', 7, 18));
// Every kind shares a second rise, so a wide menu does not dodge it.
s.gold = 1e9; const fishes = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier <= 1 && !id.endsWith('__up')).slice(0, 20); for (const id of fishes) g.order(id, 9);
const total = Object.values(s.market.ordered).reduce((a, b) => a + b, 0); assert(total >= D.ORDER.allLot); assert(D.orderPrice(gold, 0, D.ORDER.allLot) > D.orderPrice(gold, 0, 0), 'dearer after a lot of anything');
now += 3600e3; g.market(); assert.deepEqual({ ...s.market.ordered }, {}); s.gold = 1e6;
// Red and purple stay for exploring and the factory. Nothing is sold on credit.
assert(g.order(gold, 1) > 0); assert.equal(g.order(red, 1), 0); assert.equal(g.order('rotten_beef__up', 1), 0);
s.gold = first - 1; assert.equal(g.order('rotten_beef', 1), 0); assert.equal(s.gold, first - 1);

// Buying without being asked. A delivery at fixed times of the clock, at a profit only, and less when meals go to waste.
const chef = { uid: 'c', role: 'chef', name: 'c', skill: 5, onDuty: true, shiftMorning: true, shiftEvening: true, stamina: 100, mood: 100, loyalty: 100, wage: 1 };
const dish = { id: 1, name: 'd', steps: 1, methods: ['flame'], edibleStars: 4, darkStars: 0, materials: { rotten_beef: 1 } }, BATCH = D.SHOP.batchMin * 60e3;
const kitchen = over => { Object.assign(s, { gold: 1e5, rep: 500, staff: [{ ...chef }], vault: { cracked_bowl: 9 }, dishes: [dish], menu: { 1: { active: true, price: 100 } }, wasted: 0, seats: Array(8).fill(null), checkoutQueue: [], events: [], errand: null, farmBought: {} }, over);
  Object.assign(s.market, { ordered: {}, orderSpent: 0, offers: [], chefOrder: true, batch: -1, pace: {}, used: {}, usedSec: 0, shopRest: 0 }); g.shop(s.dishes); return s.vault.rotten_beef || 0; };
now = Math.ceil(now / 3600e3) * 3600e3 + 5000; g.market(); s.guide.done = true;
{ const n = kitchen(); assert.equal(n, g.goal(dish, 1), 'enough until the next delivery'); assert(n > D.ORDER.ahead(500, 1)); assert.deepEqual({ ...s.farmBought }, { rotten_beef: n }, 'the factory hears what was paid for'); assert(s.events[0].includes('定时进货'));
  const gold = s.gold; for (let i = 0; i < 200; i++) g.shop([dish]); assert.equal(s.gold, gold, 'nothing more before the next one');
  // The next one follows what guests ordered.
  s.market.used = { 1: 100 }; s.market.usedSec = 600; s.vault.rotten_beef = 0; now += BATCH; g.shop([dish]); assert.equal(s.vault.rotten_beef, 110 + D.ORDER.ahead(500, 1)); }
assert(!kitchen({ menu: { 1: { active: true, price: first - 2 } } }), 'not at a loss'); assert(!kitchen({ wasted: .9 }), 'not for guests who leave'); assert(!kitchen({ staff: [] }), 'deliveries need a chef');
assert(kitchen({ gold: 100 }) * first <= 50, 'at most half of the gold'); assert(!kitchen({ gold: 100, staff: [{ ...chef, wage: 100 }] }), 'wages first');
s.guide.done = false; assert(kitchen({ wasted: .8 }), 'first dishes of the main quest stay in stock'); assert(!kitchen({ menu: { 1: { active: true, price: first - 2 } } })); s.guide.done = true; assert(!kitchen({ menu: { 1: { active: true, price: 100, auto: false } } }));
// The hour's goods of the market come first while they are cheaper.
kitchen(); s.vault.rotten_beef = 0; s.gold = 1e5; s.market.offers = [{ id: 'rotten_beef', price: 1, stock: 5, maxStock: 5 }]; s.market.batch = -1; g.shop([dish]); assert.equal(s.market.offers[0].stock, 0);
// Running out in between: somebody calls out, goes, and is back with food. The others go on cooking.
{ const two = { ...chef, uid: 'e', name: 'e', skill: 2 }; kitchen({ staff: [{ ...chef }, two] }); s.vault.rotten_beef = 1; let n = 0; while (!s.errand && n++ < 99) g.shop([dish]);
  assert.equal(s.errand.who, 'e', 'the least skilled goes'); assert(s.events.some(e => e.includes('快没料了'))); for (n = 0; !s.errand.out && n < 99; n++) g.shop([dish]); assert(n <= D.SHOP.sayTicks + 1);
  assert.deepEqual([...g.crew().cooks], ['c'], 'who is out does not cook'); const gold = s.gold; for (n = 0; s.errand && n < 99; n++) g.shop([dish]); assert.equal(n, D.SHOP.tripSec); assert(s.vault.rotten_beef > 1 && s.gold < gold); assert(s.events[0].includes('买回'));
  assert.equal(g.crew().cooks.length, 2); }
// An only chef goes too, and the boss cooks meanwhile. A chef who leaves the diner for good ends the trip.
kitchen(); s.vault.rotten_beef = 0; for (let n = 0; !s.errand?.out && n < 99; n++) g.shop([dish]); assert.deepEqual([...g.crew().cooks], ['boss']); s.staff = []; g.shop([dish]); assert.equal(s.errand, null);
// Close to a delivery nobody goes. What the market does not have, or gold cannot pay, is only called out.
kitchen(); s.vault.rotten_beef = 0; now = Math.ceil(now / BATCH) * BATCH - 20e3; s.market.batch = Math.floor(now / BATCH); s.market.shopRest = 0; g.shop([dish]); assert.equal(s.errand, null);
now += 3600e3 + 40e3; g.market(); const rareDish = { ...dish, materials: { [red]: 1 } }; kitchen({ dishes: [rareDish] }); g.shop([rareDish]); assert.equal(s.errand, null); assert(s.events[0].includes('市场没卖'), s.events[0]);
now += 3600e3; g.market(); kitchen({ gold: 1 }); s.gold = 1; g.shop([dish]); assert(!s.errand && s.events[0].includes('钱不够'));
// No chef: the boss closes the diner first, once everything has sold out, and opens again with food. The switch stops it.
{ kitchen({ staff: [], autoClose: false, shut: false }); s.vault.rotten_beef = 1; g.shop([dish]); assert.equal(s.errand, null, 'not while something is left'); s.vault.rotten_beef = 0; s.market.shopRest = 0;
  s.checkoutQueue = [{ uid: 5, patienceLeft: 100, patienceMax: 100, patienceSec: 999, elapsed: 0, price: 1, edibleStars: 3, darkStars: 0, custName: 'x', dishName: 'd' }]; for (let n = 0; n < 9; n++) g.shop([dish]); assert(s.errand && !s.errand.out, 'who has eaten can still pay'); s.checkoutQueue = [];
  g.tick(); assert.equal(s.shut, 'shop'); assert(s.errand.out); assert.equal(g.crew().cooks.length + g.crew().hands.length, 0); assert(!s.queue.length && !s.guests.length);
  for (let n = 0; s.errand && n < 99; n++) g.tick(); g.tick(); assert(!s.shut && s.vault.rotten_beef > 0, 'open again');
  // Guests who are being served when the food runs out are served to the end, and then the boss leaves.
  s.vault.rotten_beef = 0; s.market.shopRest = 0; s.seats[0] = { uid: 9, custName: 'x', dishName: 'd', dishId: 1, price: 1, methods: ['flame'], steps: 1, stepIdx: 0, phase: 'cooking', elapsed: 0, cookDuration: 3, patienceMax: 100, patienceLeft: 100, edibleStars: 3, darkStars: 0, tasteResult: 'good', eatDuration: 4 };
  for (let n = 0; !s.errand?.out && n < 400; n++) g.tick(); assert(s.errand?.out && !s.seats.some(Boolean), 'the boss gets away');
  { const gold = s.gold; s.market.chefOrder = false; g.shop([dish]); assert.equal(s.errand, null, 'switched off on the way: nothing is bought'); assert.equal(s.gold, gold); s.market.chefOrder = true; }
  s.vault.rotten_beef = 0; s.market.chefOrder = false; s.market.shopRest = 0; for (let n = 0; n < 200; n++) g.shop([dish]); assert.equal(s.errand, null); }

// Free gathering ends at its limit, then says so, and comes back with the hour.
Object.assign(s, { staff: [], gold: 0, vault: {}, seats: Array(8).fill(null), autoClose: true, events: [] }); s.upgrades.gatherQty = 5; s.market.gathered = D.gatherLimit(5) - 2; s.autoGatherSec = 99; g.tick();
assert.equal(s.vault.rotten_beef, 2, 'only what is left of the hour'); s.vault = {}; s.autoGatherSec = 99; g.tick(); assert(!s.vault.rotten_beef); assert(s.events.some(e => e.includes('用完了')));
now += 3600e3; s.autoGatherSec = 99; g.tick(); assert.equal(s.vault.rotten_beef, 5); assert(D.gatherLimit(1) < D.gatherLimit(2));
// Hours away are hours for the market too: free gathering is not stuck at one hour's worth.
Object.assign(s, { vault: { cracked_bowl: 9 }, staff: [], rep: 60, autoClose: false, seenAt: now, lastStaffMin: 0 }); s.market.gathered = D.gatherLimit(5); s.wasted = 0;
now += D.AWAY.maxHours * 3600e3; g.clock(); assert(s.gold > 0, 'earned after the first hour'); assert(s.market.hourIdx === Math.floor(now / 3600e3));

// Big steps ask for one deed out of two, so neither fighters nor farmers are stuck. Gold alone is not enough.
for (const f of D.FLOORS) { if (!f.deed) continue; assert(Object.keys(f.deed).filter(k => k !== 'grade').length === 2 || f.deed.items); assert(!f.deed.boss || g.ready); }
const step = D.FLOORS.find(f => f.deed?.bosses); Object.assign(s, { gold: 1e9, farmLv: 1, bestTimes: {} }); assert(!g.ready(step));
s.farmLv = step.deed.farm; assert(g.ready(step)); s.farmLv = 1; s.bestTimes = { boss2_d1: 9 }; assert(g.ready(step), 'any boss counts, not one named boss'); s.gold = step.cost - 1; assert(!g.ready(step));
for (let i = 2; i < D.FLOORS.length; i++) assert(D.FLOORS[i].cost > D.FLOORS[i - 1].cost * 1.2, 'each step costs clearly more: ' + i);
// Old saves: nothing bought is taken away, and the new fields appear.
const old = JSON.parse(JSON.stringify(s)); old.floor = 13; old.gold = 5; old.upgrades.chef = 10; old.staff = [{ ...chef, wage: 90 }]; old.wageV = 0; for (const k of ['ordered', 'gathered', 'chefOrder', 'orderSpent']) delete old.market[k]; delete old.wasted;
const o = boot(old); assert.equal(o.state.floor, 13); assert.equal(o.state.upgrades.chef, 10); assert(o.state.staff[0].wage > 90 && o.state.payGrace, 'the raise runs while the game starts'); o.tick(); o.state.gold = 1e5; assert(o.order('rad_fish', 3) > 0);
console.log('Economy passed: orders, chef, free gathering, hours away, deeds, old saves');
