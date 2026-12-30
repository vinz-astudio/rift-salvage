// Run from the game root: node tests/rares.cjs
// The ultra-rare entries of the codex: 1 to 5 in 100 of every page (one on a small page), hidden until found, never from an ordinary source.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), noop = () => {}, later = [];
const els = {}, get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, getBoundingClientRect: () => ({ top: 0 }), addEventListener: noop, appendChild: noop };
const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
  localStorage: { getItem: () => null, setItem: noop }, setTimeout: f => { later.push(f); }, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
let seed = 7; c.dice = () => (seed = seed * 48271 % 2147483647) / 2147483647;
vm.runInContext('Math.random = () => dice()', c);
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let s = fs.readFileSync(f + '.js', 'utf8');
  if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { state, D, CODEX, rollRare, giveRare, codexBook, itemsByTier, generateMerchantOffer, inChests, };\n})();');
  vm.runInContext(s, c, { filename: f + '.js' });
}
const g = c.game, { D, state } = g, pages = Object.values(g.CODEX).flat(), rows = tab => pages.find(p => p[0] === tab)[2]();
assert.equal(pages.length, 11);
// Three recipes of the collection joined at the end: the pictures of the first 15 keep their place in art/rare.webp (5 in a row, 4 rows).
assert.equal(JSON.stringify(D.RARES.map(r => r.id).slice(0, 15)), JSON.stringify('x_carrot x_moonfish x_dino_egg x_gold_screw ur_cake ur_rice x_spatula f_starglobe f_sakura x_hen star_pan x_scroll x_cat x_cloud x_carousel'.split(' ')));
assert.equal(JSON.stringify(D.RARES.slice(15).map(r => [r.id, r.tab, r.on, r.p, r.own])), JSON.stringify([['ur_04', 'recipe', 'ruin', .004, true], ['ur_03', 'recipe', 'plant', .002, true], ['ur_30', 'recipe', 'fight', .003, true], ['f_abyss_altar', 'furn', 'ruin', .003, true]]));
assert(D.rarePic('ur_30').includes('--x:2;--y:3') && D.rarePic('ur_cake').includes('--x:4;--y:0'));
assert.equal(JSON.stringify(D.UR_RECIPES.filter(r => r.rare).map(r => r.id).sort()), JSON.stringify(D.RARES.filter(r => r.tab === 'recipe').map(r => r.id).sort()), 'a recipe is rare and in RARES, or neither');
for (const [tab, , list] of pages) {
  const all = list(), mine = all.filter(e => D.RARES.some(r => r.id === e.id)), share = mine.length / all.length;
  assert(mine.length >= 1 && (mine.length === 1 || Math.round(share * 100) <= 5), tab + ' ' + share); // furn is 3/59 = 5.08%, still within ~5% assert(all.length < 60 || share >= .01, tab + ' ' + share);
  assert.equal(new Set(all.map(e => e.id)).size, all.length, tab + ': no entry twice');
  for (const e of mine) { assert(!e.known && !e.have && (e.id === 'ur_rice' || e.ways()[0][2].includes('%')) && e.ico.includes(tab === 'recipe' ? 'recipe-page' : 'kit rare'), e.id); assert(D.RARES.find(r => r.id === e.id).p <= .01, e.id); }
}
// No ordinary source has them.
const rare = new Set(D.RARES.map(r => r.id));
for (let i = 0; i < 4000; i++) { assert(!rare.has(D.rollRandomEquip(5).baseId)); for (const m of D.MERCHANT_TYPES) assert(!g.generateMerchantOffer(m, 5).furnOffer.some(f => rare.has(f.id))); }
assert(!D.FURNITURE.some(f => f.rare && g.inChests(f)) && ![...rare].some(id => id.startsWith('x_') && D.ITEMS[id]));
for (const known of [[], D.UR_RECIPES.filter(r => !r.rare).map(r => r.id)]) for (let i = 0; i < 3000; i++) assert(!rare.has(D.drawRecipe(known, 1)?.id));
// The rice is never found by chance: it is the gift of the last scene of the story, and the codex says so (owner, 2026-12-28).
assert.equal(JSON.stringify(D.RARES.filter(r => !r.p).map(r => [r.id, r.on])), '[["ur_rice","story"]]');
{ const way = rows('recipe').find(e => e.id === 'ur_rice').ways()[0]; assert(way[2].includes('26') && !way[2].includes('%'), way[2]); assert(!['rollRare(\'story\')', 'rollRare("story")'].some(x => fs.readFileSync('app.js', 'utf8').includes(x))); }
// Four of them wait for a diner level: never before it, with their own chance from it on, and the codex says from which level. A save with everything open has them.
assert.equal(JSON.stringify(D.RARE_LEVEL), JSON.stringify({ x_moonfish: 16, x_hen: 19, x_carousel: 23, x_carrot: 25 }));
assert.equal(JSON.stringify(D.RARES.filter(r => D.RARE_LEVEL[r.id]).map(r => [r.id, r.p])), JSON.stringify([['x_carrot', .002], ['x_moonfish', .002], ['x_hen', .005], ['x_carousel', .004]]), 'the chances stay');
vm.runInContext('Math.random = () => 0', c);
for (const [id, lv] of Object.entries(D.RARE_LEVEL)) {
  const r = D.RARES.find(x => x.id === id); state.rares = D.RARES.filter(x => x !== r).map(x => x.id);
  assert(rows(r.tab).find(e => e.id === id).ways()[0][2].includes('店面 ' + lv + ' 级起'), id + ' in the codex');
  state.floor = lv - 2; assert.equal(g.rollRare(r.on), null, id + ' before level ' + lv);
  state.open.all = true; assert.equal(g.rollRare(r.on)?.id, id, id + ' with everything open'); state.open.all = false; state.rares = state.rares.filter(x => x !== id);
  state.floor = lv - 1; assert.equal(g.rollRare(r.on)?.id, id, id + ' at level ' + lv);
}
assert(!rows('recipe').find(e => e.id === 'ur_03').ways()[0][2].includes('级起'), 'the others say no level');
state.rares = []; state.floor = D.FLOORS.length - 1;
vm.runInContext('Math.random = () => dice()', c);
// Every one of them turns up about as often as its page says, once only.
const { got: before } = g.codexBook(true);
for (const r of D.RARES.filter(r => r.p)) { let n = 0; const others = D.RARES.filter(x => x !== r).map(x => x.id);
  for (let i = 0; i < 40000; i++) { state.rares = [...others]; if (g.rollRare(r.on)) { n++; if (r.own && r.tab === 'recipe') state.urUnlocked = state.urUnlocked.filter(id => id !== r.id); } }
  assert(Math.abs(n / 40000 / r.p - 1) < .45, r.id + ' ' + n / 40000 + ' for ' + r.p); state.rares.push(r.id); }
state.rares = []; state.dishes = []; state.urUnlocked = []; state.furnitureInv = {}; state.adv.gearInv = {}; state.adv.locked = []; state.had = {};
vm.runInContext('Math.random = () => 0', c);
for (const r of D.RARES) assert(r.p ? g.rollRare(r.on) : (assert.equal(g.rollRare(r.on), null), g.giveRare(r.id), state.rares.includes(r.id)), r.id); assert.equal(new Set(state.rares).size, D.RARES.length); for (const r of D.RARES) assert.equal(g.rollRare(r.on), null);
assert(['ur_cake', 'ur_rice', 'ur_04', 'ur_03', 'ur_30'].every(id => state.urUnlocked.includes(id) && state.dishes.some(d => d.id === id && d.edibleStars === 6 && d.darkStars === 0)), 'five dishes of six stars'); assert(state.furnitureInv.f_sakura === 1 && state.furnitureInv.f_starglobe === 1); assert(state.adv.gearInv.star_pan === 1 && state.adv.locked.includes('star_pan') && state.adv.newGear.includes('star_pan'));
for (const [tab] of pages) for (const e of rows(tab)) if (rare.has(e.id)) assert(e.known && e.have === 1 && e.about().every(x => typeof x === 'string' && !x.includes('undefined')), e.id);
console.log('Rares passed: ' + D.RARES.length + ' on 11 pages');
