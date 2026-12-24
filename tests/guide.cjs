// Run from the game root: node tests/guide.cjs
// Main quest of a new player: a new game starts it, a running game never sees it, progress is kept, broken data is cleaned,
// and every key they point at still exists in the game.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, KEY = 'rift_bistro_v7', read = f => fs.readFileSync(f, 'utf8');
function boot(db = {}) {
  const els = {};
  const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'events', 'app']) vm.runInContext(read(f + '.js'), c, { filename: f + '.js' });
  return { s: c.window.__RIFT_TEST__.getState(), D: c.window.RIFT_DATA, G: c.window.RIFT_GAME };
}
const plain = x => JSON.parse(JSON.stringify(x)), save = s => JSON.stringify(s), load = s => plain(boot({ [KEY]: save(s) }).s.guide);
const { s, D } = boot(), fresh = plain(s);
assert.deepEqual(fresh.guide, { v: 2, at: 0, n: {} }, 'a new game starts at the first step');
assert(fresh.vault.deer_mushroom > 0 && fresh.vault.ash_salt > 0, 'the food of the first dish is there from the start');

for (let i = 0; i < 12; i++) assert(boot().s.daily.quests.some(q => q.type === 'serve_customer'), 'a daily task that fills by itself');

// A game from before the guide: done when it was played, from the start when nothing happened yet.
const old = plain(fresh); delete old.guide;
assert.deepEqual(load(old), { v: 2, at: 0, n: {} });
assert.equal(load({ ...old, floor: 1 }).done, true, 'a running game is left alone');
// Progress stays, and broken data does no harm.
assert.deepEqual(load({ ...fresh, guide: { v: 2, at: 13, n: { harvest: 2 }, bank: 5 }, floor: 1 }), { v: 2, at: 13, n: { harvest: 2 }, bank: 5 });
assert.equal(load({ ...fresh, guide: { at: 2, n: {}, off: true } }).off, true, 'switched off stays off');
for (const bad of [null, 5, 'x', [], { at: -4, n: 3 }, { at: 'x', n: { a: 'b', c: -1 } }]) { const g = load({ ...fresh, guide: bad }); assert(g.at >= 0 && g.n && !Object.values(g.n).some(v => !(v > 0)), JSON.stringify(bad)); }

// The 11 steps of v13.52 go on at the same place of the longer quest.
const STEPS = [...read('guide.js').matchAll(/\{ id: '([a-z]+)', ch: (\d)/g)].map(m => [m[1], Number(m[2])]);
assert.equal(STEPS.length, 17);
[['dish'], ['guest'], ['farm'], ['hire'], ['pot'], ['range'], ['soup'], ['home'], ['boss'], ['skill'], ['daily']].forEach(([id], at) => assert.equal(STEPS[load({ ...fresh, guide: { at, n: {}, seen: at } }).at][0], id, 'old step ' + at));
assert(STEPS.every(([, ch], i) => !i || ch - STEPS[i - 1][1] === 0 || ch - STEPS[i - 1][1] === 1), 'chapters in order');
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
// Rewards: real things only, one pack at the end of each chapter, and gold and energy within what a new player needs.
const src = read('guide.js'), sum = re => [...src.matchAll(re)].reduce((a, m) => a + Number(m[1]), 0);
for (const [, list] of src.matchAll(/items: \{([^}]*)\}/g)) for (const [, id] of list.matchAll(/(\w+):/g)) assert(D.ITEMS[id], 'no item ' + id);
for (const [, list] of src.matchAll(/gear: \[([^\]]*)\]/g)) for (const [, id] of list.matchAll(/'(\w+)'/g)) assert(D.EQUIP_ITEMS[id], 'no gear ' + id);
assert.equal((src.match(/pack: \{/g) || []).length, 4);
const gold = sum(/gold: (\d+)/g), energy = sum(/energy: (\d+)/g), floors = D.FLOORS.slice(1, 4).reduce((a, f) => a + f.cost, 0);
assert(gold >= 4000 && gold <= floors * 1.15, 'gold ' + gold); assert(energy <= 2 * D.ENERGY.add * 1.2, 'about a day of energy: ' + energy);
// Energy never goes above the store. The rest waits, survives a save, and comes in once some was spent.
{ const db = {}, b = boot(db), st = b.s, most = D.ENERGY.most; st.energy = most - 2; b.G.giveEnergy(6); assert.deepEqual([st.energy, st.guide.bank], [most, 4]);
  st.energy = most - 3; b.G.giveEnergy(0); assert.deepEqual([st.energy, st.guide.bank], [most, 1]); st.energy = 0; b.G.giveEnergy(0); assert.deepEqual([st.energy, st.guide.bank], [1, undefined]); }
// Loaded after the game and the tutorial, and cached.
assert(html.indexOf('./guide.js?v=') > html.indexOf('./help.js?v=') && /'\.\/guide\.js\?v=[\d.]+'/.test(read('sw.js')));
for (const id of ['guideBar', 'guideModal', 'guideRing', 'guideGo', 'guideSkip']) assert(html.includes(`id="${id}"`), id);
console.log(`Guide passed: new and old saves, ${ids.size} keys, counts reported`);
