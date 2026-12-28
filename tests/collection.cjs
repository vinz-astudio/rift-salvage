// Run from the game root: node tests/collection.cjs
// The collection of recipes: 108 of them, five ultra-rare ones with a sixth star, two retired; a note of the nameless adventurer on every dish
// that is drawn and a scene of the story for the five; old saves that know ur_03 and ur_22. Values of the game come from another vm: JSON text.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, KEY = 'rift_bistro_v7', read = f => fs.readFileSync(f, 'utf8'), json = x => JSON.stringify(x), plain = x => JSON.parse(JSON.stringify(x));
const FIVE = ['ur_03', 'ur_04', 'ur_30', 'ur_cake', 'ur_rice'];
function boot(db = {}) {
  const els = {}, list = () => [];
  const make = () => ({ hidden: false, innerHTML: '', textContent: '', scrollTop: 0, classList: { contains: () => true, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: list, setAttribute: noop, addEventListener: noop, appendChild: noop, append: noop, insertAdjacentHTML: noop, getContext: () => null, remove: noop, focus: noop, click: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
  const get = id => els[id] ??= make();
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, Image: function () {}, document: { getElementById: get, createElement: make, querySelector: () => null, querySelectorAll: list, addEventListener: noop, activeElement: null, body: make(), documentElement: make() },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
  for (const f of ['data', 'items-extra', 'recipes-ur', 'dish-notes', 'feedback', 'adventure', 'honors', 'boards', 'events', 'duel', 'app', 'guide', 'story']) {
    let src = read(f + '.js');
    if (f === 'app') src = src.replace(/\}\)\(\);\s*$/, 'globalThis.game = { state, D, codexView, codexList, dishPage, inBook, collected, collectedCount, starCorner, lineStars, dishWord, codexBook };\n})();');
    vm.runInContext(src, c, { filename: f + '.js' });
  }
  for (const id of ['awayCard', 'advCard', 'farmSheet', 'duelStage', 'traderCall', 'guideTalk']) get(id).hidden = true;
  return { s: c.window.__RIFT_TEST__.getState(), D: c.window.RIFT_DATA, G: c.window.RIFT_GAME, T: c.window.RIFT_STORY, g: c.game, db };
}
const near = (a, b, what = '') => assert(Math.abs(a - b) < 1e-9, `${what} ${a} is not ${b}`);
const b = boot(), { D, g, T } = b, ALL = plain(D.UR_RECIPES.map(r => r.id));

// ---- 108 recipes: the five ultra-rare ones, two retired.
assert.equal(D.UR_RECIPES.length, 110); assert.equal(D.COLLECTION.length, 108);
assert.equal(json([0, 1, 2, 3, 4, 5].map(t => D.COLLECTION.filter(r => r.tier === t).length)), '[6,10,14,20,26,32]');
assert.equal(json(D.UR_RECIPES.filter(r => r.retired).map(r => r.id)), '["ur_22","ur_25"]');
assert(D.COLLECTION.every(r => !r.retired) && D.COLLECTION.length === D.UR_RECIPES.filter(r => !r.retired).length);
assert.equal(D.UR_RECIPES.findIndex(r => r.id === 'ur_22'), 21, 'the retired keep their place: dishes.webp goes by the order');
assert.equal(D.UR_RECIPES.findIndex(r => r.id === 'ur_25'), 24); assert.equal(D.UR_RECIPES.findIndex(r => r.id === 'ur_30'), 29);
// Six stars: these five, and no poison. The lab stays at five.
assert.equal(json(D.UR_RECIPES.filter(r => r.edibleStars === 6).map(r => r.id).sort()), json(FIVE));
assert(D.UR_RECIPES.filter(r => r.edibleStars === 6).every(r => r.darkStars === 0 && r.rare && !r.retired && D.COLLECTION.includes(r)));
assert(D.UR_RECIPES.every(r => r.edibleStars >= 0 && r.edibleStars <= 6 && r.darkStars >= 0 && r.darkStars <= 5));
assert.equal(json(D.RARES.filter(r => r.tab === 'recipe').map(r => r.id).sort()), json(FIVE));
assert(read('data.js').includes('const stars = v => Math.max(0, Math.min(5, Math.round(v)));'), 'the dish lab gives 5 stars at most');
// Mom's egg fried rice (owner, 2026-12-28): plain food, quick and easy to cook, cheap to eat, and still six stars. Its price follows the rule of all dishes.
{ const rice = D.UR_RECIPES.find(r => r.id === 'ur_rice'), of = Object.keys(rice.materials).map(id => D.ITEMS[id]);
  assert(of.every(x => x.tier <= 2), 'food that is easy to find'); assert(rice.steps <= 2 && rice.reqLevel === 1, 'easy to cook');
  assert(D.UR_RECIPES.every(r => r.steps >= rice.steps), 'no recipe is quicker'); assert.equal(D.getDishMaxPrice({ ...rice, isUR: true }), Math.round(D.dishWorth(rice.materials) * 1.35)); assert.equal(D.getDishMaxPrice({ ...rice, isUR: true }), 211); }
// Never drawn, whatever is known; the 103 others come out one by one.
{ let seed = 11; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, seen = new Set();
  for (let i = 0; i < 40000; i++) { const r = D.drawRecipe([], 1, rnd); assert(r && !r.rare && !r.retired, 'drawn ' + r?.id); seen.add(r.id); }
  assert.equal(seen.size, 103);
  const known = []; for (let i = 0; i < 200; i++) { const r = D.drawRecipe(known, 1, rnd); if (!r) break; known.push(r.id); }
  assert.equal(known.length, 103); assert(!known.some(id => FIVE.includes(id) || id === 'ur_22' || id === 'ur_25')); }
// The price rule goes on: 105% and 5% a star, so 135% with six. Nothing changes for 0 to 5.
{ const cake = D.UR_RECIPES.find(r => r.id === 'ur_cake'), mats = cake.materials;
  near(D.dishRate(6, mats), 1.35, 'six'); near(D.dishRate(5, mats), 1.3, 'five'); near(D.dishRate(7, mats), 1.35, 'no seventh');
  for (const s of [4, 5, 6]) near(D.dishRate(s, mats) - D.dishRate(s - 1, mats), .05, 'step to ' + s);
  assert.equal(D.getDishMaxPrice({ ...cake, isUR: true }), Math.round(D.dishWorth(mats) * D.dishRate(6, mats)));
  assert(Number.isFinite(D.oldSuggestedPrice({ ...cake, isUR: true })) && D.oldSuggestedPrice({ ...cake, isUR: true }) === D.oldSuggestedPrice({ ...cake, edibleStars: 5, isUR: true }), 'the old rule has no sixth star');
  for (const n of [0, 1, 2, 3, 4, 5, 6]) assert(Number.isFinite(D.FAME.newDish[n]) && D.FAME.newDish[n] >= 0, 'fame for ' + n + ' stars'); }

// ---- A note for every dish that is drawn, a scene for the five; nothing for the retired.
const notes = D.DISH_NOTES, EN = (() => { const box = { window: {} }; vm.runInNewContext(read('lang-en.js'), box); return box.window.RIFT_EN; })();
assert.equal(json(Object.keys(notes).sort()), json(D.COLLECTION.filter(r => !r.rare).map(r => r.id).sort()), 'a note for each of the 103, none for the ultra-rare or the retired');
for (const [id, text] of Object.entries(notes)) {
  // The owner sent back stories that were cut too short.
  const n = [...text].length, en = EN[text]; assert(n >= 70 && n <= 135, `${id}: ${n} characters`);
  assert(typeof en === 'string' && !/[\u3400-\u9fff]/.test(en), id + ': no English');
  const words = en.split(/\s+/).length; assert(words >= 45 && words <= 110, `${id}: ${words} words in English`);
}
assert.equal(new Set(Object.values(notes)).size, 103, 'no two notes alike');
for (const r of D.COLLECTION) assert(notes[r.id] || T.sceneOf(r.id), r.id + ' has neither a note nor a scene');
for (const id of FIVE) { assert(!notes[id], id + ': a scene, no note'); assert(T._test.SCENES.some(x => x.id === T.sceneOf(id)), id); }
assert.equal(T.sceneOf('ur_01'), null); assert.equal(T.sceneOf('ur_22'), null);
assert.equal(json(['ur_rice', 'ur_04', 'ur_03', 'ur_30', 'ur_cake'].map(T.sceneOf)), '["r_rice","r_lobster","r_soup","r_cure","r_cake"]');
b.s.story.seen.push('f26'); assert.equal(T.sceneOf('ur_rice'), 'f26', 'the rice, after the scene of floor 26 was read, opens that one');
for (const k of ['无名冒险者的笔记', '看故事', '可食星级 {0}/6，暗黑星级 {1}/5']) assert.equal(typeof EN[k], 'string', k);
// The scene of the story counts the collection, not the retired.
{ const all = T._test.SCENES.find(x => x.id === 'all'); assert(all.when.includes('108') && !all.when.includes('110'));
  b.s.urUnlocked = ALL.filter(id => id !== 'ur_22' && id !== 'ur_25'); assert(all.reach(), 'the two retired ones are not asked for');
  b.s.urUnlocked = ALL.filter(id => id !== 'ur_01'); assert(!all.reach()); }

// ---- The codex: 108 entries, a page of the notebook once learned.
Object.assign(g.codexView, { key: 'btnCodexTool', tab: 'recipe' });
b.s.urUnlocked = []; b.s.rares = []; b.s.dishes = [];
{ const rows = g.codexList(); assert.equal(rows.length, 108); assert(!rows.some(e => e.id === 'ur_22' || e.id === 'ur_25'));
  assert.equal(rows.filter(e => FIVE.includes(e.id)).length, 5); assert(rows.every(e => g.inBook('recipe', e))); }
b.s.urUnlocked = [...ALL]; b.s.rares = plain(D.RARES.map(r => r.id));
{ const full = g.codexList().filter(e => g.inBook('recipe', e)); assert.equal(full.length, 108); assert(full.every(e => g.collected('recipe', e)), 'all found: 108 of 108, no more');
  assert.equal(g.collectedCount(), 108, 'the retired are learned too, and not counted'); }
b.s.urUnlocked = ['ur_01']; b.s.rares = []; { const one = g.codexBook(true).got; b.s.urUnlocked.push('ur_22', 'ur_25'); assert.equal(g.codexBook(true).got, one, 'a retired recipe adds nothing to the book'); assert.equal(g.collectedCount(), 1); }
{ const row = id => g.codexList().find(e => e.id === id);
  const page = g.dishPage(row('ur_01')); assert(page.includes('class="dish-note"') && page.includes('无名冒险者的笔记') && page.includes(notes.ur_01), 'learned: the note');
  assert.equal(g.dishPage(row('ur_02')), '', 'not learned: nothing, no hint'); assert.equal(g.dishPage(row('ur_03')), ''); assert.equal(g.dishPage({ id: 'ur_22', known: true }), '', 'retired: no page');
  b.s.urUnlocked.push('ur_04', 'ur_rice'); b.s.rares.push('ur_04', 'ur_rice');
  const tale = g.dishPage(row('ur_04')); assert(tale.includes('data-tale="ur_04"') && tale.includes('看故事') && !tale.includes('dish-note'), 'an ultra-rare one: the key, no note');
  assert.equal(g.dishPage(row('ur_30')), '', 'the ultra-rare one that is not found shows nothing');
  let back = 0; assert(T.tell('ur_04', () => back++)); assert.equal(T._test.cur.s.id, 'r_lobster'); assert(!T.tell('ur_rice'), 'one scene on the card at a time'); T._test.close(); assert.equal(back, 1, 'the codex is called back');
  assert(T.tell('ur_rice')); assert.equal(T._test.cur.s.id, 'f26'); T._test.close(); assert(!T.tell('ur_01'), 'a note is no scene'); }

// ---- Six oranges in a row; nothing undefined.
{ const n = (html, re) => (html.match(re) || []).length, six = g.starCorner({ edibleStars: 6, darkStars: 0 }), five = g.starCorner({ edibleStars: 5, darkStars: 3 });
  assert.equal(n(six, /🍊/g), 6); assert.equal(n(five, /🍊/g), 5); assert(six.includes('6/6') && five.includes('5/5')); assert.equal(n(six, /class="off"/g), 5); assert.equal(n(five, /class="off"/g), 2);
  const line = g.lineStars({ edibleStars: 6, darkStars: 0 }); assert(line.html.includes('×6') && line.words.includes('6/6')); assert(g.lineStars({ edibleStars: 5, darkStars: 0 }).words.includes('5/5'));
  for (const s of [0, 1, 2, 3, 4, 5, 6]) assert(!g.dishWord({ edibleStars: s, darkStars: 0 }).includes('undefined'), 'words for ' + s); }

// ---- An old save that knows ur_03 and ur_22 (tests/saves/v14.06.json, written by the version before).
const save = JSON.parse(read('tests/saves/v14.06.json'));
{ const o = boot({ [KEY]: JSON.stringify(save) }), s = o.s, dish = id => s.dishes.find(d => d.id === id);
  assert.equal(dish('ur_03').edibleStars, 6, 'the dish of the save gets the sixth star'); assert.equal(dish('ur_03').darkStars, 0);
  assert(s.rares.includes('ur_03') && !s.rares.includes('ur_22'), 'ur_03 counts as found'); assert.equal(s.rares.filter(id => id === 'ur_03').length, 1);
  assert(!(s.events || []).some(e => /奇珍|✨/.test(e)), 'and no notice of it');
  assert(dish('ur_22') && s.urUnlocked.includes('ur_22') && dish('ur_22').edibleStars === 1, 'a retired dish stays');
  assert.equal(s.menu.ur_22.active, true); assert(o.G.activeDishes().some(d => d.id === 'ur_22'), 'and may be sold');
  assert.equal(s.menu.ur_22.price, o.D.getDishMaxPrice(dish('ur_22')), 'a price above the cap is cut'); assert.equal(s.menu.ur_03.price, 100, 'a price the player set stays');
  assert(o.D.getMenuPrice(dish('ur_22'), s.menu.ur_22, s.rep) > 0);
  Object.assign(o.g.codexView, { key: 'btnCodexTool', tab: 'recipe' }); const rows = o.g.codexList();
  assert(rows.find(e => e.id === 'ur_03').known && !rows.some(e => e.id === 'ur_22')); assert.equal(o.g.collectedCount(), 1, 'only ur_03 is in the count');
  assert(o.g.dishPage(rows.find(e => e.id === 'ur_03')).includes('data-tale="ur_03"'));
  const again = boot({ [KEY]: JSON.stringify(s) }); assert.equal(again.s.rares.filter(id => id === 'ur_03').length, 1, 'loaded again: still once'); assert.equal(again.s.dishes.find(d => d.id === 'ur_03').edibleStars, 6); }
// A price that was never raised (the top of five stars) goes to the top of six.
{ const mats = save.dishes[0].materials, old = JSON.parse(JSON.stringify(save)); old.menu.ur_03.price = D.calcSuggestedPrice(5, 7, true, mats);
  const o = boot({ [KEY]: JSON.stringify(old) }), d = o.s.dishes.find(x => x.id === 'ur_03'); assert(o.s.menu.ur_03.price > old.menu.ur_03.price); assert.equal(o.s.menu.ur_03.price, o.D.getDishMaxPrice(d)); }
// A recipe learned without its dish (an old bug) comes back as a dish of six stars, found and quietly.
{ const old = JSON.parse(JSON.stringify(save)); old.dishes = []; old.menu = {}; old.urUnlocked = ['ur_30'];
  const o = boot({ [KEY]: JSON.stringify(old) }); assert.equal(o.s.dishes.find(d => d.id === 'ur_30').edibleStars, 6); assert(o.s.rares.includes('ur_30')); assert.equal(o.s.menu.ur_30.active, false); }
console.log('Collection passed: 108 recipes, 5 of six stars, 103 notes');
