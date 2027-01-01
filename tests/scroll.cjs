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
for (const file of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    globalThis.game = { state, D, get pageOf() { return pageOf; }, WINDOWS, CODEX, setMainMode, setBuildMode, orderView, build: t => t ? buildTab = t : buildTab, orders: t => t ? orderTab = t : orderTab, closeDrawer, openDrawer, showPage, drawWindow, openCodex, drawCodex, codexView, renderLab, lab: () => lab, labFilter, ask: v => v === undefined ? dropAsk : dropAsk = v, get state() { return state; } };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const g = c.game;
require('./saves/older.cjs')(g.state, g.D);
const after = (id, act) => { get(id).scrollTop = 300; act(); return get(id).scrollTop; };
g.openDrawer('rest');
assert.equal(after('tabRest', g.drawWindow), 300, 'the same tab stays');
assert.equal(after('tabRest', () => g.showPage('rest', 'hire')), 0, 'another tab starts at the top');
assert.equal(after('tabRest', g.drawWindow), 300, 'hiring stays');
assert.equal(after('tabRest', () => g.openDrawer('rest')), 0, 'a window opened again starts at the top');
assert.equal(after('tabRest', g.drawWindow), 300);
g.openCodex('btnCodexMat');
// Putting the cards in pulls a short page to the top, as the browser does with a search, and a card below the open one
// moves up by the height of the detail card that is gone. Neither may move what the player looks at.
let cards = '', cardAt = 700;
const list = get('codexScroll'), body = get('codexBody');
list.getBoundingClientRect = () => ({ top: 0, bottom: 800 });
body.querySelector = () => ({ getBoundingClientRect: () => ({ top: cardAt - list.scrollTop, bottom: cardAt - list.scrollTop + 100 }) });
Object.defineProperty(body, 'innerHTML', { configurable: true, get: () => cards, set(v) { cards = v; list.scrollTop = 0; } });
assert.equal(after('codexScroll', () => g.drawCodex('glow_spore_cap')), 300, 'a press keeps the place');
assert.equal(after('codexScroll', () => { Object.defineProperty(body, 'innerHTML', { configurable: true, set(v) { list.scrollTop = 0; cardAt = 450; } }); g.drawCodex('glow_spore_cap'); }), 50, 'the pressed card stays put when the card above goes');
assert.equal(after('codexScroll', g.drawCodex), 300, 'a kitchen tick leaves the codex alone');
assert.equal(after('codexScroll', () => { g.codexView.tier = 2; g.drawCodex(); }), 0, 'another filter starts at the top');
assert.equal(after('codexScroll', () => g.openCodex('btnCodexTool', 'furn')), 0, 'another tab starts at the top');
// The stock page: pressing a line under an open one must not push the pressed line up.
let looks = 0;   // where the line stands before the list is drawn again, and after
const shelf = get('tabKitchen'), pane = get('restStockPane');
g.openDrawer('kitchen', 'stock');
const line = { dataset: { stock: 'glow_spore_cap' }, parentElement: {}, getBoundingClientRect: () => ({ top: (looks++ ? 380 : 500) - shelf.scrollTop }) };
pane.querySelector = () => ({ innerHTML: '', querySelector: () => null, insertAdjacentHTML: () => {} });
assert.equal(after('tabKitchen', () => pane.onclick({ target: { closest: sel => sel === '[data-stock]' ? line : null } })), 180, 'the pressed line stays put');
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
// The dish lab opens at its first step however it was left, by its tab or by a key that names it. The dish in the making stays.
const draft = g.state.labDraft = { steps: ['boil'], pot: [{ ...c.window.RIFT_DATA.labItem('rust_potato'), n: 2 }], name: 'half done' }, kept = JSON.stringify(draft);
for (const go of [() => g.showPage('menu', 'lab'), () => { g.showPage('menu', 'price'); g.showPage('menu', 'lab'); }, () => { g.closeDrawer(); g.openDrawer('menu', 'lab'); }])
  for (const view of ['pick', 'method', 'serve', 'result']) {
    g.openDrawer('menu', 'lab'); Object.assign(g.lab(), { view, last: view === 'result' ? { dish: {} } : null, method: 'boil' }); g.labFilter.trait = 'bad'; g.labFilter.tier = 2;
    go();
    assert.equal(g.lab().view, 'pot', 'the lab starts at the pot after ' + view); assert.equal(g.lab().last, null); assert.equal(g.lab().look, null);
    assert(Object.values(g.labFilter).every(v => v === ''), 'no filter is left'); assert.equal(JSON.stringify(g.state.labDraft), kept, 'the dish in the making stays');
  }
g.lab().view = 'method'; g.drawWindow(); assert.equal(g.lab().view, 'method', 'drawing the lab again keeps its step');
g.ask('7'); g.closeDrawer(); get('btnMenu').onclick(); assert.equal(g.ask(), '', 'no question about a dish is left open'); g.closeDrawer();
g.build('front'); g.setBuildMode(true); assert.equal(g.build(), 'table', 'decorating starts at the tables'); g.setBuildMode(false);
g.setMainMode('farm'); g.orders('swap'); get('farmOrders').onclick(); assert.equal(g.orders(), 'rest', 'the orders start at the diner');
g.openCodex('btnCodexWar', 'skill'); g.setMainMode('rest'); g.setMainMode('codex');
assert.equal(g.codexView.key + g.codexView.tab, 'btnCodexMatfood', 'the codex starts at its first page');
get('codexScroll').scrollTop = 300; get('btnCodexMat').onclick(); assert.equal(get('codexScroll').scrollTop, 0);
console.log('Scroll position per page passed');
