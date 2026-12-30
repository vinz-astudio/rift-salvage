// Run from the game root: node tests/stock.cjs
// The stock page of the kitchen: use per hour, how long food lasts, who restocks it, order, filters and what the card on top says.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, els = {};
const get = id => els[id] ??= { hidden: false, innerHTML: '', value: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
  localStorage: { getItem: () => null, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let s = fs.readFileSync(f + '.js', 'utf8');
  if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.g = { state, D, menuUse, stockRows, stockView, freshStock, renderStock, stockFind, lasts, guessPace };})();');
  vm.runInContext(s, c, { filename: f + '.js' });
}
const { g } = c, { state: s, D } = g, near = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' is not ' + b), pane = () => get('restStockPane').innerHTML;
const ids = () => [...pane().matchAll(/data-stock="(\w+)"/g)].map(m => m[1]), head = () => pane().match(/<h3>(.*?)<\/h3>/)[1];
const dish = (id, materials) => ({ id, name: 'd' + id, steps: 1, reqLevel: 1, edibleStars: 5, darkStars: 0, methods: ['flame'], materials });
const set = (vault, over = {}) => { Object.assign(s, { rep: 300, gold: 1e6, staff: [], vault, dishes: [dish(1, { crystal_crab: 2, ash_salt: 1 }), dish(2, { pure_wagyu: 1, ash_salt: 1 })], menu: { 1: { active: true, price: 500 }, 2: { active: true, price: 500 } } }, over);
  s.upgrades.thrift = 0; Object.assign(s.market, { pace: { 1: .01, 2: .005 }, chefOrder: true, offers: [], ordered: {} }); g.freshStock(); };

// Use: portions sold a second, times the pieces in a portion, over all dishes; less with the thrift upgrade.
set({ crystal_crab: 72, pure_wagyu: 90, ash_salt: 540, rust_plate: 7 });
let use = g.menuUse(); near(use.crystal_crab.hour, 72); near(use.pure_wagyu.hour, 18); near(use.ash_salt.hour, 54); assert.equal(use.ash_salt.dishes.length, 2); assert.equal(use.rust_plate, undefined);
s.upgrades.thrift = 5; near(g.menuUse().crystal_crab.hour, 72 * (1 - D.thriftChance(5))); s.upgrades.thrift = 0;
// A dish that sold nothing, or has no record yet, is estimated and says so.
for (const pace of [{ 1: 0, 2: .005 }, { 2: .005 }, undefined]) { s.market.pace = pace; use = g.menuUse(); assert(use.crystal_crab.guess && use.crystal_crab.hour > 0); near(use.crystal_crab.hour, g.guessPace(2) * 7200); }
s.market.pace = { 1: .01, 2: .005 }; assert(!g.menuUse().crystal_crab.guess);
s.menu[1].active = false; assert(!g.menuUse().crystal_crab, 'a paused dish uses nothing'); s.menu[1].active = true;

// What runs out first stands on top, what no dish uses at the end; the card names the kind.
g.renderStock(); assert.deepEqual(ids(), ['crystal_crab', 'pure_wagyu', 'ash_salt', 'rust_plate']); assert.equal(head(), '最缺：水产，约 1 小时用完');
const inspect = id => get('restStockPane').onclick({ target: { closest: sel => sel === '[data-stock]' ? { dataset: { stock: id }, parentElement: {} } : null } });
inspect('pure_wagyu'); assert(!s.lessons.n.stock_first);
inspect('crystal_crab'); assert.equal(s.lessons.n.stock_first, 1);
inspect('crystal_crab'); assert.equal(s.lessons.n.stock_first, 1, 'closing does not count');
// Food that is needed is listed at none left, too.
set({ pure_wagyu: 90, ash_salt: 540 }); g.renderStock(); assert.equal(ids()[0], 'crystal_crab'); assert.equal(head(), '最缺：水产，已经用完');
// With a chef, what can be ordered is no worry. What cannot be ordered still is.
const chef = [{ uid: 'c', role: 'chef', onDuty: true, wage: 1, stamina: 50 }], rare = Object.keys(D.ITEMS).find(id => D.ITEMS[id].cat === 'meat' && D.ITEMS[id].tier > D.ORDER.maxTier && !id.endsWith('__up'));
set({ crystal_crab: 1, ash_salt: 1 }, { staff: chef, dishes: [dish(1, { crystal_crab: 2, ash_salt: 1 })] }); g.renderStock();
assert(Object.values(g.menuUse()).every(u => u.bought)); assert.equal(head(), '厨师会自动进货，不怕断货'); assert(pane().includes('自己收集水产最省') && pane().includes('厨师会补'));
s.dishes.push(dish(2, { rad_fish: 1, ash_salt: 1 })); s.menu[1].auto = false; use = g.menuUse(); assert(!use.crystal_crab.bought && use.rad_fish.bought && use.ash_salt.bought, 'bought for the ticked dish only, shared food with it');
s.market.chefOrder = false; assert(Object.values(g.menuUse()).every(u => !u.bought), 'nothing is bought when switched off');
set({ [rare]: 18, ash_salt: 1 }, { staff: chef, dishes: [dish(1, { [rare]: 1, ash_salt: 1 })] }); assert(!g.menuUse()[rare].bought); g.renderStock(); assert.equal(ids()[0], rare); assert(head().startsWith('最缺：肉类'));

// Filters and orders.
set({ crystal_crab: 72, pure_wagyu: 90, ash_salt: 540, rust_plate: 7 });
const find = change => { g.freshStock(); g.stockFind(change); return ids(); };
assert.deepEqual(find({ cat: 'sea' }), ['crystal_crab']); assert.deepEqual(find({ show: 'spare' }), ['rust_plate']); assert.deepEqual(find({ show: 'low' }), ['crystal_crab', 'pure_wagyu']);
assert.deepEqual(find({ sort: 'few' })[0], 'rust_plate'); assert.deepEqual(find({ sort: 'many' })[0], 'ash_salt'); assert.deepEqual(find({ sort: 'use' }).slice(0, 2), ['crystal_crab', 'ash_salt']); assert(find({ tier: 5 }).length === 0 && pane().includes('没有符合条件的素材'));
// Nothing on sale: said plainly, and the stock is still listed.
set({ rust_plate: 7 }, { dishes: [], menu: {} }); g.renderStock(); assert.equal(head(), '菜单上还没有在卖的菜'); assert.deepEqual(ids(), ['rust_plate']);
assert.deepEqual([0, .5, 2.04, 30, 500].map(g.lasts), ['用完了', '约 30 分钟', '约 2 小时', '约 1 天', '10 天以上']);
// Gentle price-elasticity order weights: I-IV 1.0, V 0.5, VI 0.3; solo VI takes 100% pace.
const t5Id = Object.keys(D.ITEMS).find(id => D.ITEMS[id].tier === 4 && !id.endsWith('__up') && !D.isVessel(id));
const t6Id = Object.keys(D.ITEMS).find(id => D.ITEMS[id].tier === 5 && !id.endsWith('__up') && !D.isVessel(id));
set({ crystal_crab: 10, [t5Id]: 10, [t6Id]: 10 }, {
  dishes: [dish(1, { crystal_crab: 1 }), dish(2, { [t5Id]: 1 }), dish(3, { [t6Id]: 1 })],
  menu: { 1: { active: true, price: 500 }, 2: { active: true, price: 1500 }, 3: { active: true, price: 3000 } }
});
s.market.pace = {};
use = g.menuUse();
near(use[t5Id].hour / use.crystal_crab.hour, 0.5);
near(use[t6Id].hour / use.crystal_crab.hour, 0.3);
set({ [t6Id]: 10 }, { dishes: [dish(3, { [t6Id]: 1 })], menu: { 3: { active: true, price: 3000 } } });
s.market.pace = {};
near(g.menuUse()[t6Id].hour, g.guessPace(1, 1) * 3600);
console.log('Stock page passed: use, order, chef, filters, card');
