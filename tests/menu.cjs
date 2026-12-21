// Run from the game root: node tests/menu.cjs
// A restaurant tick must not replace the price field while the player is typing in it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const elements = {};
const get = id => elements[id] ??= {
  classList: { contains: () => id === 'drawer', toggle: noop, add: noop, remove: noop },
  style: {}, dataset: {}, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop
};
const document = { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null };
const c = vm.createContext({
  window: { addEventListener: noop }, navigator: { userAgent: '' }, document,
  localStorage: { getItem: noop, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop,
  requestAnimationFrame: noop, cancelAnimationFrame: noop, performance, console
});
for (const file of ['data', 'items-extra', 'recipes-ur', 'feedback', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    activeMainTab = 'rest'; activeRestTab = 'menu';
    globalThis.game = { state, D, normalizeExplore, renderRestaurantMenu, finalizeCurrentStep, lab: () => lab, tick: stepRestaurantTick };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const { state, tick, D, normalizeExplore, renderRestaurantMenu } = c.game;
state.dishes = [{ id: 1, name: 'test', reqLevel: 1, edibleStars: 1, darkStars: 0, materials: { rotten_beef: 1 } }];
state.menu = { 1: { active: true, price: 20 } };

let renders = 0, html = '';
Object.defineProperty(get('restMenuPane'), 'innerHTML', { get: () => html, set: v => { html = v; renders++; } });
function ticks(focused) {
  document.activeElement = focused;
  renders = 0;
  // A growing gather timer marks every tick as changed.
  for (let i = 0; i < 5; i++) { state.autoGatherSec = 1; tick(); }
  return renders;
}
assert.equal(ticks({ matches: () => false }), 5, 'menu refreshes when no price field is focused');
assert.equal(ticks({ matches: sel => sel === '[data-price-dish]' }), 0, 'menu was rebuilt while a price was being typed');
assert.equal(ticks(null), 5, 'menu refresh resumes after typing');
assert(html.includes('data-price-dish="1"'));
console.log('Menu price field survives restaurant ticks');

// Price cap: 1.5 times the suggested price, on input and in older saves.
const dish = state.dishes[0], ur = { id: 'ur', isUR: true, name: 'ur', reqLevel: 1, edibleStars: 5, darkStars: 0, steps: 5, materials: { rotten_beef: 1 } };
const max = D.getDishMaxPrice(dish);
assert.equal(max, Math.floor(D.calcSuggestedPrice(1, undefined, false, dish.materials) * 1.5));
assert(D.getDishMaxPrice(ur) > D.getDishMaxPrice({ ...ur, isUR: false }));
const field = { dataset: { priceDish: '1' } };
get('restMenuPane').querySelectorAll = sel => sel === '[data-price-dish]' ? [field] : [];
state.rep = 9999;
renderRestaurantMenu();
for (const [typed, saved] of [[max + 500, max], [max, max], [7, 7], ['', 1]]) {
  field.value = typed; field.onchange();
  assert.equal(state.menu[1].price, saved);
}
assert(html.includes('最高 ' + max));
const old = normalizeExplore({ dishes: [dish, ur], menu: { 1: { active: true, price: 5000 }, ur: { active: false, price: 9 } } });
assert.equal(old.menu[1].price, max);
assert.equal(old.menu[1].active, true);
assert.equal(old.menu.ur.price, 9);
normalizeExplore({});
console.log('Dish price cap passed');

// Stock: every dish pays for its ingredients.
const { finalizeCurrentStep, lab } = c.game;
Object.assign(state, { rep: 100, layout: [{ id: 'f_scrap_table', x: 1, y: 1 }, { id: 'f_scrap_table', x: 3, y: 1 }], vault: { cracked_bowl: 4, rotten_beef: 3 }, seats: Array(8).fill(null), events: [] });
state.dishes = [dish]; state.menu = { 1: { active: true, price: 5 } };
let cooked = 0;
for (let i = 0; i < 25; i++) { const was = [...state.seats]; tick(); state.seats.forEach((x, k) => { if (x && x !== was[k]) cooked++; }); }
assert(cooked <= 3 + 2, 'more dishes than ingredients: ' + cooked);
state.seats.fill(null); state.vault = { cracked_bowl: 4 }; state.autoGatherSec = 0; state.events = [];
tick();
assert(state.seats.every(x => !x), 'cooked with no ingredients');
for (let i = 0; i < 11; i++) tick();
assert(state.events.some(e => e.includes('自动采集带回')), 'free supplies must be announced');
state.seats.fill(null); state.dishes = [{ ...dish, materials: {} }]; state.vault = { cracked_bowl: 4 };
for (let i = 0; i < 20; i++) tick();
assert(state.seats.every(x => !x), 'a recipe without ingredients must not cook');
renderRestaurantMenu();
assert(html.includes('请重新研发'));
// The restaurant used the chosen item while the player was still cooking.
Object.assign(lab(), { phase: 'step', currentStep: 1, totalSteps: 1, products: [], allMaterialsUsed: [] });
const draft = () => Object.assign(lab().stepDraft, { main: { source: 'vault', id: 'rotten_beef' }, aux: [], seasonings: [], charVal: 10 });
draft(); state.vault = { cracked_bowl: 1, rotten_beef: 0 };
finalizeCurrentStep();
assert.equal(lab().products.length, 0); assert.equal(lab().allMaterialsUsed.length, 0);
draft(); state.vault.rotten_beef = 1;
finalizeCurrentStep();
assert.equal(lab().allMaterialsUsed.join(), 'rotten_beef'); assert.equal(state.vault.rotten_beef, 0);
// Auto-gather brings common food only and says what must be found.
const rareId = Object.keys(D.ITEMS).find(id => D.ITEMS[id].tier === 3);
state.dishes = [{ ...dish, materials: { rotten_beef: 1, [rareId]: 1 } }]; state.seats.fill(null); state.autoGatherSec = 0; state.events = [];
state.vault = { cracked_bowl: 4 };
for (let i = 0; i < 200; i++) tick();
assert.equal(state.vault.rotten_beef, 1); assert.equal(state.vault[rareId] || 0, 0);
assert(state.seats.every(x => !x));
assert(state.events[0].includes('缺少' + D.ITEMS[rareId].name));
console.log('Ingredient accounting passed');
// One step takes 5 seconds, longer dishes more. Only a better chef or stove shortens it, down to 1 second.
const slow = Array.from({ length: 8 }, (_, i) => D.getCookSeconds(i + 1));
assert(slow[0] === 5 && slow.every((s, i) => !i || s > slow[i - 1]), slow.join());
for (let steps = 1; steps <= 8; steps++) assert(Math.abs(D.getPatienceDrain(steps) * D.getCookSeconds(steps) - 16.5 * steps) < 1e-9);
const cookFor = chef => {
  Object.assign(state, { layout: [{ id: 'f_scrap_table', x: 1, y: 1 }], vault: { cracked_bowl: 1, rotten_beef: 9 }, seats: Array(8).fill(null), dishes: [{ ...dish, steps: 1 }], menu: { 1: { active: true, price: 5 } } });
  state.upgrades.chef = chef; tick();
  const s = state.seats.find(Boolean); let n = 0;
  while (s.phase !== 'cooking') tick();
  while (s.phase === 'cooking') { tick(); n++; }
  return n;
};
const times = [1, 5, 10].map(cookFor);
assert(times[0] === 5 && times[0] > times[1] && times[1] > times[2] && times[2] === 1, times.join());
assert.equal(D.getCookSeconds(1, .01), 1);
state.upgrades.chef = 1;
console.log('Cooking time passed: one step at chef 1, 5, 10 =', times.join(' / '), 's');
for (const key of ['gatherSpeed', 'gatherQty']) assert(D.UPGRADES[key].mult >= 2, key + ' must at least double');
