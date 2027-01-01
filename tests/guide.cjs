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
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) vm.runInContext(read(f + '.js'), c, { filename: f + '.js' });
  return { s: c.window.__RIFT_TEST__.getState(), D: c.window.RIFT_DATA, G: c.window.RIFT_GAME };
}
const plain = x => JSON.parse(JSON.stringify(x)), save = s => JSON.stringify(s), load = s => plain(boot({ [KEY]: save(s) }).s.guide);
const FIRST = { v: 9, at: [0, 0, 0, 0], seen: [], n: {} };
const { s, D } = boot(), fresh = plain(s);
assert.deepEqual(fresh.guide, FIRST, 'a new game starts with the opening');
assert(fresh.vault.ash_salt > 0, 'the salt of the first dish is there from the start');

for (let i = 0; i < 12; i++) assert(boot().s.daily.quests.some(q => q.type === 'serve_customer'), 'a daily task that fills by itself');

// A game from before the guide: done when it was played, from the start when nothing happened yet.
const old = plain(fresh); delete old.guide;
assert.deepEqual(load(old), FIRST);
assert.equal(load({ ...old, floor: 1 }).done, true, 'a running game is left alone');
// Progress stays, and broken data does no harm.
assert.deepEqual(load({ ...fresh, guide: { v: 9, at: [5, 0, 4, 9], seen: [3, 2], n: { harvest: 2 } }, floor: 2 }), { v: 9, at: [5, 0, 4, 9], seen: [3, 2], n: { harvest: 2 } });
assert.deepEqual([0, 3, 9, 'x'].map(ease => load({ ...fresh, guide: { ...FIRST, ease } }).ease), [0, 3, 5, undefined], 'help against bosses is kept');
assert.equal(load({ ...fresh, guide: { at: 2, n: {}, off: true } }).off, true, 'switched off stays off');
for (const bad of [null, 5, 'x', [], { at: -4, n: 3 }, { at: 'x', n: { a: 'b', c: -1 } }, { v: 3, at: 7, seen: 2 }, { v: 3, at: [-1, 'x'], seen: ['a'] }]) { const g = load({ ...fresh, guide: bad }); assert(g.at.length === 4 && g.at.every(x => x >= 0) && g.n && !Object.values(g.n).some(v => !(v > 0)), JSON.stringify(bad)); }

// Four sets: a short opening at level 1, then one each for staff (level 4), expedition (level 3) and factory (level 2).
const app = read('app.js');
const STEPS = [...read('guide.js').matchAll(/\{ id: '([a-z0-9]+)', ch: (\d)/g)].map(m => [m[1], Number(m[2])]), SETS = [0, 1, 2, 3].map(ch => STEPS.filter(x => x[1] === ch).map(x => x[0]));
assert.equal(new Set(STEPS.map(x => x[0])).size, STEPS.length);
assert(STEPS.every(([, ch], i) => !i || ch - STEPS[i - 1][1] === 0 || ch - STEPS[i - 1][1] === 1), 'sets in order');
assert(SETS[0].length <= 5, 'the opening stays short'); assert(SETS.slice(1).every(x => x.length >= 5), 'each feature has a set of its own');
assert.deepEqual(SETS.map(x => x.join(' ')), eval(app.match(/const GUIDE_SETS = (\[.*?\])\.map/)[1]), 'app.js moves old saves by the same list');
// Older guides (v3 to 6) had other sets. What was done stays done, the first step not done yet comes next, and a finished set stays finished.
const step = (ch, guide) => SETS[ch][load({ ...fresh, guide }).at[ch]] || 'over';
assert.deepEqual([0, 1, 2, 3].map(ch => step(ch, { v: 6, at: [0, 0, 0, 0], n: {} })), ['guest', 'hire', 'catch', 'first']);
assert.deepEqual([0, 1, 2, 3].map(ch => step(ch, { v: 6, at: [5, 2, 7, 1], n: {} })), ['over', 'crew', 'over', 'range'], 'the opening over, hired and a pot made, every step outside done, one field sown');
assert.deepEqual([0, 1, 2, 3].map(ch => step(ch, { v: 6, at: [5, 10, 7, 7], n: {} })), ['over', 'over', 'over', 'over'], 'nobody starts again');
// v14.32 had no goals between the staff and level 5. A diner that waits there gets them, also when everything else was over; one that is past it, or from before the levels, does not.
{ const at = (guide, more = {}) => load({ ...fresh, floor: 3, guide: { n: {}, seen: [5, 4, 2, 1], v: 7, ...guide }, ...more });
  const a = at({ at: [5, 5, 4, 9] }); assert.deepEqual(a.at, [5, 6, 4, 9]); assert.deepEqual([SETS[1][a.at[1]], a.seen[0], a.seen[2]], ['star', 5, 2]);
  const b = at({ at: [5, 5, 11, 13], done: true }); assert(!b.done && SETS[1][b.at[1]] === 'star');
  assert.equal(SETS[1][at({ at: [5, 1, 4, 9] }).at[1]], 'dish'); assert.equal(SETS[1][at({ at: [5, 3, 4, 9] }).at[1]], 'season', 'the own dish done, the pot not yet');
  for (const more of [{ floor: 5 }, { paced: 0 }]) { const c = at({ at: [5, 5, 11, 13], done: true }, more); assert(c.done && c.at[1] === SETS[1].length, JSON.stringify(c)); } }
{ const { s } = boot({ [KEY]: read('tests/saves/v14.32.json') }); assert(!s.guide.done && SETS[1][s.guide.at[1]] === 'star' && s.guide.n.earn_gold === 7200, 'a real save of v14.32'); }
// v8 had no step for seasoning: a diner that has built the pot goes on where it was, one that has not learns it first.
{ const at8 = n => SETS[1][load({ ...fresh, guide: { v: 8, at: [5, n, 0, 0], seen: [], n: {} } }).at[1]] || 'over';
  assert.deepEqual([1, 2, 3, 4, 5, 9].map(at8), ['dish', 'season', 'season', 'soup', 'star', 'over']); }
// A newcomer of v14.31 in the middle of everything keeps what was open and goes on where they were.
{ const { s, G } = boot({ [KEY]: read('tests/saves/v14.31.json') }); assert(['farm', 'kitchen', 'trip', 'staff', 'lab'].every(G.featureOpen) && !s.paced, 'nothing closes again'); assert.deepEqual(plain(s.guide.at).map((i, ch) => SETS[ch][i] || 'over'), ['over', 'crew', 'daily', 'sell']); }
// Whatever is counted is really reported by the game.
const guide = read('guide.js'), html = read('index.html'), all = app + html + read('adventure.js') + read('events.js') + read('iso-scene.js');
for (const [, type] of guide.matchAll(/\bn\('([a-z_]+)'\)/g)) assert(new RegExp(`(noteGuide|advanceDailyQuest|note\\?\\.)\\([^)]*'${type}'`).test(app + read('adventure.js')), 'nothing reports ' + type);
// The cooking can only begin once a dish is on sale (v14.02: the quest went on without one, and no guest came).
const onSale = (dishes, menu) => vm.runInNewContext('(' + guide.match(/const onSale = (.*?), hired =/)[1] + ')()', { S: () => ({ dishes, menu }) });
assert.deepEqual([onSale([], {}), onSale([{ id: 'u' }], { u: { active: false } }), onSale([{ id: 'u' }], { u: { active: true } })], [false, false, true]);
// Whatever is pointed at exists.
const steps = guide.slice(guide.indexOf('function toPage'), guide.indexOf('// ---- The steps'));
const ids = new Set([...steps.matchAll(/'[^'\n]*?#([A-Za-z][\w-]*)/g)].map(m => m[1]));
for (const [, id] of steps.matchAll(/'(btn[A-Za-z]+)'/g)) ids.add(id);
ids.delete('none');
assert(ids.size > 12, 'keys found in guide.js: ' + ids.size);
for (const id of ids) assert(all.includes(`id="${id}`) || app.includes(`goKey('${id}'`) || /^(farmTab|orderTab)-/.test(id) && app.includes(`'${id.split('-')[0]}-'`), 'no key #' + id);
for (const [, win, page] of steps.matchAll(/toPage\('\w+', '\w+', '(\w+)', '(\w+)'/g)) assert(new RegExp(`${win}: \\{ key[^\\n]*\\['${page}'`).test(app), `no page ${win}:${page}`);
for (const id of ['boil_pot']) assert(D.UTENSILS.some(u => u.id === id));
assert(D.ITEMS.deer_mushroom && D.ITEMS.ash_salt && D.ITEMS.pot_bottom && D.ITEMS.rust_plate);
// Every step and chapter has a picture, made of files and things the game has.
const art = read('guide.js'), scenes = art.slice(art.indexOf('const SCENES = {'), art.indexOf('const cell ='));
for (const id of [...STEPS.map(x => x[0]), 'done0', 'done1', 'done2', 'done3', 'last']) assert(new RegExp(`\\n    ${id}: \\['`).test(scenes), 'no picture for ' + id);
for (const [, id] of scenes.matchAll(/\['item', '(\w+)'/g)) assert(D.ITEMS[id], 'picture: no item ' + id);
for (const [, id] of scenes.matchAll(/\['kit', '(\w+)'/g)) assert(D.KIT.includes(id), 'picture: no kit ' + id);
for (const [, file] of art.matchAll(/\['([a-z]+\.(?:png|webp))', \d/g)) assert(read('sw.js').includes(`'./art/${file}'`), file + ' is cached offline');
// Rewards: real things only, one pack at the end of each set, and gold and energy within what a new player needs.
const src = art.slice(art.indexOf('const STEPS = ['), art.indexOf('const LAST = [')), sum = re => [...src.matchAll(re)].reduce((a, m) => a + Number(m[1]), 0);
for (const [, list] of src.matchAll(/items: \{([^}]*)\}/g)) for (const [, id] of list.matchAll(/(\w+):/g)) assert(D.ITEMS[id], 'no item ' + id);
for (const [, list] of src.matchAll(/gear: \[('[^\]]*)\](?=,| \})/g)) for (const [, id] of list.matchAll(/'(\w+)'/g)) assert(D.EQUIP_ITEMS[id], 'no gear ' + id);
assert.equal((src.match(/pack: \{/g) || []).length, 4);
// The goals on the way to level 5 stand apart: they come after the first three floors, and pay a small part of the 45,000.
const late = src.slice(src.indexOf("{ id: 'star'"), src.indexOf("{ id: 'catch'")), extra = [...late.matchAll(/gold: (\d+)/g)].reduce((a, m) => a + Number(m[1]), 0); assert(extra > 0 && extra <= D.FLOORS[4].cost * .05, 'goals ' + extra);
const gold = sum(/gold: (\d+)/g) - extra, energy = sum(/energy: (\d+)/g), floors = D.FLOORS.slice(1, 4).reduce((a, f) => a + f.cost, 0);
assert(gold >= 4000 && gold - D.FARM.helper.hire[0].gold <= floors * 1.25, 'gold ' + gold); assert(energy <= 4 * D.ENERGY.add, 'about a day of energy: ' + energy);
// Energy won as a reward goes above the store, survives a save, and what an older save kept waiting is added once.
{ const b = boot({}), st = b.s, most = D.ENERGY.most; st.energy = most - 2; b.G.giveEnergy(6); assert.equal(st.energy, most + 4); }
// The talks beside the light: each heard once and kept in the save, short lines, and only things that exist.
{ const list = [...guide.slice(guide.indexOf('const TALKS = ['), guide.indexOf('// ---- Pictures')).matchAll(/\{ id: '(\w+)', aim: '([^\n]*?)', (?:in: \[([^\]]*)\], )?(?:when: [^\n]*?, )?pages: \[([\s\S]*?)\]\] \}/g)], names = new Set(STEPS.map(x => x[0]));
  assert(list.length > 30 && list.length === (guide.match(/\{ id: '\w+', aim: /g) || []).length, 'talks: ' + list.length); assert.equal(new Set(list.map(x => x[1])).size, list.length, 'one name each');
  for (const [, id, aim, only, pages] of list) {
    for (const [, step] of (only || '').matchAll(/'(\w+)'/g)) assert(names.has(step), id + ': no step ' + step);
    const texts = [...pages.matchAll(/_t(?:\('([^']+)'\)|`([^`]+)`)/g)].map(x => x[1] || x[2]); assert(texts.length && texts.length <= 5, id + ': at most five lines'); for (const x of texts) assert(x.replace(/\$\{[^}]*\}/g, '9').length <= 30, id + ': too long: ' + x);
    for (const [, key] of (aim + ' ' + pages).matchAll(/#([A-Za-z]+)(?=[' \]:]|$)/g)) assert(all.includes(`id="${key}`) || app.includes(`goKey('${key}'`), id + ': no key #' + key);
    for (const [, box] of pages.matchAll(/'@?\.([\w-]+)'/g)) assert(all.includes(box), id + ': nothing is called .' + box); }
  assert.deepEqual(load({ ...fresh, guide: { ...FIRST, talk: ['cruise', 'cruise', 5, 'x'.repeat(50)] } }).talk, ['cruise'], 'heard once, and broken entries go'); }
// Loaded after the game and the tutorial, and cached.
assert(html.indexOf('./guide.js?v=') > html.indexOf('./help.js?v=') && /'\.\/guide\.js\?v=[\d.]+'/.test(read('sw.js')));
for (const id of ['guideBar', 'guideModal', 'guideRing', 'guideVeil', 'guideCatch', 'guideTalk', 'guideGo', 'guideSkip']) assert(html.includes(`id="${id}"`), id);
console.log(`Guide passed: new and old saves, ${ids.size} keys, counts reported`);
