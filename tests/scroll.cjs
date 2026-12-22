// Run from the game root: node tests/scroll.cjs
// Another page or tab starts at the top of its list; drawing the same page again leaves the list where it is.
// The real swipe on a phone screen is checked by tools/screens/scroll-check.cjs.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, elements = {};
const get = id => elements[id] ??= {
  classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: {}, dataset: {}, scrollTop: 0,
  querySelectorAll: () => [], querySelector: () => get('any'), setAttribute: noop, addEventListener: noop, appendChild: noop
};
const c = vm.createContext({
  window: { addEventListener: noop }, navigator: { userAgent: '' },
  document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null },
  localStorage: { getItem: noop, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop,
  requestAnimationFrame: noop, cancelAnimationFrame: noop, performance, console
});
for (const file of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    globalThis.game = { openDrawer, showRestTab, showShopTab, renderRestaurant, renderWorkshop, renderLab, vaultView, lab: () => lab };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const g = c.game;
const after = (id, act) => { get(id).scrollTop = 300; act(); return get(id).scrollTop; };
g.openDrawer('rest');
assert.equal(after('tabRest', g.renderRestaurant), 300, 'the same tab stays');
assert.equal(after('tabRest', () => { g.showRestTab('upg'); g.renderRestaurant(); }), 0, 'another tab starts at the top');
assert.equal(after('tabRest', g.renderRestaurant), 300, 'an upgrade stays');
assert.equal(after('tabRest', () => g.openDrawer('rest')), 0, 'a window opened again starts at the top');
assert.equal(after('tabRest', g.renderRestaurant), 300);
g.showShopTab('vault'); g.openDrawer('shop');
assert.equal(after('tabShop', g.renderWorkshop), 300, 'a restaurant tick leaves the vault alone');
assert.equal(after('tabShop', () => { g.vaultView.cat = 'sea'; g.renderWorkshop(); }), 0, 'another filter starts at the top');
g.openDrawer('lab');
assert.equal(after('tabLab', g.renderLab), 300, 'picking ingredients stays');
assert.equal(after('tabLab', () => { g.lab().currentStep++; g.renderLab(); }), 0, 'the next step starts at the top');
const html = fs.readFileSync('index.html', 'utf8');
for (const key of ['data-rtab="menu"', 'data-wtab="utensils"', 'id="vaultTools"', 'id="bagFilter"'])
  assert(html.lastIndexOf('page-top', html.indexOf(key)) > html.lastIndexOf('drawer-scroll', html.indexOf(key)), key + ' must sit in the part that stays in view');
console.log('Scroll position per page passed');
