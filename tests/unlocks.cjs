// Run from the game root: node tests/unlocks.cjs
// What each diner level opens (tables at the end of recipes-ur.js): the tables are complete, every source of food gives open foods only,
// an old save has everything, what was found counts as open, the gifts are given once, saves merge and a new game stays closed.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), noop = () => {};
const json = x => JSON.stringify(x);
let now = Date.parse('2026-12-28T12:00:00Z');

function boot(saved) {
  const els = {}, db = saved ? { rift_bistro_v7: saved } : {};
  const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, getBoundingClientRect: () => ({ top: 0 }), addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
  let seed = 7; c.dice = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  vm.runInContext('Date.now = () => wall(); Math.random = () => dice()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, foodOpen, furnOpen, lookOpen, recipeOpen, recipeDrawable, foodPool, handOutGifts, handOutThings, afterExpand, mergeOpen, loadState, itemsByTier, rollURRecipe, nextOpens, opensAt, dinerLevel, featureOpen, featureNeed, lockIn, comingFold, tellFeatures, offeredDaily, labStep, labLearn, labReset: () => { state.open.all = false; }, pick: pickItemFromCat, tierOf: materialTier, offer: generateMerchantOffer, market: refreshMaterialMarket, swap: newSwap, growIds, makeIds, ask: f => { ASK.sure = f; }, catchUp: catchUpGifts, normalize: normalizeExplore, save: () => JSON.stringify(state) };\n})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  return { ...c.game, get state() { return c.game.state; }, c };
}
const g = boot(), { D } = g, s = g.state;

// ---- The tables: every id once, nothing missing, nothing extra.
const src = fs.readFileSync('recipes-ur.js', 'utf8');
const words = text => [...text.matchAll(/'([^']*)'/g)].flatMap(m => m[1].split(' ').filter(Boolean));
const lines = name => words(src.match(new RegExp('D\\.' + name + ' = at\\(\\[([\\s\\S]*?)\\]\\);'))[1]);
const looks = Object.fromEntries([...src.match(/D\.OPEN_LOOKS = \{([\s\S]*?)\};/)[1].matchAll(/(\w+): at\(\[(.*?)\]\)/g)].map(m => [m[1], words(m[2])]));
const once = (name, got, want) => { assert.equal(new Set(got).size, got.length, name + ': an id twice'); assert.equal(json([...got].sort()), json([...want].sort()), name); };
const BOSS = ['ur_07', 'ur_08', 'ur_14', 'ur_19', 'ur_32'];
{ const foods = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].cat !== 'junk');
  once('foods', lines('OPEN_FOODS'), foods); assert.equal(foods.length, 264);
  once('furniture', lines('OPEN_FURNITURE'), D.FURNITURE.filter(f => !f.rare).map(f => f.id));
  const ids = list => list.map(x => x.id);
  for (const [kind, list] of Object.entries({ base: D.WALL_BASES, paper: D.WALL_PAPERS, color: D.WALL_COLORS, item: D.WALL_ITEMS.filter(x => !x.prize), front: D.FRONT_STYLES, outdoor: D.OUTDOOR_ITEMS, floor: D.FLOOR_STYLES })) once('looks ' + kind, looks[kind], ids(list));
  assert.equal(json(Object.keys(looks).sort()), json(Object.keys(D.OPEN_LOOKS).sort()));
  const recipes = D.COLLECTION.filter(r => !r.rare && !BOSS.includes(r.id)).map(r => r.id);
  once('recipes', lines('OPEN_RECIPES'), recipes); assert.equal(recipes.length, 98);
  assert(BOSS.every(id => !D.OPEN_RECIPES[id]) && ['ur_cake', 'ur_rice', 'ur_03', 'ur_04', 'ur_30', 'ur_22', 'ur_25'].every(id => !D.OPEN_RECIPES[id]), 'boss, ultra-rare and retired recipes are in no table');
  // No recipe opens before its last food.
  for (const r of D.COLLECTION) if (D.OPEN_RECIPES[r.id]) for (const id of Object.keys(r.materials)) if (D.OPEN_FOODS[id]) assert(D.OPEN_FOODS[id] <= D.OPEN_RECIPES[r.id], r.id + ' opens at ' + D.OPEN_RECIPES[r.id] + ' but ' + id + ' at ' + D.OPEN_FOODS[id]); }
// 26 gifts, and the recipes open at each level can always supply what has been owed up to it.
assert.equal(D.LEVEL_GIFTS.flat().length, 26);
{ const open = (lv, r) => D.OPEN_RECIPES[r.id] && D.OPEN_RECIPES[r.id] <= lv, tierOf = x => typeof x === 'string' ? D.UR_RECIPES.find(r => r.id === x).tier : x;
  for (let lv = 2; lv <= D.LEVEL_GIFTS.length; lv++) {
    const demand = {}; for (const x of D.LEVEL_GIFTS.slice(0, lv).flat()) demand[tierOf(x)] = (demand[tierOf(x)] || 0) + 1;
    for (const [t, n] of Object.entries(demand)) assert(D.COLLECTION.filter(r => r.tier === +t && open(lv, r)).length >= n, 'level ' + lv + ' cannot supply tier ' + t);
  }
  D.LEVEL_GIFTS.forEach((list, i) => list.forEach(x => { if (typeof x === 'string') assert(D.OPEN_RECIPES[x] <= i + 1, x + ' is open when it is given'); })); }
// The floor deed (200 kinds in the collection) stays reachable: by level 14 (the step to 15) more than enough foods are open, and by level 10 already.
assert(Object.values(D.OPEN_FOODS).filter(lv => lv <= 14).length >= 200 && Object.values(D.OPEN_FOODS).filter(lv => lv <= 10).length >= 200);

// ---- A new game is closed at level 1, and stays closed.
assert.equal(s.open.all, false); assert.equal(g.dinerLevel(), 1); assert.equal(json(s.open.foods), '[]');
assert(g.foodOpen('rotten_beef') && !g.foodOpen('rift_steak') && g.foodOpen('rust_nail'), 'junk is always open'); assert(g.foodOpen('rift_steak__up') === false && g.foodOpen('rotten_beef__up'));
assert(g.furnOpen('f_counter') && !g.furnOpen('f_mosaic')); assert(g.lookOpen('base', 'salvage') && !g.lookOpen('base', 'brick') && !g.lookOpen('floor', 'neon_dark') && g.lookOpen('front', 'wood'));
assert(g.recipeOpen('ur_33') && !g.recipeOpen('ur_35') && g.recipeOpen('ur_07'), 'a recipe in no table is not closed by level');
{ const again = boot(g.save()); assert.equal(again.state.open.all, false, 'a reload'); assert.equal(json(again.state.open), json(s.open));
  const text = g.save(); assert.equal(g.loadState(text).open.all, false, 'loadState of a new game'); assert.equal(g.normalize({ ...JSON.parse(text) }).open?.all ?? false, false);
  { const n = g.normalize({ ...JSON.parse(text), open: { all: false, foods: ['rift_steak', 'not_a_food'], gifts: [2, 2, 99, 1, 'x'] } }).open;
    assert.equal(json(n.foods), '["rift_steak"]'); assert.equal(json(n.gifts), '[2]'); assert.equal(n.all, false);
    assert.equal(g.normalize({ ...JSON.parse(text), open: undefined }).open.all, false, 'normalising never makes a game `all`'); }
  // Through the cloud and back: the copy of a new game, merged with this one, is closed.
  const cloud = JSON.parse(text); assert.equal(g.mergeOpen(cloud.open, s.open).all, false); }

// ---- Every source of food gives open foods of the kind that was asked, at level 1, over many draws.
{ const CATS = ['meat', 'sea', 'plant', 'season'], seen = new Set();
  for (let tier = 0; tier <= 5; tier++) for (const cat of CATS) for (let i = 0; i < 400; i++) {
    const asked = g.pick(cat, tier, Math.floor(Math.random() * 1e6), new Set(i % 3 ? [] : g.itemsByTier[tier].slice(0, 3)));       // scan and rift holes
    assert(g.foodOpen(asked), 'scan ' + asked); assert.equal(D.ITEMS[asked].cat, cat, 'scan kind ' + asked); assert(D.ITEMS[asked].tier <= tier, 'never a higher tier'); seen.add(asked);
    const ambush = g.foodPool(tier, [cat], new Set()), pure = g.foodPool(tier, [cat], new Set(), true), chest = g.foodPool(tier, null, new Set());       // ambush, boss loot, chests and ruins
    for (const id of new Set([...ambush, ...pure])) { assert(g.foodOpen(id) && D.ITEMS[id].cat === cat, 'pool ' + id); }
    for (const id of new Set(chest)) assert(g.foodOpen(id), 'chest ' + id); }
  assert(seen.size > 30, 'a level 1 diner has plenty to find');
  // Junk, or no kind asked: another kind of the tier may come, but still only open foods.
  for (let tier = 0; tier <= 5; tier++) for (const id of g.foodPool(tier, ['junk', 'season'], new Set())) assert(g.foodOpen(id), 'junk ' + id);
  // Nothing open of a kind in a tier: the same kind a tier down, never another kind.
  assert(g.foodPool(5, ['meat'], new Set()).every(id => D.ITEMS[id].cat === 'meat' && D.ITEMS[id].tier <= 4)); }
// Traders and their furniture, the market, orders, the factory.
{ for (let i = 0; i < 60; i++) { const o = g.offer(null, 1 + i % 5); for (const x of o.offer) assert(g.foodOpen(x.id), 'trader ' + x.id); for (const f of o.furnOffer) assert(g.furnOpen(f.id), 'trader furniture ' + f.id); }
  const maker = D.MERCHANT_TYPES.find(m => m.sellsFurniture); for (let i = 0; i < 60; i++) for (const f of g.offer(maker, 5).furnOffer) assert(g.furnOpen(f.id), 'furniture trader ' + f.id);
  for (let h = 0; h < 40; h++) { s.market = { hourIdx: -1, offers: [] }; now += 3600e3; g.market(now); for (const o of s.market.offers) assert(g.foodOpen(o.id), 'market ' + o.id); }
  s.farmLv = 5; for (let i = 0; i < 80; i++) for (const id of Object.keys(g.swap([]).get)) assert(g.foodOpen(id), 'swap order ' + id);
  assert(g.growIds().every(g.foodOpen) && g.makeIds().every(g.foodOpen)); s.farmLv = 1; }
// Recipes: only open ones, never a boss recipe, for nobody.
{ const got = new Set(); for (let i = 0; i < 3000; i++) { const r = g.rollURRecipe(1); if (r) got.add(r.id); }
  assert(got.size > 0 && [...got].every(id => D.OPEN_RECIPES[id] === 1), 'level 1 recipes: ' + [...got]);
  let seed = 11; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, seen = new Set();
  for (let i = 0; i < 40000; i++) { const r = D.drawRecipe([], 1, rnd, () => true); assert(r && !BOSS.includes(r.id) && !r.rare && !r.retired, 'drawn ' + r?.id); seen.add(r.id); }
  assert.equal(seen.size, 98, 'all 98 normal recipes and no boss recipe, even when everything is open'); }

// ---- An old save (no `open`) has everything; a closed one with the same things does not.
{ const old = JSON.parse(g.save()); delete old.open; delete old.paced; const o = boot(JSON.stringify(old)), os = o.state;
  assert.equal(os.open.all, true); assert(Object.keys(o.D.ITEMS).every(id => o.foodOpen(id)) && o.D.FURNITURE.every(f => o.furnOpen(f.id)) && o.furnOpen('f_mosaic') && o.lookOpen('floor', 'neon_dark') && o.recipeOpen('ur_108'));
  assert(o.foodPool(5, ['meat'], new Set()).some(id => o.D.ITEMS[id].tier === 5), 'tier VI is there'); assert.equal(o.loadState(JSON.stringify(old)).open.all, true);
  assert.equal(o.nextOpens().includes('种食材'), false, 'an old save hears only of gifts'); }

// ---- What was found, owned or learned counts as open.
{ assert(!g.foodOpen('rift_steak')); s.discoveredItems.push('rift_steak'); assert(g.foodOpen('rift_steak') && g.foodOpen('rift_steak__up'));
  assert(!g.foodOpen('nebula_eel')); s.vault.nebula_eel = 1; assert(g.foodOpen('nebula_eel')); delete s.vault.nebula_eel; assert(!g.foodOpen('nebula_eel'));
  s.boxes[0].push({ uid: 9001, id: 'nebula_eel', count: 1, x: 0, y: 0, shape: [[0, 0]] }); assert(g.foodOpen('nebula_eel')); s.boxes[0].pop();
  s.open.foods.push('moon_bloom'); assert(g.foodOpen('moon_bloom'));
  assert(!g.furnOpen('f_mosaic')); s.furnitureInv.f_mosaic = 1; assert(g.furnOpen('f_mosaic')); delete s.furnitureInv.f_mosaic; s.layout.push({ id: 'f_mosaic', uid: 'u1', x: 0, y: 0, rot: 0 }); assert(g.furnOpen('f_mosaic')); s.layout.pop();
  assert(!g.lookOpen('base', 'brick')); s.walls.base = 'brick'; assert(g.lookOpen('base', 'brick')); s.walls.base = 'salvage';
  s.ownedFloors.push('neon_dark'); assert(g.lookOpen('floor', 'neon_dark')); s.ownedFloors.pop();
  assert(!g.recipeOpen('ur_35')); s.urUnlocked.push('ur_35'); assert(g.recipeOpen('ur_35')); s.urUnlocked.pop();
  // A level opens things, too.
  s.floor = 3; assert(g.foodOpen('ruin_truffle') && g.foodOpen('pure_wagyu') && !g.foodOpen('ember_heart') && g.furnOpen('f_spool') && g.recipeOpen('ur_43') && !g.recipeOpen('ur_47')); s.floor = 0; }

// ---- Gifts: given once, a level counts only when all of it was given, and a missing recipe waits.
{ const o = boot(), os = o.state, D2 = o.D, had = os.urUnlocked.length;
  for (let level = 2; level <= 23; level++) { os.floor = level - 1; o.handOutGifts(); const owed = D2.LEVEL_GIFTS[level - 1] || []; if (owed.length) assert(os.open.gifts.includes(level), 'level ' + level + ' gifts'); assert(!os.open.part, 'nothing half given at ' + level); }
  assert.equal(os.urUnlocked.length - had, 23, 'and three at level 1'); assert.equal(new Set(os.urUnlocked).size, os.urUnlocked.length); assert.equal(o.handOutGifts().length, 0, 'nothing is given twice'); assert(os.urUnlocked.every(id => D2.OPEN_RECIPES[id]));
  assert(os.urUnlocked.includes('ur_27') && os.urUnlocked.includes('ur_06'), 'the two named gifts'); }
{ const o = boot(), os = o.state, D2 = o.D, tier0 = D2.COLLECTION.filter(r => r.tier === 0 && D2.OPEN_RECIPES[r.id] <= 2).map(r => r.id);
  os.floor = 1; os.urUnlocked.push(...tier0.slice(0, 5));    // level 2 gives two of tier I: only one is left to give
  const first = o.handOutGifts(); assert.equal(first.length, 1); assert.equal(os.open.part[2], 1); assert(!os.open.gifts.includes(2), 'half given is not done');
  assert.equal(o.handOutGifts().length, 0, 'it waits');
  const before = os.urUnlocked.length; os.urUnlocked.splice(os.urUnlocked.indexOf(tier0[0]), 1);
  const next = o.handOutGifts(); assert.equal(next.length, 1); assert.equal(next[0].id, tier0[0]); assert(os.open.gifts.includes(2) && !os.open.part, 'now the level is done'); assert.equal(os.urUnlocked.length, before);
  assert.equal(o.handOutGifts().length, 0); }
// Catching up: a save from before that is at level 6 gets the gifts of levels 2 to 6 once, as one message.
{ const old = JSON.parse(g.save()); delete old.open; delete old.paced; old.floor = 5; old.urUnlocked = []; old.dishes = []; const o = boot(JSON.stringify(old)), os = o.state, had = os.urUnlocked.length, asked = [];
  assert.equal(os.open.all, true); assert.equal(os.floor, 5);assert.equal(os.open.all, true); assert.equal(os.floor, 5);
  o.ask(x => { asked.push(x); return Promise.resolve(true); });
  o.catchUp(); assert.equal(asked.length, 1, 'one message for all of them'); assert.equal(os.urUnlocked.length - had, 10); assert(asked[0].html && /送你的菜谱/.test(String(asked[0].text)));
  o.catchUp(); assert.equal(asked.length, 1, 'once'); assert.equal(os.urUnlocked.length - had, 10); }

// ---- v14.14 moved pieces to higher levels, and each of 14 levels gives one real thing.
const MOVED = { furn: { f_bookshelf: [6, 18], f_coffee: [7, 17], f_fridge_display: [8, 15], f_water_fountain: [9, 20], f_velvet_booth: [12, 21], f_piano: [13, 22], f_trophy_shelf: [11, 26] },
  item: { w_clock: [6, 19], w_sunset: [8, 23], w_neon: [10, 25] }, front: { rift: [12, 24] }, outdoor: { o_holo: [13, 16] } };
const movedList = Object.entries(MOVED).flatMap(([kind, t]) => Object.entries(t).map(([id, [was, now]]) => ({ kind, id, was, now })));
const isOpen = (o, x) => x.kind === 'furn' ? o.furnOpen(x.id) : o.lookOpen(x.kind, x.id);
const things = { 7: 'furn:f_rust_cat', 9: 'furn:f_hood', 15: 'furn:f_fridge_display', 16: 'outdoor:o_holo', 17: 'furn:f_coffee', 18: 'furn:f_bookshelf', 19: 'item:w_clock', 20: 'furn:f_water_fountain',
  21: 'furn:f_velvet_booth', 22: 'furn:f_piano', 23: 'item:w_sunset', 24: 'front:rift', 25: 'item:w_neon', 26: 'furn:f_trophy_shelf' };
{ for (const x of movedList) assert.equal((x.kind === 'furn' ? D.OPEN_FURNITURE : D.OPEN_LOOKS[x.kind])[x.id], x.now, x.id + ' opens at ' + x.now);
  assert.equal(json(D.LEVEL_THINGS), json(things));
  for (const key of Object.values(D.LEVEL_THINGS)) { const [kind, id] = key.split(':'); assert(kind === 'furn' ? D.FURNITURE.some(f => f.id === id && !f.rare) : { item: D.WALL_ITEMS, outdoor: D.OUTDOOR_ITEMS, front: D.FRONT_STYLES }[kind].some(x => x.id === id), key); } }
// A new game: closed below the new levels, also after reloads at a high level (it is sorted once, at level 1, and never again).
{ const o = boot(), os = o.state; assert.equal(os.keptAt, 0);
  os.floor = 13; const again = boot(o.save()); assert.equal(again.state.keptAt, 0); assert.equal(again.state.open.keep, undefined, 'a new game keeps nothing of the old levels');
  again.state.walls.items = [];   // the noodle neon hangs in a new diner from the start, and what is in use is open
  for (const x of movedList) { again.state.floor = x.now - 2; assert(!isOpen(again, x), x.id + ' closed at ' + (x.now - 1)); again.state.floor = x.now - 1; assert(isOpen(again, x), x.id + ' open at ' + x.now); } }
// The save written by v14.13 at level 13: every moved piece that was open at its level then stays open, and the things of levels 7 and 9 come once, in the catch-up card.
{ const text = fs.readFileSync('tests/saves/v14.13.json', 'utf8'), o = boot(text), os = o.state, asked = [];
  assert.equal(os.floor, 12); assert.equal(os.open.all, false); assert.equal(os.keptAt, 13);
  for (const x of movedList) assert.equal(isOpen(o, x), x.was <= 13, x.id + ' (was ' + x.was + ')');
  assert(o.furnOpen('f_piano') && o.lookOpen('front', 'rift') && o.furnOpen('f_bookshelf') && o.lookOpen('outdoor', 'o_holo'), 'the piano, the arch, the bookshelf and the holo pillar can be bought');
  assert(!o.furnOpen('f_mosaic'), 'what never stood that low stays closed');
  const cat = os.furnitureInv.f_rust_cat || 0, hood = os.furnitureInv.f_hood || 0;
  o.ask(x => { asked.push(x); return Promise.resolve(true); }); o.catchUp();
  assert.equal(asked.length, 1, 'one card'); assert(/送你的东西/.test(String(asked[0].text)) && /送你的菜谱/.test(String(asked[0].text)), String(asked[0].text)); assert.equal(asked[0].title, '补送的奖励');
  assert.equal(os.furnitureInv.f_rust_cat, cat + 1); assert.equal(os.furnitureInv.f_hood, hood + 1); assert.equal(json(os.levelThings), '[7,9]');
  o.catchUp(); assert.equal(asked.length, 1, 'once'); assert.equal(os.furnitureInv.f_rust_cat, cat + 1);
  // Reloaded, and at a higher level: sorted once, nothing given twice.
  os.floor = 19; const r = boot(o.save()); assert.equal(r.state.keptAt, 13); assert(r.furnOpen('f_piano') && r.lookOpen('front', 'rift'));
  assert.equal(r.handOutThings().join(), 'furn:f_fridge_display,outdoor:o_holo,furn:f_coffee,furn:f_bookshelf,item:w_clock,furn:f_water_fountain'); assert.equal(r.state.furnitureInv.f_rust_cat, cat + 1);
  // A version before v14.14 tidies `open` and drops keep, but leaves keptAt: keep comes back from it, and levelThings is still there.
  const back = JSON.parse(o.save()); delete back.open.keep; const b = boot(JSON.stringify(back)); assert(b.furnOpen('f_piano') && b.lookOpen('item', 'w_clock')); assert.equal(json(b.state.levelThings), '[7,9]');
  // The cloud copy of v14.13 comes to a device with a new game of v14.14: switchSave joins `open`, the copy has no keptAt, so it is sorted at its own level when it loads.
  const fresh = boot(), cloud = JSON.parse(text); cloud.open = fresh.mergeOpen(cloud.open, fresh.state.open); const c = boot(JSON.stringify(cloud));
  assert(c.furnOpen('f_piano') && c.lookOpen('front', 'rift')); assert.equal(c.state.keptAt, 13);
  // And the other way: a new game copy of v14.14 comes to the device of the old save. What was open on either side stays open.
  const mine = JSON.parse(boot(text).save()), theirs = JSON.parse(fresh.save()); theirs.open = fresh.mergeOpen(theirs.open, mine.open); const d = boot(JSON.stringify(theirs));
  assert.equal(d.state.keptAt, 0); assert(d.furnOpen('f_piano'), 'kept from this device'); }
// A new game gives each thing once on the way up, into the right stock; a front style already owned is not given again.
{ const o = boot(), os = o.state, given = [];
  for (let level = 2; level <= 26; level++) { os.floor = level - 1; given.push(...o.handOutThings()); if (level === 20) os.front.ownedStyles.push('rift'); }
  assert.equal(given.join(), Object.values(things).filter(k => k !== 'front:rift').join()); assert.equal(o.handOutThings().length, 0);
  assert.equal(json(os.levelThings), json(Object.keys(things).map(Number)));
  assert(os.furnitureInv.f_piano === 1 && os.furnitureInv.f_trophy_shelf === 1 && os.walls.inv.w_clock === 1 && os.walls.inv.w_sunset === 1 && os.walls.inv.w_neon === 1 && os.front.inv.o_holo === 1);
  assert.equal(os.front.ownedStyles.filter(id => id === 'rift').length, 1);
  const p = boot(); p.state.floor = 23; assert.equal(p.handOutThings().filter(k => k === 'front:rift').length, 1); assert(p.state.front.ownedStyles.includes('rift') && p.lookOpen('front', 'rift')); }
// The expansion card and the line under the expansion row tell of the thing.
{ const o = boot(), os = o.state, asked = []; o.ask(x => { asked.push(x); return Promise.resolve(true); });
  os.floor = 5; assert(o.nextOpens().includes('送「机械招财猫」'), o.nextOpens()); os.floor = 9; assert(!o.nextOpens().includes('送「'), o.nextOpens());
  os.floor = 6; o.afterExpand(); assert.equal(asked.length, 1); assert.equal(asked[0].title, '扩建到 7 级'); assert(/送你的东西/.test(String(asked[0].text)) && String(asked[0].text).includes('机械招财猫'), String(asked[0].text));
  assert.equal(os.furnitureInv.f_rust_cat, 1); os.floor = 7; o.afterExpand(); assert(!/送你的东西/.test(String(asked[1].text)), 'level 8 gives no thing'); }
// Saves with everything open get the things too.
{ const old = JSON.parse(g.save()); delete old.open; delete old.paced; old.floor = 8; const o = boot(JSON.stringify(old)); assert.equal(o.state.open.all, true); assert.equal(o.handOutThings().join(), 'furn:f_rust_cat,furn:f_hood'); }

// ---- Two saves into one.
{ const m = g.mergeOpen;
  assert.equal(m(undefined, { all: false, foods: [], gifts: [] }).all, true, 'a save without `open` is from before');
  assert.equal(m({ all: false, foods: [], gifts: [] }, { all: true, foods: [], gifts: [] }).all, true); assert.equal(m({ all: true, foods: [], gifts: [] }, { all: false, foods: [], gifts: [] }).all, true);
  assert.equal(m({ all: false, foods: [], gifts: [] }, { all: false, foods: [], gifts: [] }).all, false);
  const both = m({ all: false, foods: ['a', 'b'], gifts: [3, 2], part: { 4: 1 } }, { all: false, foods: ['b', 'c'], gifts: [4], part: { 4: 2, 5: 1 } });
  assert.equal(json(both.foods), json(['a', 'b', 'c'])); assert.equal(json(both.gifts), json([2, 3, 4])); assert.equal(json(both.part), json({ 5: 1 }), 'a finished level keeps no count'); }

// ---- The expansion line: what the next level opens.
{ const o = boot(), os = o.state; assert(/下一级开放：/.test(o.nextOpens()) && /种食材/.test(o.nextOpens()) && /件家具/.test(o.nextOpens()) && /道菜谱/.test(o.nextOpens()) && /送 2 道菜谱/.test(o.nextOpens()), o.nextOpens());
  os.floor = o.D.FLOORS.length - 1; assert.equal(o.nextOpens(), ''); }

// ---- Features that open one at a time: strolling and friends (level 3), boards and claims (4), duels (5) in a diner from before v14.32, the weekly event (three different bosses beaten),
// the workshop (a first win at 普通), quick win (a win by hand at that boss and difficulty).
const early = () => { const o = boot(); require('./saves/older.cjs')(o.state, o.D); return o; };
{ const L = D.FEATURE_BEFORE, IDS = ['friends', 'rank', 'duel', 'event', 'shop', 'sweep'], all = o => IDS.every(id => o.featureOpen(id)), none = o => IDS.every(id => !o.featureOpen(id));
  assert.deepEqual([L.friends, L.rank, L.duel], [3, 4, 5]);
  const A = g.c.window.RIFT_ADVENTURE, B = A.BOSSES, win = (o, i, grade = 0) => { o.state.bestTimes ||= {}; o.state.bestTimes[A.bossKey(B[i].key, grade)] = 60; };
  // A new game: all closed, and each says what opens it.
  { const o = early(); assert(none(o), 'closed for a new game');
    assert.deepEqual(['friends', 'rank', 'duel', 'event', 'shop', 'sweep'].map(id => o.featureNeed(id)), ['扩建到 3 级开放', '扩建到 4 级开放', '扩建到 5 级开放', '再打败 3 位首领开放', '打赢一位「普通」首领开放', '打赢一位首领开放']);
    for (const id of IDS) assert.equal(json(o.state.open.feats.includes(id)), 'false'); }
  // Levels. The level is the floor plus one.
  { const o = early(), os = o.state, at = floor => { os.floor = floor; return IDS.filter(id => o.featureOpen(id)).join(); };
    assert.equal(at(1), ''); assert.equal(at(2), 'friends', 'level 3'); assert.equal(at(3), 'friends,rank', 'level 4'); assert.equal(at(4), 'friends,rank,duel', 'level 5'); }
  // The weekly event: three different bosses, any difficulty. The same boss at three difficulties is one.
  { const o = early(); win(o, 0, 0); win(o, 0, 1); win(o, 0, 3); assert(!o.featureOpen('event')); win(o, 1, 2); assert(!o.featureOpen('event'), 'two bosses'); win(o, 2, 0); assert(o.featureOpen('event'), 'three'); assert(o.featureOpen('sweep')); }
  // The workshop: a first win at 普通 (or better) against any boss; easy is not enough. Quick win: any win at all.
  { const o = early(); win(o, 3, 0); assert(!o.featureOpen('shop') && o.featureOpen('sweep'), 'easy opens quick win only'); win(o, 4, 1); assert(o.featureOpen('shop'), 'normal'); }
  { const o = early(); win(o, 0, 3); assert(o.featureOpen('shop'), 'hard and hell count'); }
  // An old save locks nothing, and has no fold of what is still to come.
  { const old = JSON.parse(g.save()); delete old.open; delete old.paced; const o = boot(JSON.stringify(old)); assert(all(o)); assert.equal(o.comingFold(), ''); assert.equal(json(o.lockIn(true)), '[]'); }
  // What is in use stays open: a friend, a duel guard, a maker. Nothing is closed again once it opened.
  { const o = early(), os = o.state; os.social = { ...(os.social || {}), friends: [{ uid: 'a' }] }; assert(o.featureOpen('friends') && !o.featureOpen('duel'));
    os.duel = { auto: 1 }; assert(o.featureOpen('duel'), 'a guard in use'); os.duel = undefined; assert(!o.featureOpen('duel'));
    os.makers = [{ id: 'pure_wagyu' }]; assert(o.featureOpen('shop'), 'a maker in use'); }
  { const o = early(), os = o.state; os.floor = 2; o.lockIn(); assert(os.open.feats.includes('friends')); os.floor = 0; assert(o.featureOpen('friends'), 'unlocking never closes again');
    win(o, 0, 1); o.lockIn(); delete os.bestTimes; assert(o.featureOpen('shop') && o.featureOpen('sweep'), 'a win once is kept'); }
  // No quest, dot or letter leads into a closed feature.
  { const o = early(), os = o.state, W = o.c.window, todo = () => [...W.__RIFT_TEST__.todoList()].map(x => x[0]);
    assert(!o.offeredDaily().some(t => t.needs === 'duel'), 'no duel quest without a duel guard'); os.duel = { auto: 1 }; assert(o.offeredDaily().some(t => t.needs === 'duel'), 'and one with it'); os.duel = undefined;
    W.RiftCloud = { user: { uid: 'u' } }; os.social = { ...(os.social || {}), requests: [{ uid: 'a', name: 'a' }] }; assert(!todo().includes('[data-fyes]'), 'no dot to closed friends'); os.floor = 2; assert(todo().includes('[data-fyes]'), 'a dot once open');
    os.floor = 2; assert(!W.RIFT_HONORS.isOpen(os), 'no claims at level 3'); os.floor = 3; assert(W.RIFT_HONORS.isOpen(os), 'claims at level 4'); }
  // Telling: a level in the card of the expansion, first; a boss win once, as one card for all it opened. Not for an old save.
  { const o = early(); assert(o.nextOpens().startsWith('下一级开放：') && !o.nextOpens().includes('逛街和好友'));
    o.state.floor = 1; assert(o.nextOpens().startsWith('下一级开放：逛街和好友'), o.nextOpens()); o.state.floor = 3; assert(o.nextOpens().startsWith('下一级开放：踢馆'), o.nextOpens());
    const old = JSON.parse(g.save()); delete old.open; delete old.paced; old.floor = 1; assert(!boot(JSON.stringify(old)).nextOpens().includes('逛街和好友'), 'an old save is told of gifts only'); }
  { const o = early(), asked = []; o.ask(x => { asked.push(x); return Promise.resolve(true); }); win(o, 0, 1);
    const fresh = o.lockIn(true).map(f => f.id); assert.equal(json(fresh), json(['shop', 'sweep']), 'a win opens the workshop and quick win'); o.tellFeatures(); assert.equal(asked.length, 1, 'one card for all of them');
    assert(asked[0].html && String(asked[0].text).includes('新玩法') && String(asked[0].text).includes('加工坊') && String(asked[0].text).includes('速战'), String(asked[0].text)); o.tellFeatures(); assert.equal(asked.length, 1, 'once'); assert.equal(json(o.lockIn(true)), '[]'); }
  { const o = early(), asked = []; o.ask(x => { asked.push(x); return Promise.resolve(true); }); o.state.floor = 2; o.lockIn(true); assert(o.state.open.feats.includes('friends')); o.tellFeatures(); assert.equal(asked.length, 0, 'a level is told by the card of the expansion, not by a boss win card'); }
  // The fold of what is still to come: a line for each closed feature with its condition, and fewer as they open.
  { const o = early(), os = o.state, fold = o.comingFold(); assert(fold.includes('以后还会开放') && fold.includes('data-fold="coming"')); for (const n of ['逛街和好友', '排行和成就', '踢馆', '每周活动', '加工坊', '速战']) assert(fold.includes(n), n);
    assert(fold.includes('扩建到 3 级开放') && fold.includes('再打败 3 位首领开放')); os.floor = 2; assert(!o.comingFold().includes('逛街和好友') && o.comingFold().includes('排行和成就'));
    os.floor = 4; for (let i = 0; i < 3; i++) win(o, i, 1); assert(!/逛街和好友|排行和成就|踢馆|每周活动|加工坊|速战/.test(o.comingFold()) && o.comingFold().includes('夜班鬼手'), 'only staff is left to come'); os.floor = 8; assert.equal(o.comingFold(), '', 'nothing is left to come'); } }

// ---- A new diner (state.paced) opens one system per level, with its gifts, and the lab with the first chef.
{ const F = D.PACED_FEATURES, o = boot(), os = o.state, on = () => [...F, 'friends', 'rank', 'duel'].filter(id => o.featureOpen(id)).join(), at = lv => { os.floor = lv - 1; o.lockIn(); return on(); };
  assert(os.paced > 0); assert.equal(on(), ''); assert.equal(os.dishes.length, 0);
  const asked = []; o.ask(x => { asked.push(x); return Promise.resolve(true); });
  o.catchUp(); assert.equal(asked.length, 0, 'level 1 is not announced'); assert.equal(json(os.urUnlocked), json(D.LEVEL_GIFTS[0])); assert(D.LEVEL_GIFTS[0].every(id => os.menu[id].active && os.menu[id].price > 0), 'on sale');
  for (const [id, n] of Object.entries(D.LEVEL_PACKS[1].items)) assert(os.vault[id] >= n, id);
  for (const id of D.LEVEL_GIFTS[0]) for (const [food, n] of Object.entries(D.UR_RECIPES.find(r => r.id === id).materials)) assert(os.vault[food] >= 10 * n, 'food for ' + id);
  for (const id of ['f_potted_moss']) for (const [m, n] of Object.entries(D.FURNITURE.find(f => f.id === id).craftCost)) assert(os.vault[m] >= n, 'material for the pot');
  const bag = json(os.vault); o.catchUp(); assert.equal(json(os.vault), bag, 'once'); assert(!o.offeredDaily().some(t => t.type === 'cook_dish'));
  assert(o.nextOpens().startsWith('下一级开放：培育工厂'), o.nextOpens()); assert(o.comingFold().includes('培育工厂') && !/探险|踢馆|每周活动|速战/.test(o.comingFold()), 'only the next level is announced');
  assert.equal(at(2), 'farm,kitchen'); assert.equal(at(3), 'farm,kitchen,trip'); assert.equal(at(4), 'farm,kitchen,trip,staff'); assert.equal(o.featureNeed('lab'), '请到第一位厨师后开放');
  os.floor = 1; o.afterExpand(); assert.equal(os.furnitureInv.f_gas_range, 1); assert(String(asked[0].text).includes('培育工厂') && String(asked[0].text).includes('送你开始用'), String(asked[0].text)); assert.equal(os.urUnlocked.length, 5);
  os.floor = 3; const gold = os.gold, corn = os.vault.blue_corn || 0; o.afterExpand(); assert.equal(os.gold, gold + D.LEVEL_PACKS[4].gold); assert.equal(os.adv.gearInv.iron_shovel, 1, 'the pack of a level that was passed'); assert.equal(json(os.levelPacks), '["1","2","3","4"]');
  os.staff.push({ uid: 1, role: 'chef' }); assert(o.featureOpen('lab')); assert.equal(json(o.lockIn(true).map(f => f.id)), '["lab"]'); o.tellFeatures(); assert(String(asked.at(-1).text).includes('菜品实验')); assert.equal(os.vault.blue_corn, corn + 8);
  os.staff = []; assert(o.featureOpen('lab'), 'kept when the chef leaves');
  assert.equal(at(5), 'farm,kitchen,trip,staff,lab,friends,rank'); assert.equal(at(6), 'farm,kitchen,trip,staff,lab,friends,rank,duel'); }
// The step up from the first three levels also takes one small thing; an older diner needs none.
{ const o = boot(), os = o.state, A = o.c.window.RIFT_GAME; for (const [lv, t] of Object.entries(D.LEVEL_TASKS)) { os.floor = lv - 1; assert.equal(A.floorLeft().count, t.count); os.lessons.n[t.count] = t.need; assert.equal(A.floorLeft(), null); }
  const p = early(); p.state.floor = 1; assert.equal(p.c.window.RIFT_GAME.floorLeft(), null); }
// Saves from before: nothing closes, nothing is paced, and they keep the old gifts.
{ const text = fs.readFileSync('tests/saves/v14.13.json', 'utf8'), o = boot(text); assert.equal(o.state.paced, undefined); assert(D.PACED_FEATURES.every(id => o.featureOpen(id)) && o.featureOpen('duel')); const back = boot(o.save()); assert.equal(back.state.paced, undefined, 'after another save');
  assert.equal(D.LEVEL_GIFTS_BEFORE.flat().length, 26); const p = early(), had = p.state.urUnlocked.length; for (let lv = 2; lv <= 23; lv++) { p.state.floor = lv - 1; p.handOutGifts(); } assert.equal(p.state.urUnlocked.length - had, 26); assert.equal(p.state.levelPacks.length, 0);
  const n = boot(boot().save()); assert(n.state.paced > 0, 'a new diner stays paced after a reload'); assert(!n.featureOpen('farm')); }


// The five steps of the dish lab: a new diner starts at the first, a dish or the count of dishes opens the next, and level 5 has all.
// A diner that had the lab before the steps came keeps all of it.
{ const o = boot(), os = o.state, dish = (edibleStars, methods = ['flame']) => ({ edibleStars, methods });
  assert.equal(o.labStep(), 1); assert.equal(o.labLearn(dish(1)), 0); assert.equal(o.labLearn(dish(2)), 2); assert.equal(o.labLearn(dish(2)), 0); assert.equal(o.labLearn(dish(3)), 3);
  assert.equal(o.labLearn(dish(3)), 0, 'step 3 asks for a boiled dish'); assert.equal(o.labLearn(dish(3, ['boil'])), 4); assert.equal(o.labLearn(dish(4)), 5); assert.equal(o.labLearn(dish(5)), 0);
  const slow = boot(); for (let i = 1; i <= 15; i++) slow.labLearn(dish(0)); assert.equal(slow.labStep(), D.LAB_ALL, 'the count opens every step in the end');
  const again = boot(slow.save()); assert.equal(again.labStep(), D.LAB_ALL); assert.equal(boot(boot().save()).labStep(), 1);
  const grown = boot(); grown.state.floor = 4; assert.equal(grown.labStep(), D.LAB_ALL); }
{ const o = boot(fs.readFileSync('tests/saves/v14.13.json', 'utf8')); assert.equal(o.state.labStep, D.LAB_ALL, 'a diner from before');
  const n = boot(), text = JSON.parse(n.save()); delete text.labStep; text.open.feats = ['lab'];
  assert.equal(boot(JSON.stringify(text)).state.labStep, D.LAB_ALL, 'the lab was open before the steps came'); }

console.log('unlocks ok');
