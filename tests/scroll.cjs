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
for (const file of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'events', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    globalThis.game = { openDrawer, showPage, drawWindow, openCodex, drawCodex, codexView, renderLab, lab: () => lab };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const g = c.game;
const after = (id, act) => { get(id).scrollTop = 300; act(); return get(id).scrollTop; };
g.openDrawer('rest');
assert.equal(after('tabRest', g.drawWindow), 300, 'the same tab stays');
assert.equal(after('tabRest', () => g.showPage('rest', 'hire')), 0, 'another tab starts at the top');
assert.equal(after('tabRest', g.drawWindow), 300, 'hiring stays');
assert.equal(after('tabRest', () => g.openDrawer('rest')), 0, 'a window opened again starts at the top');
assert.equal(after('tabRest', g.drawWindow), 300);
g.openCodex('btnCodexMat');
assert.equal(after('codexScroll', g.drawCodex), 300, 'a kitchen tick leaves the codex alone');
assert.equal(after('codexScroll', () => { g.codexView.tier = 2; g.drawCodex(); }), 0, 'another filter starts at the top');
assert.equal(after('codexScroll', () => g.openCodex('btnCodexTool', 'furn')), 0, 'another tab starts at the top');
g.openDrawer('menu', 'lab');
assert.equal(after('tabMenu', g.renderLab), 300, 'picking ingredients stays');
assert.equal(after('tabMenu', () => { g.lab().view = 'pick'; g.renderLab(); }), 0, 'another step of the lab starts at the top');
const html = fs.readFileSync('index.html', 'utf8');
for (const key of ['data-page="rest:upg"', 'data-page="menu:price"', 'data-page="kitchen:tools"', 'data-page="trip:stats"', 'data-page="skills:tree"', 'id="codexTabs"', 'id="codexFilter"', 'id="bagFilter"'])
  assert(html.lastIndexOf('page-top', html.indexOf(key)) > html.lastIndexOf('drawer-scroll', html.indexOf(key)), key + ' must sit in the part that stays in view');
console.log('Scroll position per page passed');
