// Run from the game root: node tests/farm.cjs
// The factory is the slow and certain way to every material: a player who never explores, fights or buys can still fill the codex.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
// The factory scrolls, but never bounces off its own floor; behind the land lies the greenhouse.
{ const world = fs.readFileSync('styles.css', 'utf8').match(/\.farm-world \{([^}]+)\}/)[1]; assert(/overflow-y:auto/.test(world) && /overscroll-behavior:none/.test(world) && /greenhouse\.webp/.test(world)); }
const noop = () => {}; let now = 1.8e12;
function boot(saved) {
  const els = {}, db = saved ? { rift_bistro_v7: saved } : {};
  const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, getBoundingClientRect: () => ({ top: 0 }), addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
  let seed = 7; c.dice = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  vm.runInContext('Date.now = () => wall(); Math.random = () => dice()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, mode: setMainMode, needs: growNeeds, work: workPlot, openPlot, collect: collectAll, make: workMaker, upgrade: upgradeFarm, hall: buildHall, hire: hireHelper, robot: setRobot, stop: stopBatch, openMaker, ask: f => { ASK.sure = f; }, robots: stepRobots, minute: farmMinute, swapDay: refreshSwaps, swap: doSwap, swapAll, reroll: changeSwap, open: startOrder, sheet: () => ({ at: farmOpen, pick: farmPick, times: farmTimes }), orders: () => { farmOpen = "orders"; orderTab = "swap"; drawFarm(); }, rest: () => { farmOpen = "orders"; orderTab = "rest"; drawFarm(); }, lose: loseOrder, tables: tableCount, plots: plotTotal, normalize: normalizeExplore };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  c.game.state.open.all = true;   // the factory tests use foods of every tier; what a level opens is tested in unlocks.cjs
  return { ...c.game, get state() { return c.game.state; }, get };
}
const J = x => JSON.parse(JSON.stringify(x));
const probe = boot(), { D } = probe, ALL = Object.keys(D.ITEMS), F = D.FARM;

const FOOD = ALL.filter(id => D.growPlan(id)), REST = ALL.filter(id => !D.growPlan(id)), it = id => D.ITEMS[id], has = (s, o) => Object.entries(o).every(([id, n]) => (s.vault[id] || 0) >= n);

// All food is grown; dirty seasonings too, parts come from swap orders. Better food takes longer and needs a better factory.
for (const id of FOOD) { const p = D.growPlan(id); assert(p.count > p.seed, id + ' pays back its sample'); assert(p.lv <= F.levels.length, id); }
assert.deepEqual(REST, ALL.filter(id => it(id).cat === 'junk'));
// Finds grow with the stage, for everything but vessels, and a batch follows the factory's level. A batch planted before that keeps its number (p.n).
assert.deepEqual(J(D.YIELD), [2, 2, 3, 8, 10]);
assert.deepEqual(J(D.FOUND), [2, 2, 8, 10, 10]);                  // a cruise's own table: the factory keeps YIELD
for (let lv = 1; lv < 5; lv++) assert(D.pieces('rotten_beef', lv + 1) >= D.pieces('rotten_beef', lv));
assert.equal(D.pieces(ALL.find(id => D.yieldOf(id, 10) === 1), 5), 1, 'vessels stay single');
// With so many finds, selling them to a trader must stay far below what they are worth on a plate (a dish sells for at least 1.1 times its food).
for (const m of D.MERCHANT_TYPES) assert(Math.max(m.buySpecialty, m.buyOther) <= .5, m.id + ' pays too much');
// Swap orders have parts to give at every factory level.
for (let lv = 1; lv <= F.levels.length; lv++) assert(REST.filter(id => Math.max(1, it(id).tier) <= lv).length > 20, 'swaps at Lv.' + lv);
for (let t = 1; t < F.byTier.length; t++) { const a = F.byTier[t - 1], b = F.byTier[t]; assert(b.minutes > a.minutes && b.count <= a.count && b.feed >= a.feed && b.lv >= a.lv, 'tier ' + t); }
assert.equal(D.growPlan('rotten_beef__up'), null, 'evolved finds come from scanning only');
// The workshop makes everything above blue from food one tier below, so its first sample never needs a rift.
assert.deepEqual(J(FOOD.filter(id => it(id).tier > F.startTier).sort()), Object.keys(D.FARM_RECIPES).sort());
for (const [id, [main, extra]] of Object.entries(D.FARM_RECIPES)) {
  assert(D.growPlan(main) && D.growPlan(extra) && main !== extra, id); assert.equal(it(main).tier, it(id).tier - 1, id); assert.equal(it(main).cat, it(id).cat, id); assert(it(extra).tier < it(id).tier, id);
}
// Whatever costs parts takes parts a swap order can bring.
for (const x of [...F.levels, ...F.halls, ...F.helper.hire]) for (const id in x.cost) assert(REST.includes(id) && it(id).tier <= 3, id);
// Nothing in the building materials is only for looks: each one is asked for somewhere, vessels too.
{ const asked = new Set([...F.levels, ...F.halls, ...F.helper.hire, ...D.UTENSILS].flatMap(x => Object.keys(x.cost)).concat(D.FLOORS.flatMap(f => Object.keys(f.parts || {})), D.FURNITURE.flatMap(f => Object.keys(f.craftCost || {})), Object.values(D.EQUIP_ITEMS).filter(e => !e.rare).flatMap(e => Object.keys(e.craftCost.items))));
  assert.deepEqual(Object.keys(D.ITEMS).filter(id => it(id).cat === 'junk' && !asked.has(id)), []); }
// The six finds of the best collection recipes turn up as often as before the fine materials shared their tiers (v13.63: one food of each kind in V and VI).
{ const odds = { 1: [.2, 0], 2: [.95, .05], 3: [2.7, .3], 4: [5, 1], 5: [15, 4] }, cats = ['meat', 'sea', 'plant', 'season', 'junk'];
  for (const [lv, was] of Object.entries(odds)) [4, 5].forEach((t, k) => { const ids = Object.keys(D.ITEMS).filter(id => it(id).tier === t && !id.endsWith('__up')); let now = 0;
    for (const c of cats) { const list = D.drawList(ids, [c]); now += list.filter(id => ['ember_heart', 'sunfin', 'lava_cap', 'rift_steak', 'nebula_eel', 'moon_bloom'].includes(id)).length / list.length / 5; }
    if (was[k]) assert(now * D.EXPLORE_LEVELS[lv - 1].probs[t] > was[k] * .95, `level ${lv}, tier ${t}: ${(now * D.EXPLORE_LEVELS[lv - 1].probs[t]).toFixed(3)} was ${was[k]}`); }); }

// Starters.
{ const g = boot(), s = g.state; g.mode('farm'); s.farmLv = 5; s.dishes = []; s.swaps.list = []; s.discoveredItems = ['rotten_beef'];
  s.vault = { rotten_beef: 2, mutant_rat: 9 };
  assert.deepEqual(J(g.needs('rotten_beef')), { block: '', seed: 0, parents: {}, feed: { mutant_rat: 1 } }, 'a known grey food needs feed only');
  assert.deepEqual(J(g.needs('jerky_beef')).parents, { mutant_rat: 3 }, 'an unseen cyan food starts from three grey ones');
  assert(g.needs('monster_loin').block, 'blue does not start from grey'); assert(g.needs('glow_shrimp').block, 'nor from another kind');
  s.vault = { mutant_rat: 3 }; assert(g.needs('jerky_beef').block, 'one piece is never used twice'); s.vault.mutant_rat = 4; assert.equal(g.needs('jerky_beef').block, '');
  s.vault = { mutant_rat: 9, pure_wagyu: 9 }; assert(g.needs('ember_heart').block, 'red starts from a sample only');
  s.vault.ember_heart = 1; assert.deepEqual(J(g.needs('ember_heart')), { block: '', seed: 1, parents: {}, feed: { mutant_rat: 6 } });
  g.work(1, 'ember_heart'); assert.equal(s.vault.mutant_rat, 3); assert.equal(s.farm[1].end - now, 90 * 60000);
  assert.match(g.get('farmPlots').innerHTML, /1:30:00/); now += 241 * 60000; g.work(1, 'collect'); assert.equal(s.vault.ember_heart, 30, 'a level 5 factory brings ten times the pieces for the same sample');
  // Food of the menu is not used as a starter.
  s.vault = { jerky_beef: 9, mutant_rat: 9 }; assert.equal(g.needs('monster_loin').block, '');
  s.dishes = [{ id: 1, name: 'd', steps: 1, reqLevel: 1, edibleStars: 1, darkStars: 0, materials: { jerky_beef: 1 } }]; s.menu = { 1: { active: true, price: 9 } }; assert(g.needs('monster_loin').block); s.dishes = [];
  // Several batches in one go: grey and cyan only, the same feed and time per batch.
  s.vault = { mutant_rat: 20, monster_loin: 5 }; g.work(1, 'rotten_beef', 10); assert.equal(s.vault.mutant_rat, 10); assert.equal(s.farm[1].end - now, 100 * 60000);
  now += 101 * 60000; g.work(1, 'collect'); assert.equal(s.vault.rotten_beef, 600); 
  // The factory level opens better tiers, and every batch of them takes its own sample (or its own parents).
  const tried = (id, times) => { s.farm[1] = { id: 'blue_corn', end: 0 }; g.work(1, id, times); return s.farm[1].end > 0; };
  const one = { 0: 'rotten_beef', 1: 'jerky_beef', 2: 'monster_loin', 3: 'pure_wagyu', 4: 'ember_heart', 5: 'rift_steak' }, open = { 1: -1, 2: 1, 3: 2, 4: 3, 5: 5 };
  for (const [lv, top] of Object.entries(open)) for (const [tier, id] of Object.entries(one)) {
    s.farmLv = Number(lv); s.vault = { mutant_rat: 500, [id]: 50 }; s.discoveredItems.push(id); assert.equal(it(id).tier, Number(tier));
    assert.equal(tried(id, 10), tier <= top, `ten batches of tier ${tier} at Lv.${lv}`);
    if (tier <= top) assert.equal(s.vault[id], D.growPlan(id).seed ? 40 : 50);
  }
  s.vault = { mutant_rat: 500, pure_wagyu: 4 }; assert.match(g.needs('pure_wagyu', 5).block, /样本不够，需要 5 份/); assert(!tried('pure_wagyu', 5)); assert(tried('pure_wagyu', 1)); assert.equal(s.vault.pure_wagyu, 3);
  s.vault = { mutant_rat: 500, jerky_beef: 15 }; assert.deepEqual(J(g.needs('monster_loin', 5).parents), { jerky_beef: 15 }); assert(g.needs('monster_loin', 10).block);
  s.vault = { mutant_rat: 500, pure_wagyu: 6 }; s.farm = [{ id: 'blue_corn', end: 0 }]; g.open('pure_wagyu', 99); assert.equal(g.sheet().times, 5, 'an order picks no more batches than there are samples for'); assert.match(g.get('farmActions').innerHTML, /样本 ×5/, 'the picked row shows the whole price');
}

// The quick crops: 15 seconds at every level, known from the start, one piece, two plots at a time, no batches and no robots.
{ const g = boot(), s = g.state, get = g.get, q = F.quick; g.mode('farm'); s.dishes = []; s.swaps.list = []; s.vault = {}; s.discoveredItems = [];
  for (const id of q.ids) { assert.equal(it(id).tier, 0); const p = D.growPlan(id); assert(p.quick && p.count === 1 && !p.feed && !p.seed); }
  for (const lv of [1, 5]) { s.farmLv = lv; s.farm = Array.from({ length: 4 }, () => ({ id: 'blue_corn', end: 0 })); g.work(0, q.ids[0]); assert.equal(s.farm[0].end - now, 15000);
    g.work(1, q.ids[0], 5); assert(!s.farm[1].end, 'one batch at a time'); g.work(1, q.ids[1]); assert(s.farm[1].end); g.work(2, q.ids[2]); assert(!s.farm[2].end, 'two plots at a time'); assert.match(get('toast').textContent, /最多种 2 槽/); }
  now += 15001; g.work(0, 'collect'); assert.equal(s.vault[q.ids[0]], 1); g.work(2, q.ids[2]); assert(s.farm[2].end);
  s.farmHelpers = 4; g.robot(2, true); assert(!s.farm[2].auto, 'never by robots');
  s.farm = Array.from({ length: 4 }, () => ({ id: 'blue_corn', end: 0 })); g.openPlot(0); get('farmTab-' + it(q.ids[0]).cat).onclick(); get('grow-' + q.ids[0]).onclick(); assert.match(get('farmActions').innerHTML, /15 秒/); assert.match(get('farmActions').innerHTML, /最多种 2 槽/); assert(!get('farmActions').innerHTML.includes('可以一次连种多批')); }

// Several empty plots in one go: every plot pays its own way, robots keep theirs, and the sheet says how many plots the warehouse can fill.
{ const g = boot(), s = g.state, get = g.get, empty = () => ({ id: 'blue_corn', end: 0 }), busy = () => ({ id: 'blue_corn', end: now + 1e9, n: 1, ms: 1e9 }); g.mode('farm');
  const html = () => get('farmActions').innerHTML, dead = id => new RegExp(`id="${id}"[^>]*disabled`).test(html()), pick = id => { get('farmTab-' + it(id).cat).onclick(); get('grow-' + id).onclick(); }, planted = id => s.farm.flatMap((p, i) => p.end && p.id === id ? [i] : []);
  s.farmLv = 5; s.dishes = []; s.swaps.list = []; s.discoveredItems = ['rotten_beef', 'pure_wagyu', 'monster_loin'];
  s.farm = [empty(), busy(), empty(), { ...empty(), auto: true, own: 'blue_corn' }, empty()]; s.vault = { mutant_rat: 25, pure_wagyu: 2 };
  g.openPlot(2); assert.match(html(), /共 3 个/); assert(!/id="slots-4"/.test(html()), 'a plot of the robots is not offered');
  get('slots-3').onclick(); pick('rotten_beef'); assert.match(html(), /播种|培养/); assert.match(html(), /3 槽 · [^<]*×180 ·/);
  get('size-10').onclick(); assert.match(html(), /养料只够 2 槽/); assert(dead('slots-3') && !dead('slots-2')); assert.match(html(), /每槽 10 批/); assert.match(html(), /2 槽 · [^<]*×1200 ·/);
  get('size-5').onclick(); assert.match(html(), /3 槽 · [^<]*×900 ·/, 'the wish comes back when there is enough');
  get('farmGo').onclick(); assert.deepEqual(planted('rotten_beef'), [0, 2, 4]); assert.equal(s.vault.mutant_rat, 10); assert(s.farm[3].auto && !s.farm[3].end);
  for (const i of [0, 2, 4]) assert.equal(s.farm[i].end, s.farm[0].end, 'side by side, not one after another');
  // Samples: two for three plots. A gold food has no other start.
  s.farm = [empty(), empty(), empty()]; s.vault.mutant_rat = 90; g.openPlot(0); pick('pure_wagyu'); assert.match(html(), /样本只够 2 槽/); assert(dead('slots-3'));
  get('slots-2').onclick(); assert.match(html(), /样本 ×2/, 'the picked row shows the price of all plots');
  s.vault.pure_wagyu = 1; get('farmGo').onclick(); assert.deepEqual(planted('pure_wagyu'), [], 'nothing is planted when the warehouse has changed'); assert.match(html(), /样本 ×1/);
  // Blue: the sample first, then starters of its kind, the way the plots are really planted.
  s.vault = { mutant_rat: 90, monster_loin: 1, jerky_beef: 4 }; g.openPlot(0); pick('monster_loin'); assert.match(html(), /种源只够 2 槽/); get('slots-2').onclick(); get('farmGo').onclick();
  assert.deepEqual(planted('monster_loin'), [0, 1]); assert.equal(s.vault.monster_loin, 0); assert.equal(s.vault.jerky_beef, 1);
  // Repairing a plot may plant the empty ones too; the wire is paid once.
  s.farm = [empty(), busy(), empty()]; s.vault = { mutant_rat: 9, scrap_wire: 5 }; g.openPlot(3); get('slots-3').onclick(); pick('rotten_beef'); get('farmGo').onclick();
  assert.deepEqual(planted('rotten_beef'), [0, 2, 3]); assert.equal(s.vault.scrap_wire, 3);
  s.farm = [empty(), busy()]; g.openPlot(0); assert(!html().includes('slots-'), 'one empty plot has nothing to choose');
  // Eighteen plots: a key for the most there can be.
  s.farmHalls = F.halls.length; s.farm = Array.from({ length: g.plots() }, empty); s.vault = { mutant_rat: 12 }; g.openPlot(5); pick('rotten_beef'); assert.match(html(), /最多 12</); get('slots-12').offsetLeft = 0; get('slotsMost').onclick(); get('farmGo').onclick();
  assert.equal(planted('rotten_beef').length, 12); assert.equal(s.vault.mutant_rat, 0); assert(planted('rotten_beef').includes(5));
}

// The basket collects every ripe plot and machine, and nothing else.
{ const g = boot(), s = g.state, get = g.get; s.farmHalls = 1; s.farm = [{ id: 'blue_corn', end: now - 1, n: 6, ms: 1 }, { id: 'blue_corn', end: now + 1e6, n: 6, ms: 1e6 }, { id: 'rotten_beef', end: now - 1, n: 5, ms: 1, auto: true, own: 'rotten_beef' }, { id: 'blue_corn', end: 0 }];
  s.makers = [{ id: 'pure_wagyu', end: now - 1, n: 2, ms: 1 }, { id: 'pure_wagyu', end: now + 1e6, n: 2, ms: 1e6 }]; s.vault = {}; s.farmOrder = { need: { blue_corn: 4 }, got: {} };
  g.mode('farm'); assert.equal(get('collectBadge').textContent, 3); assert(!get('farmCollect').disabled);
  get('farmCollect').onclick(); assert.deepEqual(J(s.vault), { blue_corn: 6, rotten_beef: 5, pure_wagyu: 2 }); assert.equal(s.farmOrder.got.blue_corn, 4, 'the order gets its share');
  assert.deepEqual(s.farm.map(p => p.end > 0), [false, true, false, false]); assert(s.farm[2].auto && s.farm[2].own); assert.deepEqual(s.makers.map(m => m.end > 0), [false, true]);
  assert(get('farmCollect').disabled && get('collectBadge').hidden); get('farmCollect').onclick(); assert.equal(s.vault.blue_corn, 6, 'a second tap gives nothing');
}

// The diner's order can be sorted by what is missing most, by dish and by rarity.
{ const g = boot(), s = g.state, get = g.get; g.mode('farm'); const dish = (id, name, materials) => ({ id, name, steps: 1, reqLevel: 1, edibleStars: 1, darkStars: 0, materials });
  s.dishes = [dish(1, '甲', { rotten_beef: 1, pure_wagyu: 1 }), dish(2, '乙', { rotten_beef: 1, monster_loin: 1 }), dish(3, '丙', { neon_eel: 1 })]; s.menu = { 1: { active: true, price: 9 }, 2: { active: true, price: 9 } }; s.vault = {};
  s.farmOrder = { need: { pure_wagyu: 2, rotten_beef: 9, monster_loin: 5, neon_eel: 30, blue_corn: 40 }, got: { blue_corn: 40 } };
  g.rest(); const rows = () => [...get('farmActions').innerHTML.matchAll(/order-dish">([^<]+)<|order-row.*?<b><span class="rarity[^>]*>[^<]*<\/span> ([^<]+)</g)].map(m => m[1] || m[2]), n = id => it(id).name;
  assert.deepEqual(rows(), ['neon_eel', 'rotten_beef', 'monster_loin', 'pure_wagyu', 'blue_corn'].map(n));
  get('orderSort-tier').onclick(); assert.deepEqual(rows(), ['pure_wagyu', 'monster_loin', 'neon_eel', 'rotten_beef', 'blue_corn'].map(n), 'what has arrived stays last');
  get('orderSort-dish').onclick(); assert.deepEqual(rows(), ['乙', n('rotten_beef'), n('monster_loin'), '甲', n('rotten_beef'), n('pure_wagyu'), '已不在菜单上', n('neon_eel'), n('blue_corn')]);
  assert.match(get('farmActions').innerHTML, /2 道菜共用/);
  s.farm = [{ id: 'blue_corn', end: 0 }]; s.farmLv = 2; s.vault = { mutant_rat: 90 }; s.discoveredItems.push('rotten_beef'); get('order-1-rotten_beef').onclick(); assert.deepEqual(J(g.sheet()), { at: 0, pick: 'rotten_beef', times: 1 }, 'the second mention of a shared food works too');
  s.farmOrder = null; g.rest(); assert(!get('farmActions').innerHTML.includes('orderSort-'), 'nothing to sort without an order');
}

// Too little feed for a swap order: its key leads to a free plot with a crop that is feed once harvested. A food of the diner's list opens the same way, with enough batches and the reason when it cannot start.
{ const g = boot(), s = g.state, get = g.get; g.mode('farm'); s.farmLv = 2; s.dishes = []; s.discoveredItems = ['rotten_beef'];
  s.vault = { rotten_beef: 2, mutant_rat: 50 }; s.farm = [{ id: 'blue_corn', end: now + 1e6 }, { id: 'blue_corn', end: 0, auto: true }, { id: 'blue_corn', end: 0 }];
  s.swaps.list = [{ feed: 100, get: { scrap_wire: 5 } }, { feed: 200, get: { scrap_wire: 5 }, done: true }, { feed: 52, get: { scrap_wire: 5 } }];
  g.orders(); const html = get('farmActions').innerHTML; assert.match(html, /<button class="farm-go short" id="ask-0"/); assert(!/id="ask-[12]"/.test(html), 'only where feed is short'); assert.match(html, /52\/100/); assert(!/id="swap-0"/.test(html), 'the key to plant stands where the swap key was'); assert(!/id="swap-2"[^>]*disabled/.test(html));
  get('ask-0').onclick(); assert.deepEqual(J(g.sheet()), { at: 2, pick: 'blue_corn', times: 5 }, 'past the busy and the robot plot; 48 missing takes 5 batches of 12');
  s.farm[2] = { id: 'blue_corn', end: now + 1e6 }; g.orders(); get('ask-0').onclick(); assert.equal(g.sheet().at, 'orders', 'no free plot: the orders stay open'); assert.match(get('toast').textContent, /没有空地/);
  s.farm[2] = { id: 'blue_corn', end: 0 }; g.open('monster_loin', 3); assert.deepEqual(J(g.sheet()), { at: 2, pick: 'monster_loin', times: 1 });
  assert.match(get('farmActions').innerHTML, /id="farmGo" disabled>缺种源/); get('farmGo').onclick(); assert.equal(s.farm[2].end, 0, 'nothing starts without a starter');
  s.farmLv = 4; s.vault = {}; g.open('pure_wagyu', 1); assert.match(get('toast').textContent, /加工坊/); s.farmHalls = 1; g.open('pure_wagyu', 1); assert.equal(g.sheet().at, 'm0', 'no sample yet: to the workshop');
  s.vault = { pure_wagyu: 1 }; g.open('pure_wagyu', 2); assert.equal(g.sheet().at, 2); assert.match(get('farmActions').innerHTML, /disabled>养料不够/);
}

// The diner's order: what an hour of lost orders was short of. Nothing is paid, unfinished ones are withdrawn.
{ const g = boot(), s = g.state, hour = 36e5; now = Math.ceil(now / hour) * hour; const m = Math.floor(now / 60000); g.mode('farm');
  const dish = { id: 1, name: 'd', steps: 1, reqLevel: 1, edibleStars: 1, darkStars: 0, materials: { rotten_beef: 2, blue_corn: 1 } };
  s.vault = { blue_corn: 9 }; for (let i = 0; i < 6; i++) g.lose([dish]);
  assert.deepEqual(J(s.farmLost), { rotten_beef: 12 }, 'only what was missing'); s.vault.rotten_beef = 2;
  for (let i = 1; i < 60; i++) g.minute(m + i); assert.equal(s.farmOrder, null, 'not before the hour ends');
  g.minute(m + 60); assert.deepEqual(J(s.farmOrder), { need: { rotten_beef: 10 }, got: {} }); assert.deepEqual(J(s.farmLost), {});
  const gold = s.gold; s.farm[0] = { id: 'rotten_beef', end: 1, n: 6, ms: 1 }; g.work(0, 'collect');
  assert.equal(s.farmOrder.got.rotten_beef, 6); assert.equal(s.vault.rotten_beef, 8); assert.equal(s.gold, gold, 'no reward');
  s.vault = {}; g.lose([{ ...dish, materials: { neon_eel: 3 } }]); g.minute(m + 120); assert.deepEqual(J(s.farmOrder), { need: { neon_eel: 3 }, got: {} }, 'the old order gives way to the new one');
  s.vault = { neon_eel: 9 }; g.minute(m + 180); assert.equal(s.farmOrder, null);
  // What the chef paid for is ordered too, though no guest left hungry; not what the factory cannot grow yet.
  const locked = Object.keys(D.ITEMS).find(id => D.growPlan(id)?.lv === 3); s.farmBought = { neon_eel: 4, [locked]: 9, rust_plate: 2 }; g.minute(m + 180);
  assert.deepEqual(J(s.farmOrder.need), { neon_eel: 4 }); assert.deepEqual(J(s.farmBought), {});
  // A big kitchen asks for no more than the plots can bring in an hour, in no more kinds than there are plots.
  const greys = Object.keys(D.ITEMS).filter(id => D.growPlan(id)?.lv === 1 && !D.growPlan(id).quick).slice(0, 12); s.farmBought = Object.fromEntries(greys.map((id, i) => [id, 300 + i])); g.minute(m + 180);
  const asked = Object.entries(s.farmOrder.need), hours = asked.reduce((sum, [id, n]) => sum + n * D.growPlan(id).minutes / 60 / D.growPlan(id, s.farmLv).count, 0);
  assert.equal(asked.length, F.plots); assert(hours <= F.plots && hours > F.plots * .8, 'about one hour of all plots: ' + hours);
  // Thousands of guests can leave hungry in an hour; the order stays within what the tables could serve.
  // What the factory cannot grow is not cut down to the plots.
  s.vault = {}; for (let i = 0; i < 5000; i++) g.lose([{ ...dish, materials: { ...dish.materials, rust_plate: 2 } }]); g.minute(m + 240); const full = g.tables() * 3600 / D.FOOTFALL.visitSec;
  const { rust_plate, rotten_beef, blue_corn } = J(s.farmOrder.need); assert.equal(rust_plate, Math.ceil(2 * full));
  assert(rotten_beef < 2 * full && Math.abs(rotten_beef - 2 * blue_corn) <= 2, 'cut by the same share');
}

// Swap orders: feed for what cannot be grown. They stay until done, and can be changed.
{ const g = boot(), s = g.state; g.mode('farm'); const list = () => s.swaps.list, ids = o => Object.keys(o.get);
  assert.equal(list().length, F.swap.base + 1);
  // The price in feed is F.swap.ask times what comes back at every level, vessels too, whatever is known already.
  const worth = o => ids(o).reduce((n, id) => n + D.getItemBasePrice(id) * o.get[id], 0), rate = o => o.feed * D.getItemBasePrice(F.scrap) / worth(o), day = {};
  for (const known of [[], ALL]) { s.discoveredItems = [...known]; for (let i = 0; i < 5000; i++) { s.farmLv = 1 + i % 5; g.reroll(0); const o = J(list()[0]); assert(ids(o).length === 2 && ids(o).every(id => REST.includes(id)), JSON.stringify(o)); assert(Math.abs(rate(o) - F.swap.ask) < .08, rate(o).toFixed(2) + JSON.stringify(o)); (day[s.farmLv] ??= []).push(o.feed); } }
  // A day's board uses up a good part of what a kitchen of that time leaves behind (tests/ledger.cjs: 77 leaves an hour with 3 tables, 684 with 18), and never more.
  const board = lv => day[lv].reduce((a, b) => a + b, 0) / day[lv].length * (F.swap.base + lv); console.log('feed for a day of swap orders, Lv.1 to 5:', [1, 2, 3, 4, 5].map(lv => Math.round(board(lv))).join(' '));
  assert(board(1) < 77 * 5 && board(5) > 1000 && board(5) < 684 * 5);
  // The goods are worth having: with everything seen, every order brings something the player still lacks for a step, while there is one.
  s.discoveredItems = [...ALL]; s.farmLv = 3; s.vault = {}; for (const id of REST) s.vault[id] = 9999; const lack = Object.keys(F.levels[3].cost).filter(id => it(id).tier <= 3); for (const id of lack) s.vault[id] = 0;
  for (let i = 0; i < 300; i++) { g.reroll(0); assert(ids(list()[0]).some(id => lack.includes(id)), JSON.stringify(list()[0])); }
  g.orders(); assert.match(g.get('farmActions').innerHTML, /升级工厂 0\/\d/, 'an order says what its goods are for');
  // Orders of older versions asked for certain foods: they are dropped while the save is read, and the board is full again on the first visit.
  { const text = fs.readFileSync('tests/saves/v13.100-swaps.json', 'utf8'), h = boot(text), read = h.state; assert.equal(read.farmLv, 5, 'the save is read'); assert.deepEqual(J([read.swaps.list, read.swaps.day]), [[], 0]); h.mode('farm'); assert.equal(read.swaps.list.length, F.swap.base + 5); assert(read.swaps.list.every(o => o.feed > 0 && !o.done));
    const save = J(read); h.normalize(save); assert.deepEqual(J(save.swaps), { seen: 0, ...J(read.swaps) }, 'orders in feed stay as they are'); }
  // A look at the orders is noted for the day, a look at the diner's own list is not.
  s.swaps.seen = 0; g.rest(); assert.equal(s.swaps.seen, 0); g.orders(); assert.equal(s.swaps.seen, s.swaps.day); g.mode('rest'); g.mode('farm');
  s.discoveredItems = []; s.farmLv = 1; g.reroll(0); const [first, second] = J(list()); s.vault = {}; g.swap(0); assert(!list()[0].done, 'nothing for nothing');
  // Leaves go first, then other spare grey and cyan food. Food of the menu, seasonings and better food are never taken.
  s.dishes = [{ id: 1, name: 'x', materials: { rotten_beef: 1 }, steps: 1, methods: ['flame'], reqLevel: 1 }]; s.menu = { 1: { active: true, price: 9 } }; s.vault = { rotten_beef: 999, monster_loin: 999, [F.scrap]: first.feed - 1 }; g.swap(0); assert(!list()[0].done, 'one short');
  s.vault.mutant_rat = 5; g.swap(0); assert(list()[0].done && has(s, first.get)); assert.deepEqual([s.vault[F.scrap], s.vault.mutant_rat, s.vault.rotten_beef, s.vault.monster_loin], [0, 4, 999, 999]); const got = J(s.vault); g.swap(0); assert.deepEqual(J(s.vault), got, 'once only');
  now += 864e5 * 3; g.swapDay(); assert.equal(list().length, F.swap.base + 1); assert.deepEqual(J(list()[0]), second, 'open orders never expire'); assert(list().every(o => !o.done));
  // One key for all: the cheapest first, as many as the feed pays for, each once.
  s.swaps.list = [{ feed: 30, get: { scrap_wire: 5 } }, { feed: 10, get: { rust_plate: 5 } }, { feed: 20, get: { scrap_wire: 2 } }, { feed: 5, get: { scrap_wire: 1 }, done: true }];
  s.vault = { [F.scrap]: 35 }; g.orders(); assert.match(g.get('farmActions').innerHTML, /id="swapAll"[^>]*>一键全换 2 张<small>养料 30</);
  g.get('swapAll').onclick(); assert.deepEqual(J([list().map(o => !!o.done), s.vault[F.scrap], s.vault.rust_plate, s.vault.scrap_wire]), [[false, true, true, true], 5, 5, 2]);
  assert.match(g.get('farmActions').innerHTML, /id="swapAll" disabled/); g.swapAll(); assert.equal(s.vault[F.scrap], 5, 'nothing when no order can be paid');
}

// Halls, machines and robots; all of it survives a reload, and broken saves are repaired.
{ const g = boot(), s = g.state; g.mode('farm'); s.gold = 1e6; for (const id of REST) s.vault[id] = 99;
  g.hall(); assert.equal(s.farmHalls, 0, 'locked at level 1'); s.farmLv = 3; g.hall(); assert.equal(s.farmHalls, 1); assert.equal(s.makers.length, 2); assert.equal(s.gold, 1e6 - 2000);
  g.hall(); assert.equal(s.farmHalls, 1, 'the first six plots come first');
  while (s.farm.length < 6) s.farm.push({ id: 'blue_corn', end: 0 }); g.hall(); assert.equal(s.farmHalls, 2); assert.equal(s.farm.length, 10); assert.equal(g.plots(), 10); g.work(9, 'blue_corn'); assert(s.farm[9].end > now);
  s.farmLv = 3; Object.assign(s.vault, { mutant_wagyu: 3, z_herb_salt: 1 }); g.make(0, 'pure_wagyu'); assert(!s.makers[0].end, 'both ingredients are needed');
  s.vault.z_herb_salt = 2; g.make(0, 'pure_wagyu'); assert(s.makers[0].end > now); assert.equal(s.vault.mutant_wagyu, 0); const back = J(s);
  g.normalize(back); assert.deepEqual(J([back.farm, back.makers, back.farmHalls]), J([s.farm, s.makers, s.farmHalls]));
  const bad = { ...J(s), farmHalls: 99, farmHelpers: -4, makers: 'x', farmOrder: { need: { gone: 4 } }, swaps: { list: [null, { ask: { gone: 1 } }] }, farm: [{ id: 'rust_plate', end: 5, n: 1, ms: 1 }] }; g.normalize(bad);
  assert.equal(bad.farmHalls, F.halls.length); assert.equal(bad.farmHelpers, 0); assert.deepEqual(J(bad.makers), []); assert.equal(bad.farmOrder, null); assert.deepEqual(J(bad.swaps.list), []); assert.equal(bad.farm[0].id, 'blue_corn');
  now += 36e5; g.make(0, 'collect'); assert.equal(s.vault.pure_wagyu, 6); g.work(0, 'collect'); g.work(1, 'collect'); g.work(9, 'collect');
  // One robot, two plots. It works from minute to minute, orders first, and stops at a full shelf.
  g.robot(0, true); assert(!s.farm[0].auto, 'nobody hired yet'); g.hire(); s.farm[0].id = s.farm[1].id = 'neon_eel'; s.farm[2].id = 'blue_corn'; g.robot(0, true); g.robot(1, true); g.robot(2, true); assert.deepEqual(J(s.farm.map(p => !!p.auto)).filter(Boolean).length, 2);
  s.vault = { mutant_rat: 500, rotten_beef: 1 }; s.discoveredItems.push('rotten_beef'); s.farmOrder = { need: { rotten_beef: 12 }, got: {} };
  const t0 = Math.floor(now / 60000); for (let i = 1; i <= 240; i++) g.minute(t0 + i);
  assert(s.vault.rotten_beef >= 12, 'the order first'); assert(s.vault.neon_eel > 60, 'then the crop it was given: ' + s.vault.neon_eel);
  s.vault.neon_eel = s.vault.blue_corn = 1e5; now = (t0 + 260) * 60000; g.robots(now); g.robots(now); assert(s.farm[0].end > now, 'a full shelf does not stop them');
}

// A helper goes by the order first, then by the food and the batches chosen on its plot. When that cannot start it waits and says why; no corn stands in.
{ const g = boot(), s = g.state; g.mode('farm'); s.farmLv = 3; s.farmHelpers = 1; s.dishes = []; s.swaps.list = []; s.farmOrder = null; s.discoveredItems.push('rotten_beef');
  const shows = why => { g.mode('farm'); assert(g.get('farmPlots').innerHTML.includes(why + '</span>'), why); };
  const is = (id, why) => { shows({ own: '照设定', order: '补订单', less: '减批' }[why]); assert.deepEqual(J([s.farm[0].id, s.farm[0].why || 'own', s.farm[0].ownN]), [id, why, 5]); };
  const next = vault => { now = Math.max(now + 60000, s.farm[0].end); s.vault = { ...vault }; g.robots(now); }, feed = D.growPlan('neon_eel').feed; assert(feed > 0);
  s.farm = [{ id: 'neon_eel', end: 0 }]; s.vault = { mutant_rat: 500 }; g.work(0, 'neon_eel', 5); const five = s.farm[0].n; assert.equal(s.farm[0].x, 5); g.robot(0, true); is('neon_eel', 'own');
  next({ mutant_rat: 500, neon_eel: 1e5 }); is('neon_eel', 'own'); assert(s.farm[0].end > now && s.farm[0].n === five, 'a full warehouse does not stop it');
  { const back = J(s); g.normalize(back); assert.deepEqual(J([back.farm[0].x, back.farm[0].ownN]), J([s.farm[0].x, 5]), 'a reload keeps the batches'); }
  next({ mutant_rat: feed }); is('neon_eel', 'less'); assert.equal(s.farm[0].n, five / 5);
  { const back = J(s); g.normalize(back); assert.equal(back.farm[0].why, 'less'); }
  next({}); assert(!s.farm[0].end && s.farm[0].auto && s.farm[0].own === 'neon_eel', 'nothing else is planted'); shows('缺养料');
  s.farm[0].own = 'monster_loin'; next({ mutant_rat: 500 }); assert(!s.farm[0].end); shows('缺样本'); s.farm[0].own = 'neon_eel';
  s.farmOrder = { need: { rotten_beef: 12 }, got: {} }; next({ mutant_rat: 500 }); is('rotten_beef', 'order'); s.farmOrder = null;
  next({ mutant_rat: 500 }); is('neon_eel', 'own'); assert.equal(s.farm[0].n, five, 'five batches again after the order');
  g.robot(0, false); assert(!s.farm[0].ownN && !s.farm[0].why && !s.farm[0].auto); g.mode('farm'); assert(!g.get('farmPlots').innerHTML.includes('bot-why')); }

// Robots: the best tier they look after follows the factory level, never VI. Above II they keep a sample and never turn other food into one.
{ const g = boot(), s = g.state, get = g.get, one = ['rotten_beef', 'jerky_beef', 'monster_loin', 'pure_wagyu', 'ember_heart', 'rift_steak'], top = F.helper.upTo; g.mode('farm');
  assert.equal(top.length, F.levels.length); assert(top.every((t, i) => !i || t > top[i - 1]) && top.at(-1) === D.TIERS.length - 2, 'one step per level, up to V');
  s.dishes = []; s.swaps.list = []; s.farmHelpers = 4; s.discoveredItems = [...one];
  for (let lv = F.helper.lv; lv <= F.levels.length; lv++) for (const id of one) {
    s.farmLv = lv; s.farm = [{ id, end: now + 1e6, n: 3, ms: 1e6 }]; g.robot(0, true); assert.equal(!!s.farm[0].auto, it(id).tier <= top[lv - 1], id + ' at Lv.' + lv);
  }
  s.farmLv = 5; s.vault = { mutant_rat: 90, jerky_beef: 9 }; s.farm = [{ id: 'monster_loin', end: now - 1, n: 5, ms: 1, auto: true, own: 'monster_loin' }];
  g.robots(now); assert.equal(s.farm[0].id, 'monster_loin'); assert.equal(s.vault.monster_loin, 4, 'one of five goes back into the ground');
  s.farm = [{ id: 'monster_loin', end: 0, auto: true, own: 'monster_loin' }]; s.vault = { mutant_rat: 90, jerky_beef: 9 }; g.robots(now); assert(!s.farm[0].end, 'no sample: it waits'); assert.equal(s.farm[0].own, 'monster_loin'); assert.equal(s.vault.jerky_beef, 9);
  // An order that cannot be ready within the hour is not taken up.
  s.farm = [{ id: 'blue_corn', end: 0, auto: true, own: 'blue_corn' }]; s.vault = { mutant_rat: 90, ember_heart: 9, pure_wagyu: 9 }; s.farmOrder = { need: { ember_heart: 50, pure_wagyu: 2 }, got: {} }; g.robots(now); assert.equal(s.farm[0].id, 'pure_wagyu');
  // The list says who can be left to a robot, now or later, and can show only those.
  s.farmOrder = null; s.farmLv = 3; s.farm = [{ id: 'blue_corn', end: 0 }]; for (const id of one) s.vault[id] = 50; g.openPlot(0); get('farmTab-meat').onclick();
  const row = id => get('farmActions').innerHTML.split('<button ').find(x => x.includes(`id="grow-${id}"`));
  for (const id of one.slice(0, 3)) assert.match(row(id), /bot-tag">/, id); assert.match(row('pure_wagyu'), /bot-tag later.*Lv\.4/); assert.match(row('ember_heart'), /bot-tag later.*Lv\.5/); assert(!/bot-tag/.test(row('rift_steak'))); assert(!/bot-tag/.test(row('canned_spam')));
  get('farmBotOnly').onclick(); assert(row('monster_loin') && !row('pure_wagyu') && !row('canned_spam')); get('farmBotOnly').onclick(); assert(row('pure_wagyu')); get('closeFarm').onclick();
  // Robots on screen are drawn once: putting them there again would make them jump.
  get('farmBots').innerHTML = 'walking'; g.openPlot(0); get('closeFarm').onclick(); g.collect(); assert.equal(get('farmBots').innerHTML, 'walking'); s.farmHelpers = 3; g.openPlot(0); assert.notEqual(get('farmBots').innerHTML, 'walking'); }

// The list can be sorted and filtered, says how it is ordered, and can show only what one dish needs.
{ const g = boot(), s = g.state, { get } = g; g.mode('farm'); s.farmLv = 5; s.farmHalls = 1; s.farmOrder = null; s.swaps.list = []; s.discoveredItems = [...FOOD];
  const html = () => get('farmActions').innerHTML, ids = () => [...html().matchAll(/id="grow-([^"]+)"/g)].map(m => m[1]), heads = () => [...html().matchAll(/class="order-dish">([^<]+)/g)].map(m => m[1]);
  const set = (key, v) => { const el = get(key); el.value = v; el.onchange({ target: el }); }, tier = id => it(id).tier, sorted = (list, f) => list.every((x, i) => !i || f(list[i - 1]) <= f(x)), ready = id => !new RegExp(`id="grow-${id}"[^>]*disabled`).test(html());
  const mats = { pure_wagyu: 2, blue_corn: 1, neon_eel: 1, scrap_wire: 1 }, grown = ['blue_corn', 'neon_eel', 'pure_wagyu'];
  s.vault = { mutant_rat: 90, blue_corn: 9, pure_wagyu: 1 }; s.farm = Array.from({ length: 4 }, () => ({ id: 'blue_corn', end: 0 }));
  s.dishes = [{ id: 1, name: 'Stew', steps: 1, reqLevel: 1, edibleStars: 1, darkStars: 0, materials: mats }, { id: 2, name: 'Rat', steps: 1, reqLevel: 1, edibleStars: 1, darkStars: 0, materials: { mutant_rat: 1 } }]; s.menu = { 2: { active: true, price: 9 } };
  g.openPlot(0); assert.deepEqual(heads(), ['现在能种 · 在售菜品要用', '现在能种 · 其他菜谱要用'], 'the suggested order names its groups');
  assert.match(html(), /Rat[\s\S]*Stew · 缺 3 样/, 'dishes on sale come first, with what is missing');
  set('farmDishKey', '1'); assert.deepEqual(ids().sort(), grown); assert.deepEqual(heads(), ['现在能种 · 这道菜还缺', '现在能种 · 这道菜够用', '这里没有的食材']); assert.match(html(), /这道菜要 2 · 仓库 1/); assert.match(html(), /farm-other[\s\S]*靠探索、市场或交换/);
  get('farmTab-sea').onclick(); assert.deepEqual(ids(), ['neon_eel']); assert(!html().includes('farm-other')); get('farmTab-season').onclick(); assert.match(html(), /没有符合条件的食材/);
  get('closeFarm').onclick(); g.openPlot(1); assert.deepEqual(ids().sort(), grown, 'the dish stays for the next plot');
  set('farmShowKey', 'short'); assert.deepEqual(ids().sort(), ['neon_eel', 'pure_wagyu']); set('farmShowKey', '');
  get('closeFarm').onclick(); g.open('neon_eel', 2); assert(ids().length > 1, 'an order shows the whole tab again'); assert.equal(g.sheet().pick, 'neon_eel');
  // Without a dish: strict orders, over ready and blocked ones alike.
  get('farmTab-plant').onclick(); const all = ids(); assert(all.some(ready) && !all.every(ready)); assert.equal(heads().at(-1), '还不能种 · 缺样本或种源');
  s.farmLv = 1; get('farmTab-plant').onclick(); assert.equal(heads().at(-1), '还不能种 · 工厂等级不够'); assert.match(html(), /解锁 · 用零件升级工厂/); assert.equal(new Set(heads()).size, heads().length, 'each group stands once'); s.farmLv = 5;
  set('farmSortKey', 'tier-down'); assert(sorted(ids(), id => -tier(id))); assert.deepEqual(heads(), []); assert.equal(ids().length, all.length);
  set('farmSortKey', 'tier-up'); assert(sorted(ids(), tier)); set('farmSortKey', 'time'); assert(sorted(ids(), id => D.growPlan(id).minutes * (D.growPlan(id).quick ? 1 : F.levels[4].speed)));
  s.vault[all[0]] = 3; set('farmSortKey', 'stock'); assert(sorted(ids(), id => s.vault[id] || 0)); set('farmSortKey', '');
  set('farmShowKey', 'ready'); assert(ids().length && ids().every(ready)); s.discoveredItems = FOOD.filter(id => id !== all.at(-1)); set('farmShowKey', 'new'); assert.deepEqual(ids(), [all.at(-1)]); set('farmShowKey', '');
  // In the workshop: only what a machine makes, the rest of the dish says to grow it.
  get('closeFarm').onclick(); s.farmHalls = F.halls.findIndex(h => h.kind === 'make') + 1; g.mode('farm'); set('farmDishKey', '1'); get('closeFarm').onclick(); get('make0').onclick(); assert.deepEqual(ids(), ['pure_wagyu']); assert.match(html(), /去地里种/);
  // A dish that was forgotten no longer filters.
  s.dishes = s.dishes.slice(1); get('closeFarm').onclick(); g.openPlot(0); get('farmTab-plant').onclick(); assert(ids().length > 3); }

// The workshop: every machine in one room, and one recipe may start on several of them.
{ const g = boot(), s = g.state, get = g.get; s.farmLv = 5; s.farmHalls = F.halls.length; s.farm = Array.from({ length: g.plots() }, () => ({ id: 'blue_corn', end: 0 })); s.vault = { mutant_wagyu: 10, z_herb_salt: 50 }; s.dishes = []; g.mode('farm');
  const tops = [...get('farmPlots').innerHTML.matchAll(/farm-spot maker" style="[^"]*top:([\d.]+)cqh/g)].map(m => Number(m[1])), beds = [...get('farmPlots').innerHTML.matchAll(/farm-spot (?!maker)[^>]*top:([\d.]+)cqh/g)].map(m => Number(m[1]));
  assert.equal(tops.length, 4); assert(Math.max(...tops) - Math.min(...tops) < 20, 'side by side'); assert(!beds.some(t => t > Math.min(...tops) && t < Math.max(...tops)), 'no bed between the machines'); assert.equal(new Set(beds).size, beds.length / 2, 'no two beds in one place');
  get('make1').onclick(); get('farmTab-meat').onclick(); get('grow-pure_wagyu').onclick(); assert.match(get('farmActions').innerHTML, /材料只够 3 台/); get('slots-3').onclick(); assert.match(get('farmActions').innerHTML, /10\/9/);
  get('farmGo').onclick(); assert.deepEqual(J(s.makers.map(m => m.end > 0)), [true, true, true, false]); assert.equal(s.vault.mutant_wagyu, 1); assert.equal(s.vault.z_herb_salt, 44); }

// A farm-only player from a new save: never explores, fights or buys. `hours`: when the factory is visited each day.
// The diner next door brings in some gold, which only halls need.
function farmOnly(hours, limit = 150, gold = 3000) {
  const g = boot(), s = g.state, start = now = 1.8e12 - 1.8e12 % 864e5, seen = {}; g.mode('farm'); s.gold = 0;
  const coming = id => [...s.farm, ...s.makers].reduce((n, p) => n + (p.end && p.id === id ? p.n : 0), 0), stock = id => (s.vault[id] || 0) + coming(id);
  const left = list => list.filter(id => !s.discoveredItems.includes(id) && !coming(id)), open = id => D.growPlan(id).lv <= s.farmLv;
  // What to start to get closer to `id`: itself, or what it is made of, all the way down.
  function towards(id, depth = 0) {
    if (!open(id) || depth > 7) return null;
    if (!g.needs(id).block) return { id };
    const make = D.makePlan(id), { cat, tier } = it(id);
    if (make) {
      if (!s.makers.length) return null;
      if (has(s, make.needs)) return { id, made: true };
      for (const [k, n] of Object.entries(make.needs)) if (stock(k) < n) { const x = towards(k, depth + 1); if (x) return x; }
      return null;
    }
    const below = FOOD.filter(k => k !== id && it(k).cat === cat && it(k).tier === Math.max(0, tier - 1)).sort((a, b) => stock(b) - stock(a));
    if (below.reduce((n, k) => n + coming(k), 0) > 2) return null;   // on its way
    for (const k of below) if (open(k) && !g.needs(k).block) return { id: k };
    return tier > 1 ? towards(below[0], depth + 1) : null;
  }
  const step = f => { const n = J([s.farmLv, s.farmHalls]).join(); f(); return n !== J([s.farmLv, s.farmHalls]).join(); };
  for (let day = 0; day < limit; day++) {
    s.gold += gold;
    for (const h of hours) {
      now = start + day * 864e5 + h * 36e5; g.swapDay();
      s.farm.forEach((p, i) => { if (p.end && p.end <= now) g.work(i, 'collect'); }); s.makers.forEach((p, i) => { if (p.end && p.end <= now) g.make(i, 'collect'); });
      const parts = () => { const want = {}; for (const x of [F.levels[s.farmLv], F.halls[s.farmHalls]]) if (x && !(x.lv > s.farmLv)) for (const [id, n] of Object.entries(x.cost)) want[id] = (want[id] || 0) + n;
        if (s.farm.length < 6) want.scrap_wire = (want.scrap_wire || 0) + 4; return Object.keys(want).filter(id => (s.vault[id] || 0) < want[id]); };
      const useful = o => { const p = parts(); return Object.keys(o.get).some(id => p.includes(id) || !s.discoveredItems.includes(id)); };
      s.swaps.list.forEach((o, i) => { for (let n = 0; n < 5 && !s.swaps.list[i].done && !useful(s.swaps.list[i]); n++) g.reroll(i); o = s.swaps.list[i]; if (!o.done && useful(o)) g.swap(i); });
      while (step(g.upgrade) || step(g.hall));
      ALL.forEach(id => { if (s.discoveredItems.includes(id)) seen[(D.growPlan(id) ? 't' : 'swap') + it(id).tier] ??= day + 1; }); seen['lv' + s.farmLv] ??= day + 1; seen['hall' + s.farmHalls] ??= day + 1;
      seen.food ??= FOOD.every(id => s.discoveredItems.includes(id)) ? day + 1 : undefined;
      if (ALL.every(id => s.discoveredItems.includes(id))) return { days: day + 1, seen };
      const asks = () => s.swaps.list.some(o => !o.done && useful(o)) ? [F.free] : [];      // corn is feed
      for (let n = 0; n < 40; n++) {
        const slot = s.farm.findIndex(p => !p.end), plot = slot >= 0 ? slot : s.farm.length < 6 && (s.vault.scrap_wire || 0) >= s.farm.length - 1 ? s.farm.length : -1, maker = s.makers.findIndex(p => !p.end);
        const goals = n % 2 ? [...left(FOOD).sort((a, b) => it(b).tier - it(a).tier), ...asks()] : [...asks(), ...left(FOOD).sort((a, b) => it(b).tier - it(a).tier)];
        let pick = null; for (const id of goals) { const x = towards(id); if (x && (x.made ? maker : plot) >= 0) { pick = x; break; } }
        if (!pick && plot >= 0) pick = { id: F.free };
        if (!pick) break;
        pick.made ? g.make(maker, pick.id) : g.work(plot, pick.id, pick.id === F.free && s.farmLv > 1 ? 5 : 1);
      }
    }
  }
  return { days: null, seen, left: J(left(ALL)) };
}
const casual = farmOnly([8, 13, 19, 23]), keen = farmOnly([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
console.log('farm only, 4 visits a day:', JSON.stringify(casual)); console.log('farm only, 16 visits a day:', JSON.stringify(keen));
assert(casual.days && keen.days, 'every material can be collected without leaving the factory');
assert(keen.days >= 7, 'the factory stays slow: ' + keen.days);
for (const run of [casual, keen]) assert(run.seen.lv3 >= 6 && run.seen.lv5 >= 17 && run.seen.lv5 <= 24, 'swap orders in feed do not speed up the levels: ' + JSON.stringify(run.seen));
console.log(`farm: all ${ALL.length} materials, ${FOOD.length} grown and ${REST.length} by swap orders`);

// Every sound the game asks for exists. A missing one stopped the swap key half way.
const cues = [...require('node:fs').readFileSync('feedback.js', 'utf8').match(/const cues = \{([\s\S]*?)\};/)[1].matchAll(/(\w+): \[/g)].map(m => m[1]);
for (const file of ['app.js', 'adventure.js', 'social.js']) for (const [call, name] of require('node:fs').readFileSync(file, 'utf8').matchAll(/cue\('(\w+)'\)/g)) if (!cues.includes(name)) throw new Error(file + ': unknown sound ' + call);
console.log('Sound names passed');

// Stopping a batch early: asked first, the grown share rounded down, nothing planted comes back, and it counts as no harvest.
(async () => {
  const g = boot(), s = g.state, asked = []; let answer = true, wait = () => {};
  g.ask(async o => { asked.push(o); wait(); return answer; }); g.mode('farm'); s.dishes = []; s.swaps.list = [];
  const plant = (more = {}) => { s.vault = {}; s.farm = [{ id: 'ember_heart', end: now + 1000000, n: 30, ms: 1000000, ...more }]; };
  plant(); now += 419000; g.openPlot(0); assert.match(g.get('farmActions').innerHTML, /id="stopBatch"/);
  answer = false; await g.stop(0); assert(s.farm[0].end > now && !s.vault.ember_heart, 'no keeps it growing'); assert.match(asked[0].text, /41%.*12\/30/); assert(asked[0].danger);
  const reaped = s.guide.n.harvest || 0;
  answer = true; await g.stop(0); assert.equal(s.vault.ember_heart, 12); assert.deepEqual(J(s.farm[0]), { id: 'ember_heart', end: 0 }); assert.equal(s.guide.n.harvest || 0, reaped);
  await g.stop(0); assert.equal(s.vault.ember_heart, 12, 'an empty plot has nothing to stop');
  plant(); now += 33000; await g.stop(0); assert(!s.vault.ember_heart && !s.farm[0].end, 'less than one piece brings nothing'); assert.match(asked.at(-1).text, /不满 1 份/);
  // A clock set back never gives a negative number.
  plant({ end: now + 5000000 }); await g.stop(0); assert(!s.vault.ember_heart);
  // Planting and stopping again only costs: feed and sample are gone.
  s.farmLv = 5; s.farm = [{ id: 'blue_corn', end: 0 }]; s.vault = { mutant_rat: 9, ember_heart: 1 }; g.work(0, 'ember_heart'); await g.stop(0); assert.equal(s.vault.mutant_rat, 3); assert.equal(s.vault.ember_heart, 0);
  // The robot leaves the plot, or it would plant the same again within a minute.
  plant({ auto: true, own: 'blue_corn' }); await g.stop(0); assert.match(asked.at(-1).text, /帮手/); assert(!s.farm[0].auto);
  // Ripe, or planted anew, while the question was open: left alone.
  plant(); wait = () => { now += 1000001; }; await g.stop(0); assert(s.farm[0].end && !s.vault.ember_heart, 'a ripe batch is harvested as usual');
  plant(); wait = () => { s.farm[0] = { ...s.farm[0], id: 'blue_corn' }; }; await g.stop(0); assert.equal(s.farm[0].id, 'blue_corn'); assert(s.farm[0].end);
  // A machine: the same rule, and its ingredients are gone. Every recipe makes several pieces at the level that opens it, so a share is worth something.
  for (const id of Object.keys(D.FARM_RECIPES)) assert(D.makePlan(id, D.makePlan(id).lv).count > 1, id);
  wait = () => {}; s.farmHalls = 1; s.farmLv = 5; const id = 'pure_wagyu', { needs } = D.makePlan(id), load = () => { s.makers = [{ end: 0 }, { end: 0 }]; s.vault = { ...needs }; g.make(0, id); };
  load(); const { n, ms } = s.makers[0]; now += ms / 2; g.openMaker(0); assert.match(g.get('farmActions').innerHTML, /id="stopBatch"/); assert.match(g.get('farmActions').innerHTML, /取消加工/);
  answer = false; await g.stop(0, true); assert(s.makers[0].end); answer = true; await g.stop(0, true); assert.match(asked.at(-1).text, /50%.*材料不退/);
  assert.equal(s.vault[id], n / 2); assert.deepEqual(J(s.makers[0]), { end: 0 }); for (const k in needs) assert.equal(s.vault[k], 0);
  load(); await g.stop(0, true); assert(!s.vault[id] && !s.makers[0].end); assert.match(asked.at(-1).text, /不满 1 份/);
  load(); wait = () => { now += ms; }; await g.stop(0, true); assert(s.makers[0].end && !s.vault[id], 'a finished machine is collected as usual');
  // Loading the save keeps a full batch whole (up to v13.95 a plot was cut to 99 pieces and a machine to 9), and an impossible number is still cut.
  s.farmHalls = 1; s.farm = [{ id: 'blue_corn', end: 0 }]; s.vault = { mutant_rat: 99 }; g.work(0, 'rotten_beef', 10); s.makers = [{ end: 0 }, { end: 0 }]; Object.assign(s.vault, needs); g.make(0, id);
  assert(s.farm[0].n > 99 && s.makers[0].n > 9); const kept = J(s); g.normalize(kept); assert.deepEqual([kept.farm[0].n, kept.makers[0].n], [s.farm[0].n, s.makers[0].n]);
  kept.farm[0].n = kept.makers[0].n = 1e6; g.normalize(kept); assert.deepEqual([kept.farm[0].n, kept.makers[0].n], [s.farm[0].n, s.makers[0].n * 10]);   // ten batches in a row at most
  // A batch that an old version cut gets its pieces back, once, by the time it takes. A number that was never cut stays.
  { const vi = Object.keys(D.ITEMS).find(k => D.ITEMS[k].tier === 5 && D.growPlan(k)), old = { ...J(s), farmLv: 5, farm: [{ id: vi, end: 5, n: 99, ms: 7200 * 60000 }, { id: vi, end: 5, n: 99, ms: 4800 * 60000 }, { id: vi, end: 5, n: 30, ms: 720 * 60000 }, { id: vi, end: 5, n: 99, ms: 12345 }], makers: [{ id, end: 5, n: 9, ms }] };
    for (let k = 0; k < 2; k++) { g.normalize(old); assert.deepEqual([...old.farm.map(p => p.n), old.makers[0].n], [300, 300, 30, 99, n]); }
    for (const k of Object.keys(D.ITEMS).filter(k => D.growPlan(k))) for (const lv of [1, 2, 3, 4, 5]) for (const b of D.FARM.bulk.sizes) assert.notEqual(D.growPlan(k, lv).count * b, 99, 'no batch holds 99 by itself: ' + k); }
  // Tier V took 400 minutes then, in the plots, and 240 in a machine. Today's quicker times are no sign of an old cut.
  { const v = Object.keys(D.ITEMS).find(k => D.ITEMS[k].tier === 4 && D.growPlan(k)), old = { ...J(s), farmLv: 5, farm: [{ id: v, end: 5, n: 99, ms: 2000 * 60000 }], makers: [{ id: Object.keys(D.FARM_RECIPES).find(k => D.ITEMS[k].tier === 4), end: 5, n: 9, ms: 120 * 60000 }] };
    g.normalize(old); assert.deepEqual([old.farm[0].n, old.makers[0].n], [300, 10]); }
  // A machine makes several batches in a row like a plot: the ingredients of them all, their time and their pieces, whole after a load.
  { s.farmLv = 5; const vi = Object.keys(D.FARM_RECIPES).find(k => D.ITEMS[k].tier === 5), plan = D.makePlan(vi, 5), hour = plan.minutes * F.levels[4].speed * 60000, fill = k => { s.makers = [{ end: 0 }, { end: 0 }]; s.vault = Object.fromEntries(Object.entries(plan.needs).map(([i, n]) => [i, n * k])); };
    fill(10); g.make(0, vi, 1, 10); assert.deepEqual([s.makers[0].n, s.makers[0].ms], [200, hour * 10]); for (const k in plan.needs) assert.equal(s.vault[k], 0); const all = J(s); g.normalize(all); assert.equal(all.makers[0].n, 200);
    fill(9); g.make(0, vi, 1, 10); assert(!s.makers[0].end, 'nine batches of ingredients are not ten'); g.make(0, vi, 1, 3); assert(!s.makers[0].end, 'only 1, 5 or 10');
    fill(14); g.make(0, vi, 2, 5); assert(s.makers.every(m => m.n === 100)); for (const [k, n] of Object.entries(plan.needs)) assert.equal(s.vault[k], n * 4);
    fill(9); g.make(0, vi, 2, 5); assert.deepEqual(J(s.makers.map(m => m.n || 0)), [100, 0]);
    fill(1); s.farmLv = 4; const v = Object.keys(D.FARM_RECIPES).find(k => D.ITEMS[k].tier === 4); s.vault = Object.fromEntries(Object.entries(D.makePlan(v).needs).map(([i, n]) => [i, n * 10])); g.make(0, v, 1, 5); assert(!s.makers[0].end, 'V in a row needs factory level 5'); g.make(0, v); assert(s.makers[0].end); s.farmLv = 5;
    // Up to v14.04 a machine made 10 of tier VI, cut to 9 up to v13.95: 10 comes back, not today's 20.
    const was = { ...J(s), farmLv: 5, makers: [720, 720].map((min, i) => ({ id: vi, end: 5, n: 9 + i, ms: min * F.levels[4].speed * 60000 })) }; g.normalize(was); assert.deepEqual(J(was.makers.map(m => m.n)), [10, 10]);
    fill(20); g.openMaker(0); g.get('farmTab-' + D.ITEMS[vi].cat).onclick(); g.get('grow-' + vi).onclick(); assert.match(g.get('farmActions').innerHTML, /连做 10 批/); g.get('size-10').onclick(); g.get('slots-2').onclick(); assert.match(g.get('farmGo').innerHTML + g.get('farmActions').innerHTML, /每台 10 批/); g.get('farmGo').onclick(); assert(s.makers.every(m => m.n === 200)); }
  console.log('Stopping a batch passed');
})().catch(e => { console.error(e); process.exit(1); });
