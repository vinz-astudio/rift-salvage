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
    globalThis.game = { state, tick: stepRestaurantTick };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const { state, tick } = c.game;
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
