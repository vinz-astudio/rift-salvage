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
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'events', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, tick: stepRestaurantTick, clock: runClock, order: orderIn, chef: runChefOrders, ready: floorReady, market: refreshMaterialMarket };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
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

// The chef orders what sells at a profit, never at a loss, and less when meals go to waste.
const chef = { uid: 'c', role: 'chef', name: 'c', skill: 5, onDuty: true, shiftMorning: true, shiftEvening: true, stamina: 100, mood: 100, loyalty: 100, wage: 1 };
const dish = { id: 1, name: 'd', steps: 1, methods: ['flame'], edibleStars: 4, darkStars: 0, materials: { rotten_beef: 1 } };
const kitchen = over => { Object.assign(s, { gold: 1000, rep: 500, staff: [{ ...chef }], vault: { cracked_bowl: 9 }, dishes: [dish], menu: { 1: { active: true, price: 100 } }, wasted: 0, seats: Array(8).fill(null) }, over); Object.assign(s.market, { ordered: {}, chefOrder: true }); return g.chef([dish]); };
s.guide.done = true; s.farmBought = {}; assert(kitchen()); assert.equal(s.vault.rotten_beef, 1); assert.deepEqual({ ...s.farmBought }, { rotten_beef: 1 }, 'the factory hears what was paid for'); let more = 1; while (g.chef([dish])) more++; assert.equal(more, D.ORDER.ahead(500, 1), 'some minutes ahead, no more'); assert(D.ORDER.ahead(500, 1) > D.ORDER.ahead(500, 4) && D.ORDER.ahead(20000, 6) > D.ORDER.ahead(100, 6));
assert(!kitchen({ menu: { 1: { active: true, price: first - 2 } } }), 'not at a loss'); assert(!kitchen({ wasted: .9 }), 'not for guests who leave');
assert(!kitchen({ staff: [] })); s.guide.done = false; assert(kitchen({ wasted: .8 }), 'first dishes of the main quest stay in stock'); assert(!kitchen({ menu: { 1: { active: true, price: first - 2 } } })); s.guide.done = true; assert(!kitchen({ menu: { 1: { active: true, price: 100, auto: false } } })); kitchen(); s.market.chefOrder = false; s.vault.rotten_beef = 0; assert(!g.chef([dish]));

// Free gathering ends at its limit, then says so, and comes back with the hour.
Object.assign(s, { staff: [], gold: 0, vault: {}, seats: Array(8).fill(null), autoClose: true, events: [] }); s.upgrades.gatherQty = 5; s.market.gathered = D.gatherLimit(5) - 2; s.autoGatherSec = 99; g.tick();
assert.equal(s.vault.rotten_beef, 2, 'only what is left of the hour'); s.vault = {}; s.autoGatherSec = 99; g.tick(); assert(!s.vault.rotten_beef); assert(s.events.some(e => e.includes('用完了')));
now += 3600e3; s.autoGatherSec = 99; g.tick(); assert.equal(s.vault.rotten_beef, 5); assert(D.gatherLimit(1) < D.gatherLimit(2));
// Hours away are hours for the market too: free gathering is not stuck at one hour's worth.
Object.assign(s, { vault: { cracked_bowl: 9 }, staff: [], rep: 60, autoClose: false, seenAt: now, lastStaffMin: 0 }); s.market.gathered = D.gatherLimit(5); s.wasted = 0;
now += D.AWAY.maxHours * 3600e3; g.clock(); assert(s.gold > 0, 'earned after the first hour'); assert(s.market.hourIdx === Math.floor(now / 3600e3));

// Big steps ask for one deed out of two, so neither fighters nor farmers are stuck. Gold alone is not enough.
for (const f of D.FLOORS) { if (!f.deed) continue; assert(Object.keys(f.deed).filter(k => k !== 'grade').length === 2 || f.deed.items); assert(!f.deed.boss || g.ready); }
const step = D.FLOORS.find(f => f.deed?.boss); Object.assign(s, { gold: 1e9, farmLv: 1, bestTimes: {} }); assert(!g.ready(step));
s.farmLv = step.deed.farm; assert(g.ready(step)); s.farmLv = 1; s.bestTimes = { [step.deed.boss + '_1']: 9 }; assert(g.ready(step)); s.gold = step.cost - 1; assert(!g.ready(step));
for (let i = 2; i < D.FLOORS.length; i++) assert(D.FLOORS[i].cost > D.FLOORS[i - 1].cost * 1.2, 'each step costs clearly more: ' + i);
// Old saves: nothing bought is taken away, and the new fields appear.
const old = JSON.parse(JSON.stringify(s)); old.floor = 13; old.gold = 5; old.upgrades.chef = 10; old.staff = [{ ...chef, wage: 90 }]; old.wageV = 0; for (const k of ['ordered', 'gathered', 'chefOrder', 'orderSpent']) delete old.market[k]; delete old.wasted;
const o = boot(old); assert.equal(o.state.floor, 13); assert.equal(o.state.upgrades.chef, 10); assert(o.state.staff[0].wage > 90 && o.state.payGrace, 'the raise runs while the game starts'); o.tick(); o.state.gold = 1e5; assert(o.order('rad_fish', 3) > 0);
console.log('Economy passed: orders, chef, free gathering, hours away, deeds, old saves');
