// Run from the game root: node tests/bossgifts.cjs
// What the first win by hand of each boss gives: foods at 简单 and 普通, a title, frame and medal at 困难 and 地狱, the boss's own recipe at 地狱 (nowhere else),
// the pan for all five at 困难. A higher win gives the lower gifts not yet given; practice and quick wins give none; an old save is paid once. Also: the expansion deeds, the loot odds of 普通.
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
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, foodOpen, recipeDrawable, bossWin, giveBossGifts, owedBossGifts, firstGiftLine, floorDeeds, floorReady, ask: f => { ASK.sure = f; }, catchUp: catchUpGifts, normalize: normalizeExplore, mergeOpen, save: () => JSON.stringify(state) };\n})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  require('./saves/older.cjs')(c.game.state, c.game.D);
  return { ...c.game, get state() { return c.game.state; }, c };
}
const g = boot(), { D } = g, W = g.c.window, A = W.RIFT_ADVENTURE, H = W.RIFT_HONORS, B = A.BOSSES;
const win = (o, i, grade) => { (o.state.bestTimes ||= {})[A.bossKey(B[i].key, grade)] = 60; };
const have = (o, id) => o.state.vault[id] || 0;

// ---- The table: five bosses, each with 3 foods at 简单 and at 普通 that exist and are in the level table, and a recipe that is in no level table.
const BOSS_RECIPE = { boss: 'ur_19', boss2: 'ur_32', boss3: 'ur_07', boss4: 'ur_08', boss5: 'ur_14' };
assert.equal(json(Object.keys(D.BOSS_GIFTS)), json(B.map(b => b.key)));
for (const b of B) { const t = D.BOSS_GIFTS[b.key]; assert.equal(t.recipe, BOSS_RECIPE[b.key]); assert.equal(t.foods.length, 2);
  for (const list of t.foods) { assert.equal(list.length, 3); for (const id of list) assert(D.ITEMS[id] && D.OPEN_FOODS[id], id); }
  assert(!D.OPEN_RECIPES[t.recipe] && !g.recipeDrawable(t.recipe), 'the recipe is in no level table and never drawn'); }
assert.equal(json(D.BOSS_GIFTS.boss.foods[0]), '["m_ox_tripe","p_flame_chili","steel_turtle"]'); assert.equal(json(D.BOSS_GIFTS.boss5.foods[1]), '["z_pure_broth","z_red_wine","z_miso_paste"]');
assert(!D.LEVEL_GIFTS.flat().some(x => Object.values(BOSS_RECIPE).includes(x)), 'no level gives a boss recipe');
// The five recipes: tier VI, and the new rules.
{ const r = id => D.UR_RECIPES.find(x => x.id === id), same = id => [r(id).steps, r(id).reqLevel];
  assert.deepEqual([same('ur_19'), same('ur_20'), same('ur_07'), same('ur_31')], [[6, 3], [5, 2], [6, 3], [4, 2]]);
  assert.equal(r('ur_08').materials.m_boar_cheek, 1);
  assert.deepEqual([r('ur_14').steps, r('ur_14').edibleStars, r('ur_14').darkStars, r('ur_14').materials.z_ember_salt], [7, 5, 0, 1]);
  assert.deepEqual([r('ur_32').edibleStars, r('ur_32').darkStars, r('ur_32').materials.s_octopus_ring, r('ur_32').materials.s_leviathan_fin, r('ur_32').name], [5, 0, 1, undefined, '渊海章鱼辣味翅汤']);
  for (const id of Object.values(BOSS_RECIPE)) assert.equal(r(id).tier, 5); }

// ---- 简单 and 普通: three foods, open for good, two pieces of each; once.
{ const o = boot(), s = o.state; win(o, 0, 0); const html = o.bossWin('boss', 0);
  for (const id of D.BOSS_GIFTS.boss.foods[0]) { assert(s.open.foods.includes(id) && o.foodOpen(id), id); assert.equal(have(o, id), 2); assert(s.discoveredItems.includes(id)); }
  assert(D.BOSS_GIFTS.boss.foods[1].every(id => have(o, id) === 0), 'normal gives nothing at easy'); assert(html.includes('first-gifts') && html.includes('新食材'), 'the result page shows them');
  assert.equal(o.bossWin('boss', 0), '', 'a second win gives nothing'); assert(D.BOSS_GIFTS.boss.foods[0].every(id => have(o, id) === 2));
  win(o, 0, 1); o.bossWin('boss', 1); assert(D.BOSS_GIFTS.boss.foods[1].every(id => have(o, id) === 2)); assert.equal(o.bossWin('boss', 1), '');
  assert.equal(json(s.open.taken), '["boss_d1","boss_d2"]'); assert(!s.urUnlocked.includes('ur_19'), 'no recipe below hell'); }
// A win at a higher difficulty gives the lower ones not yet given. Hell gives the recipe, once.
{ const o = boot(), s = o.state; s.floor = D.FEATURE_BEFORE.rank - 1; win(o, 1, 3); const html = o.bossWin('boss2', 3);
  for (const list of D.BOSS_GIFTS.boss2.foods) for (const id of list) assert.equal(have(o, id), 2, id);
  assert(s.urUnlocked.includes('ur_32') && s.dishes.some(d => d.id === 'ur_32'), 'the recipe of the boss'); assert.equal(json(s.open.taken), '["boss2_d1","boss2_d2","boss2_d3","boss2_d4"]');
  assert(html.includes('首领招牌菜') && html.includes('称号、头像框和勋章') && html.includes('退潮者') && html.includes('深渊食客'), 'recipe, hard and hell marks are shown');
  const mark = id => H.look(s, W.RIFT_GAME?.codexBook?.(true) || { got: 0, total: 1 }).find(m => m.id === id);
  assert(mark('boss2_h').ready && mark('boss2_x').ready && !mark('boss3_h').ready, 'the marks of this boss are ready to claim; the others are not');
  assert(H.medals.some(m => m.id === 'boss2_x') && H.frames.some(m => m.frame === 'boss2_h'));
  assert.equal(o.bossWin('boss2', 3), ''); assert.equal(s.urUnlocked.filter(id => id === 'ur_32').length, 1); }
// A recipe the player knows already gives nothing, and no second dish.
{ const o = boot(), s = o.state; s.urUnlocked.push('ur_14'); win(o, 4, 3); const had = s.dishes.length; const html = o.bossWin('boss5', 3); assert.equal(s.dishes.length, had); assert(!html.includes('送你的菜谱')); }
// The recipe is learnable by the boss only.
{ const o = boot(); let seed = 5; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  for (let i = 0; i < 20000; i++) { const r = D.drawRecipe([], 1, rnd, () => true); assert(!Object.values(BOSS_RECIPE).includes(r.id), r.id); } }

// ---- A save that lost the pan (it could be taken apart up to v14.18) gets one back once, with a letter in the game mail. No account is asked for.
{ const old = boot(); old.state.rares.push('star_pan'); const back = boot(old.save()), mail = o => (o.state.social?.mail || []).filter(m => m.id === 'pan-back');
  assert.equal(back.state.adv.gearInv.star_pan, 1, 'one pan back'); assert.equal(mail(back).length, 1); assert.equal(mail(back)[0].tab, 'official');
  const again = boot(back.save()); assert.equal(again.state.adv.gearInv.star_pan, 1); assert.equal(mail(again).length, 1, 'once');
  delete again.state.adv.gearInv.star_pan; assert(!boot(again.save()).state.adv.gearInv.star_pan, 'only once'); }
for (const where of [a => { a.gearInv.star_pan = 1; }, a => { a.equip.handR = 'star_pan'; }]) { const o = boot(); o.state.rares.push('star_pan'); where(o.state.adv); const b = boot(o.save()); assert.equal((b.state.adv.gearInv.star_pan || 0) + (b.state.adv.equip.handR === 'star_pan' ? 1 : 0), 1); assert(!(b.state.social?.mail || []).some(m => m.id === 'pan-back'), 'whoever has it gets no letter'); }
{ const o = boot(); assert(!boot(o.save()).state.adv.gearInv.star_pan, 'never earned, never given'); }

// ---- The pan: all five at 困难 or above, surely, once.
{ const o = boot(), s = o.state; for (let i = 0; i < 4; i++) { win(o, i, 2); assert(!o.bossWin(B[i].key, 2).includes('奇珍'), 'not before the fifth'); } assert(!s.rares.includes('star_pan'));
  win(o, 4, 3); assert(o.bossWin('boss5', 3).includes(D.EQUIP_ITEMS.star_pan.name)); assert.equal(s.rares.filter(id => id === 'star_pan').length, 1); assert(s.adv.locked.includes('star_pan'));
  assert.equal(o.bossWin('boss5', 3), ''); win(o, 0, 3); o.bossWin('boss', 3); assert.equal(s.rares.filter(id => id === 'star_pan').length, 1, 'nothing twice'); }
{ const o = boot(), s = o.state; s.rares.push('star_pan'); for (let i = 0; i < 5; i++) win(o, i, 2); const html = o.bossWin('boss', 2); assert(!html.includes(D.EQUIP_ITEMS.star_pan.name), 'whoever has the pan gets nothing twice'); }

// ---- Practice and quick wins give none: the gifts are called from the won branch of a fight by hand only.
{ const src = fs.readFileSync('adventure.js', 'utf8'), at = [...src.matchAll(/api\.bossWon/g)].map(m => m.index);
  assert.equal(at.length, 1); const fight = src.indexOf('function fight(x, y, foe'), practice = src.indexOf('if (practice) {', fight), end = src.indexOf('return;', practice), sweep = src.indexOf('function sweep(runs');
  assert(at[0] > end && at[0] < sweep, 'after the practice branch has returned, and not in the quick win'); }

// ---- An old save (`all`) with wins is paid once, in one message together with the recipes of its levels.
{ const old = JSON.parse(g.save()); delete old.open; delete old.paced; old.floor = 5; old.bestTimes = { boss_d4: 60, boss2_d3: 61, boss3_d1: 62, boss4_d1: 63, boss5_d3: 64 };
  const o = boot(JSON.stringify(old)), s = o.state, asked = [], had = s.urUnlocked.length; assert.equal(s.open.all, true);
  o.ask(x => { asked.push(x); return Promise.resolve(true); });
  o.catchUp(); assert.equal(asked.length, 1, 'one message'); const text = String(asked[0].text);
  assert(text.includes('首领招牌菜') && text.includes('新食材') && text.includes('称号、头像框和勋章'), text); assert(s.urUnlocked.includes('ur_19') && !s.urUnlocked.includes('ur_32'), 'hell only at boss one');
  assert.equal(s.urUnlocked.length - had, 10 + 1, 'the gifts of the levels and one boss recipe');
  assert(D.BOSS_GIFTS.boss2.foods.flat().every(id => have(o, id) === 2) && D.BOSS_GIFTS.boss3.foods[0].every(id => have(o, id) === 2) && D.BOSS_GIFTS.boss3.foods[1].every(id => have(o, id) === 0));
  assert(!s.rares.includes('star_pan'), 'boss three and four are beaten at easy only');
  const bag = json(s.vault); o.catchUp(); assert.equal(asked.length, 1, 'once'); assert.equal(json(s.vault), bag); }
{ const old = JSON.parse(g.save()); delete old.open; delete old.paced; old.guide.done = true; old.bestTimes = Object.fromEntries(B.map(b => [A.bossKey(b.key, 2), 60])); old.urUnlocked = [...old.urUnlocked, 'ur_19'];
  const o = boot(JSON.stringify(old)), s = o.state, asked = []; o.ask(x => { asked.push(x); return Promise.resolve(true); }); const dishes = s.dishes.length;
  o.catchUp(); assert.equal(asked.length, 1); assert(s.rares.includes('star_pan'), 'five at hard: the pan'); assert(String(asked[0].text).includes('奇珍')); assert.equal(s.dishes.length, dishes, 'nothing for a recipe it knows'); }
// A save without wins hears nothing; saves merge the list of what was given.
{ const o = boot(); const asked = []; o.ask(x => { asked.push(x); return Promise.resolve(true); }); o.catchUp(); assert.equal(asked.length, 0);
  assert.equal(json(o.mergeOpen({ all: false, foods: [], gifts: [], taken: ['boss_d1'] }, { all: false, foods: [], gifts: [], taken: ['boss_d1', 'boss2_d2'] }).taken), '["boss_d1","boss2_d2"]');
  const n = o.normalize({ ...JSON.parse(o.save()), open: { all: false, foods: [], gifts: [], taken: ['boss_d1', 'x', 'boss9_d9', 'boss_d1'] } }).open; assert.equal(json(n.taken), '["boss_d1"]'); }
// What was learned before and changed keeps its menu price at or below the new top.
{ const o = boot(), saved = JSON.parse(o.save());
  for (const id of ['ur_14', 'ur_32', 'ur_08', 'ur_19', 'ur_20', 'ur_07', 'ur_31']) { const r = D.UR_RECIPES.find(x => x.id === id), top = D.getDishMaxPrice({ ...r, isUR: true });
    saved.urUnlocked.push(id); saved.dishes.unshift({ id, name: r.name, isUR: true, tier: 5, steps: 1, reqLevel: 1, utensils: [], materials: { rotten_beef: 1 }, vesselId: r.vesselId, vesselName: r.vesselName, isLiquid: false, edibleStars: 4, darkStars: 2 });
    (saved.menu ||= {})[id] = { active: true, price: top * 3 }; }
  const n = o.normalize(saved); for (const id of ['ur_14', 'ur_32', 'ur_08', 'ur_19', 'ur_20', 'ur_07', 'ur_31']) { const dish = n.dishes.find(d => d.id === id); assert(n.menu[id].price <= D.getDishMaxPrice(dish), id + ' price above its top'); assert.equal(dish.steps, D.UR_RECIPES.find(x => x.id === id).steps); } }

// ---- Expansion deeds: any boss, a number of them, at a difficulty or higher.
{ const o = boot(), s = o.state, text = f => o.floorDeeds(D.FLOORS[f]).map(x => x[0]), ok = f => o.floorDeeds(D.FLOORS[f]).find(x => /首领/.test(x[0]))[1];
  assert.deepEqual([8, 10, 12].map(i => json(D.FLOORS[i].deed)), ['{"bosses":1,"grade":0,"farm":3}', '{"bosses":1,"grade":1,"farm":4}', '{"bosses":3,"grade":1,"farm":5}'], 'level 9, 11 and 13; the factory halves stay 3, 4, 5');
  assert(text(8).includes('打败任意一位首领（简单）') && text(10).includes('打败任意一位首领（普通）') && text(12).includes('打败任意 3 位首领（普通）（现有 0）'));
  assert(!ok(8)); win(o, 3, 0); assert(ok(8), 'any boss at easy'); assert(!ok(10), 'easy is not normal'); win(o, 2, 1); assert(ok(10)); assert(text(12).join().includes('（现有 1）'), text(12).join()); assert(!ok(12));
  win(o, 0, 2); assert(!ok(12), 'two'); assert(text(12).join().includes('（现有 2）')); win(o, 4, 3); assert(ok(12), 'hard and hell count for normal');
  s.gold = 1e12; s.floor = 7; s.farmLv = 1; for (const [k] of Object.entries(s.bestTimes)) delete s.bestTimes[k]; assert(!o.floorReady(D.FLOORS[8])); win(o, 1, 0); assert(o.floorReady(D.FLOORS[8])); }

// ---- Loot: 普通 also drops a little of tier V; nothing under VI is found only at hard or hell; the worth of a win rises by 5 % at most.
{ const G = A.GRADES, V = D.getItemBasePrice, IDS = Object.keys(D.ITEMS).filter(id => !id.endsWith('__up')), avg = a => a.reduce((n, v) => n + v, 0) / a.length;
  const tierWorth = (t, cats) => { const all = IDS.filter(id => D.ITEMS[id].tier === t), fit = all.filter(id => cats.includes(D.ITEMS[id].cat)); return avg((fit.length ? fit : all).map(V)); };
  const worth = (loot, cats) => loot.reduce((n, p, t) => n + p / 100 * tierWorth(t, cats), 0), FOOD = ['meat', 'sea', 'plant', 'season'];
  assert.equal(json(G[1].loot), '[0,10,52,36,2]'); assert.equal(G[1].loot.reduce((n, p) => n + p, 0), 100);
  for (const cats of [FOOD, ['meat'], ['sea'], ['plant'], ['season']]) { const rise = worth(G[1].loot, cats) / worth([0, 10, 50, 40], cats); assert(rise > 1 && rise <= 1.05, cats + ' ' + rise); }
  for (let t = 0; t <= 4; t++) if (G[2].loot[t] > 0 || G[3].loot[t] > 0) assert(G[0].loot[t] > 0 || G[1].loot[t] > 0, 'tier ' + (t + 1) + ' is found at easy or normal'); }

console.log('bossgifts ok');
