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
    globalThis.game = { get pageOf() { return pageOf; }, WINDOWS, CODEX, setMainMode, setBuildMode, orderView, build: t => t ? buildTab = t : buildTab, orders: t => t ? orderTab = t : orderTab, closeDrawer, openDrawer, showPage, drawWindow, openCodex, drawCodex, codexView, renderLab, lab: () => lab };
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
// Every window, however it was left, opens again at its first tab. A key that names a tab still gets it.
for (const [win, { key, pages }] of Object.entries(g.WINDOWS)) {
  if (!pages) continue;
  const names = pages.map(p => p[0]);
  for (const page of names) {
    g.closeDrawer(); g.openDrawer(win, page); assert.equal(g.pageOf[win], page, win + ' goes where the key says');
    g.drawWindow(); assert.equal(g.pageOf[win], page, 'drawing again stays');
    g.closeDrawer(); get(key).onclick(); assert.equal(g.pageOf[win], names[0], win + ' opens at the first tab after ' + page);
  }
}
g.openDrawer('kitchen', 'market'); Object.assign(g.orderView, { on: true, cat: 'meat' }); g.closeDrawer(); get('btnKitchen').onclick();
assert.equal(g.orderView.on, false); assert.equal(g.orderView.cat, 'menu'); g.closeDrawer();
g.build('front'); g.setBuildMode(true); assert.equal(g.build(), 'table', 'decorating starts at the tables'); g.setBuildMode(false);
g.setMainMode('farm'); g.orders('swap'); get('farmOrders').onclick(); assert.equal(g.orders(), 'rest', 'the orders start at the diner');
g.openCodex('btnCodexWar', 'skill'); g.setMainMode('rest'); g.setMainMode('codex');
assert.equal(g.codexView.key + g.codexView.tab, 'btnCodexMatfood', 'the codex starts at its first page');
get('codexScroll').scrollTop = 300; get('btnCodexMat').onclick(); assert.equal(get('codexScroll').scrollTop, 0);
console.log('Scroll position per page passed');
