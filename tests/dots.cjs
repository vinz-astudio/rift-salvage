// Run from the game root: node tests/dots.cjs
// Red dots: each thing that waits for the player is listed with the keys that lead to it, and leaves the list once it is done.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; const now = 1.8e12;
const els = {}, db = {};
const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
  localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
vm.runInContext('Date.now = () => wall()', c);
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
const T = c.window.__RIFT_TEST__, s = T.getState(), D = c.window.RIFT_DATA, F = D.FARM;
require('./saves/older.cjs')(s, D);
const keysOf = thing => { const x = T.todoList().find(e => e[0] === thing); return x && [...x.slice(1)]; };
const waits = (thing, keys, why) => assert.deepEqual(keysOf(thing), keys, why || thing), done = (thing, why) => assert.equal(keysOf(thing), undefined, why || thing);

// Nothing to do: no dots at all.
s.gold = 0; s.vault = {}; s.dishes = []; s.menu = {}; s.staff = []; s.staging = []; s.cruiseActive = false; s.adv.free = 0; s.adv.bxp = 0; s.adv.tree = {}; const T0 = T.adventure().test; s.adv.skills = T0.putSkill ? [0, 1, 2, 3, 4].map(() => ({ on: 'combo3', ids: [] })) : [null, null, null, null, null];
s.adv.equip = {}; s.adv.equipBag = []; s.adv.gearInv = {}; s.farm = [1, 2].map(() => ({ id: F.free, end: now + 1e6 })); s.farmOrder = null; s.swaps = { day: 1e9, list: [] }; s.market.offers = [];
assert.deepEqual([...T.todoList()], []);

// Diner.
s.daily.quests[1].prog = s.daily.quests[1].target; waits('[data-dq="1"]', ['#btnDaily', '#btnModeRest']); s.daily.quests[1].claimed = true; done('[data-dq="1"]');
s.gold = 1e9; for (const k in D.UPGRADES) waits(`[data-upg="${k}"]`, ['[data-page="rest:upg"]', '#btnRest', '#btnModeRest']);
waits('#btnExpand', ['[data-page="rest:upg"]', '#btnRest', '#btnModeRest']);
for (const [k, u] of Object.entries(D.UPGRADES)) s.upgrades[k] = u.max; s.floor = D.FLOORS.length - 1; assert(!T.todoList().some(x => /data-upg|btnExpand/.test(x[0])), 'nothing left to upgrade');
// At the last floor (past the level the boards open at) the medals of the finished diner and of levels 10, 17 and 23 wait to be claimed, and leaves the list once it is.
for (const m of ['story', 'level10', 'level17', 'level23']) { waits(`[data-claim="${m}"]`, ['#meTabMarks', '#btnMe']); c.window.RIFT_HONORS.of(s).got[m] = now; done(`[data-claim="${m}"]`); }
const crew = i => `.staff-card:has([data-s-morn="${i}"])`;
s.staff = [{ role: 'waiter', shiftMorning: true, onDuty: true, stamina: 50 }, { role: 'waiter', stamina: 50 }, { role: 'waiter', shiftEvening: true, onDuty: true, stamina: 0 }];
done(crew(0)); for (const i of [1, 2]) waits(crew(i), ['[data-page="rest:crew"]', '#btnRest', '#btnModeRest']); s.staff = [];
// A dish without its cooker points at the dish and, when the cooker is in stock, at its card.
const stove = D.FURNITURE.find(f => f.cat === 'stove' && f.methods.length); s.layout = []; s.furnitureInv = {};
s.dishes = [{ id: 1, name: 'd', steps: 1, reqLevel: 1, edibleStars: 1, darkStars: 0, methods: [stove.methods[0]], materials: { rotten_beef: 1 } }]; s.menu = { 1: { active: true, price: 9 } };
const dish = '.card-row:has([data-toggle-dish="1"])', card = `#buildBody [data-card="${stove.id}"]`;
waits(dish, ['[data-page="menu:price"]', '#btnMenu', '#btnModeRest']); done(card);
s.furnitureInv = { [stove.id]: 1 }; waits(card, ['[data-build="stove"]', '#btnEditLayout', '#btnModeRest']);
s.layout = [{ id: stove.id, x: 1, y: 1 }]; done(dish); done(card);
// Out of food: the market key, when the market can help.
s.market.offers = [{ id: 'rotten_beef', stock: 5, maxStock: 5, price: 3 }]; const buy = '[data-mkt-buy="0"][data-qty="1"]', market = ['[data-page="kitchen:market"]', '#btnKitchen', '#btnModeRest'];
waits(buy, market); s.staff = [{ role: 'chef', shiftMorning: true, stamina: 9 }]; done(buy); waits('#btnBuyOnce', market); s.vault.rotten_beef = 1; done('#btnBuyOnce', 'something can be cooked');
const u = D.UTENSILS.find(x => !s.unlockedUtensils.includes(x.id)); Object.assign(s.vault, u.cost); waits(`[data-make="${u.id}"]`, ['[data-page="kitchen:tools"]', '#btnKitchen', '#btnModeRest']); s.unlockedUtensils.push(u.id); done(`[data-make="${u.id}"]`);
s.dishes = [];

// Exploring.
// A cruise left open is no task, whatever energy is left; a ruin half done is one.
for (const energy of [0, 1, 18]) { s.cruiseActive = true; s.energy = energy; assert.deepEqual([...T.todoList()], [], 'an open cruise, energy ' + energy); } s.cruiseActive = false;
s.adv.route = { events: ['duel', 'fish'], index: 0, foe: 0 }; waits('#expedition', ['#btnModeMap']); delete s.adv.route; done('#expedition');
// Loot that did not fit waits while there is room for it, or energy to send the full box home.
const toBag = ['#btnBag', '#expedition', '#btnModeMap'], bagWas = s.boxes[0].splice(0), one = { id: 'rotten_beef', count: 1, shape: [[0, 0]] };
s.staging = [one]; s.energy = 1; waits('[data-put="0"]', toBag); done('#btnTeleBag');
while (!s.staging[1]) T.addLoot('rotten_beef', 99); s.staging = [one]; done('[data-put="0"]', 'the box is full'); done('#btnTeleBag', 'too little energy'); assert.deepEqual([...T.todoList()], []);
s.energy = D.BOX_TELEPORT_COST; waits('#btnTeleBag', toBag); s.staging = []; done('#btnTeleBag'); s.boxes[0].splice(0, 1e9, ...bagWas);
s.exploreLv = 1; s.exploreXp = 1e6; waits('#btnUpExplore', ['#btnProbTable', '#btnModeMap']); s.exploreLv = 3; done('#btnUpExplore');
s.adv.free = 1; waits('[data-node="hands"]', ['[data-branch="1"]', '[data-page="skills:tree"]', '#btnCamp', '#btnModeMap']); assert.equal(T.adventure().test.learn('hands'), true); done('[data-node="hands"]');
// An empty open slot waits while a learned skill is in none.
const row = i => `.skill-slot:has([data-skill="${i}"]), [data-slotpick="${i}"]`;
waits(row(0), ['[data-page="skills:slots"]', '#btnCamp', '#btnModeMap']); done(row(T0.slots()), 'a closed slot');
if (T0.putSkill) T0.putSkill(0, 'hands'); else T0.setSkill(0, 'hands', 'combo3');
assert(!T.todoList().some(x => /slotpick/.test(x[0])), 'every learned skill is carried');
s.adv.bxp = 1e5; s.adv.tree.torch = 1; assert(T0.slots() > 1); done(row(0), 'the slot is filled'); waits(row(1), ['[data-page="skills:slots"]', '#btnCamp', '#btnModeMap']); s.adv.bxp = 0; s.adv.tree.torch = 0;
// Better gear (no worse in any stat, better in one) waits until it has been looked at.
const place = D.EQUIP_SLOTS[0].id, piece = (uid, x) => ({ uid, slot: place, name: uid, ico: '', tier: 1, dmg: 1, arc: 1, rolled: true, ...x });
s.adv.equip = { [place]: 'worn' }; s.adv.equipBag = [piece('worn'), piece('same'), piece('strong', { dmg: 2 }), piece('trade', { dmg: 9, arc: 0 }), piece('weak', { dmg: 0 })];
s.adv.newGear = ['same', 'strong', 'trade', 'weak']; assert.deepEqual([...T.adventure().todo().wear].map(x => x.id), ['strong']); s.adv.newGear = []; assert.equal(T.adventure().todo().wear.length, 0, 'seen and left unworn'); s.adv.equip = {}; s.adv.equipBag = [];
const gear = Object.values(D.EQUIP_ITEMS)[0]; s.adv.gearInv = { [gear.id]: 2 }; s.adv.newGear = [gear.id]; waits(`[data-own="${gear.id}"], #gearPick [data-equip="${gear.id}"]`, [`[data-place="${gear.slot}"]`, '[data-page="trip:store"]', '#btnTrip', '#btnModeMap']); T.adventure().test.equipItem(gear.id); done(`[data-own="${gear.id}"], #gearPick [data-equip="${gear.id}"]`, 'the spare one is no better');

// Factory.
s.gold = 0; s.vault = {}; s.farm = [{ id: F.free, end: now - 1, n: 1, ms: 1 }, { id: F.free, end: 0 }, { id: F.free, end: now + 1e6 }, { id: F.free, end: 0, auto: true }];
waits('#plot0', ['#btnFarm'], 'ripe'); waits('#plot1', ['#btnFarm'], 'empty'); done('#plot2', 'growing'); done('#plot3', 'a robot has it'); done('#plot4');
s.vault.scrap_wire = 99; waits('#plot4', ['#btnFarm'], 'can be repaired');
const next = F.levels[s.farmLv || 1]; s.gold = next.gold || 0; s.vault = { ...next.cost }; waits('#farmUpgrade', ['#farmUp', '#btnFarm']); s.vault = {}; done('#farmUpgrade');
s.farm = [{ id: F.free, end: 0 }]; s.farmOrder = { need: { [F.free]: 3 }, got: {} }; const order = `[id^="order-"][id$="-${F.free}"]`, way = tab => ['#orderTab-' + tab, '#farmOrders', '#btnFarm'];
waits(order, way('rest')); s.farm = [{ id: F.free, end: now + 1e6, n: 9, ms: 1 }, { id: F.free, end: 0 }]; done(order, 'on the way'); s.farmOrder = null;
s.vault = {}; s.swaps.list = [{ feed: 2, get: { scrap_wire: 1 } }]; done('#swap-0'); s.vault.rotten_beef = 2; waits('#swap-0', way('swap'));
{ const today = c.window.RIFT_ADVENTURE.dayOf(now); s.swaps.seen = today; done('#swap-0', 'looked at today'); s.swaps.seen = today - 1; waits('#swap-0', way('swap'), 'back the next day'); }
s.swaps.list[0].done = true; done('#swap-0');
{ s.adv.gearWait = [{ uid: 'late', slot: 'pet' }]; waits('#gearWait', ['[data-page="trip:store"]', '#btnTrip', '#btnModeMap']); s.adv.gearWait = []; done('#gearWait'); }
console.log('Dots passed: diner, exploring, factory');
