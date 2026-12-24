// Run from the game root: node tests/guide.cjs
// First steps of a new player: a new game starts them, a running game never sees them, progress is kept, broken data is cleaned,
// and every key they point at still exists in the game.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, KEY = 'rift_bistro_v7', read = f => fs.readFileSync(f, 'utf8');
function boot(db = {}) {
  const els = {};
  const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'events', 'app']) vm.runInContext(read(f + '.js'), c, { filename: f + '.js' });
  return { s: c.window.__RIFT_TEST__.getState(), D: c.window.RIFT_DATA };
}
const plain = x => JSON.parse(JSON.stringify(x)), save = s => JSON.stringify(s), load = s => plain(boot({ [KEY]: save(s) }).s.guide);
const { s, D } = boot(), fresh = plain(s);
assert.deepEqual(fresh.guide, { at: 0, n: {} }, 'a new game starts at the first step');
assert(fresh.vault.deer_mushroom > 0 && fresh.vault.ash_salt > 0, 'the food of the first dish is there from the start');

// A game from before the guide: done when it was played, from the start when nothing happened yet.
const old = plain(fresh); delete old.guide;
assert.deepEqual(load(old), { at: 0, n: {} });
assert.equal(load({ ...old, floor: 1 }).done, true, 'a running game is left alone');
// Progress stays, and broken data does no harm.
assert.deepEqual(load({ ...fresh, guide: { at: 3, n: { harvest: 2 } }, floor: 1 }), { at: 3, n: { harvest: 2 } });
assert.equal(load({ ...fresh, guide: { at: 2, n: {}, off: true } }).off, true, 'switched off stays off');
for (const bad of [null, 5, 'x', [], { at: -4, n: 3 }, { at: 'x', n: { a: 'b', c: -1 } }]) { const g = load({ ...fresh, guide: bad }); assert(g.at >= 0 && g.n && !Object.values(g.n).some(v => !(v > 0)), JSON.stringify(bad)); }

// Whatever is counted is really reported by the game.
const guide = read('guide.js'), app = read('app.js'), html = read('index.html'), all = app + html + read('adventure.js') + read('events.js') + read('iso-scene.js');
for (const [, type] of guide.matchAll(/\bn\('([a-z_]+)'\)/g)) assert(new RegExp(`(noteGuide|advanceDailyQuest)\\('${type}'`).test(app), 'nothing reports ' + type);
// Whatever is pointed at exists.
const steps = guide.slice(guide.indexOf('function toPage'), guide.indexOf('// ---- The steps'));
const ids = new Set([...steps.matchAll(/'[^'\n]*?#([A-Za-z][\w-]*)/g)].map(m => m[1]));
for (const [, id] of steps.matchAll(/'(btn[A-Za-z]+)'/g)) ids.add(id);
assert(ids.size > 12, 'keys found in guide.js: ' + ids.size);
for (const id of ids) assert(all.includes(`id="${id}`) || app.includes(`goKey('${id}'`), 'no key #' + id);
for (const [, win, page] of steps.matchAll(/toPage\('\w+', '\w+', '(\w+)', '(\w+)'/g)) assert(new RegExp(`${win}: \\{ key[^\\n]*\\['${page}'`).test(app), `no page ${win}:${page}`);
for (const id of ['boil_pot']) assert(D.UTENSILS.some(u => u.id === id));
assert(D.ITEMS.deer_mushroom && D.ITEMS.ash_salt && D.ITEMS.pot_bottom && D.ITEMS.rust_plate);
// Loaded after the game and the tutorial, and cached.
assert(html.indexOf('./guide.js?v=') > html.indexOf('./help.js?v=') && /'\.\/guide\.js\?v=[\d.]+'/.test(read('sw.js')));
for (const id of ['guideBar', 'guideModal', 'guideRing', 'guideGo', 'guideSkip']) assert(html.includes(`id="${id}"`), id);
console.log(`Guide passed: new and old saves, ${ids.size} keys, counts reported`);
