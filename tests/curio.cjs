// Run from the game root: node tests/curio.cjs
// Workshop recipes come one factory level before their crop. The three curio foods of the codex can be copied once found: in the workshop at factory Lv.5,
// and copies drop on a cruise at scan Lv.5 and after a win by hand at 地狱 rated SSS. Copies stay out of every list made from the keys of ITEMS.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = new Date(2026, 11, 21, 12).getTime();
const SAVE = 'rift_bistro_v7', J = JSON.stringify;   // values from the game live in another vm context: compare them as text
function boot(db = {}) {
  const els = {}, frames = new Map(); let raf = 0, ms = 0;
  const ctx = new Proxy({}, { get: (o, k) => k in o ? o[k] : noop, set: (o, k, v) => (o[k] = v, true) });
  const get = id => { if (els[id]) return els[id]; const cls = new Set(), on = {}; return els[id] = { on, cls, hidden: false, clientWidth: 360, clientHeight: 600, classList: { contains: k => cls.has(k), toggle: (k, v = !cls.has(k)) => { v ? cls.add(k) : cls.delete(k); }, add: k => cls.add(k), remove: k => cls.delete(k) }, style: { setProperty: noop }, dataset: {}, innerHTML: '', querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: (k, f) => { on[k] = f; }, appendChild: noop, getContext: () => ctx, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 600, width: 360, height: 600 }) }; };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance: { now: () => ms }, console, Image: class {}, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: f => (frames.set(++raf, f), raf), cancelAnimationFrame: id => frames.delete(id), wall: () => now });
  let seed = 7; c.dice = () => (seed = seed * 48271 % 2147483647) / 2147483647;
  vm.runInContext('Date.now = () => wall(); Math.random = () => globalThis.__rnd ?? dice()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, adventure, saveState, mode: setMainMode, make: workMaker, stop: stopBatch, openMaker, ask: f => { ASK.sure = f; }, normalize: normalizeExplore, capture(t) { activeTarget = t; onCaptureSuccess(t); }, curioDrop, lose: loseOrder, swapDay: refreshSwaps, reroll: changeSwap, offer: generateMerchantOffer, market: refreshMaterialMarket, quote, orderIn, canOrder, ways: itemWays, CODEX, codexBook, stockRows, get target() { return activeTarget; } };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
    if (f === 'data') Object.assign(c.window.RIFT_DATA.RING, { ready: 0, rush: 0, end: 0 });
  }
  const run = n => { for (let i = 0; i < n; i++) { ms += 40; now += 40; const list = [...frames.values()]; frames.clear(); list.forEach(f => f(ms)); } };
  const g = c.game;
  return { g, rnd: v => { c.__rnd = v; }, A: c.window.RIFT_ADVENTURE, T: g.adventure.test, get, db, run, get adv() { return g.state.adv; } };
}
const { D } = boot().g, F = D.FARM, it = id => D.ITEMS[id], CURIOS = ['c_carrot', 'c_moonfish', 'c_dino_egg'];
const recipesOf = t => Object.keys(D.FARM_RECIPES).filter(id => it(id).tier === t);
const copies = s => CURIOS.reduce((n, id) => n + (s.vault[id] || 0), 0);

(async () => {
  // 1. A workshop recipe opens one factory level before its crop: IV, V and VI at Lv.2, 3 and 4. Growing stays where it was.
  assert.equal(J(F.byTier.map(p => p.lv)), '[1,1,2,3,4,5]', 'growing levels unchanged');
  for (const id of Object.keys(D.ITEMS).filter(id => D.growPlan(id))) assert.equal(D.growPlan(id).lv, F.byTier[it(id).tier].lv, id);
  for (const [t, lv] of [[3, 2], [4, 3], [5, 4]]) for (const id of recipesOf(t)) assert.equal(D.makePlan(id).lv, lv, id);
  { const y = boot(), g = y.g, s = g.state; s.open.all = true; g.mode('farm'); s.farmHalls = 1; s.dishes = [];
    for (const [t, lv] of [[3, 2], [4, 3], [5, 4]]) {
      const id = recipesOf(t)[0], fill = k => { s.makers = [{ end: 0 }, { end: 0 }]; s.vault = Object.fromEntries(Object.entries(D.makePlan(id).needs).map(([i, n]) => [i, n * k])); };
      fill(1); s.farmLv = lv - 1; g.make(0, id); assert(!s.makers[0].end, `${id} is not made at Lv.${lv - 1}`); assert.match(y.get('toast').textContent, new RegExp('工厂 Lv.' + lv));
      fill(1); s.farmLv = lv; g.make(0, id); assert(s.makers[0].end, `${id} is made at Lv.${lv}`); assert.equal(s.makers[0].n, D.makePlan(id, lv).count, 'YIELD of that level');
      assert(g.ways(id).find(w => w[1] === '加工坊')[2].includes('Lv.' + lv), 'the codex says so');
    }
    // At the earlier level a recipe is made one batch at a time (bulk.upTo is unchanged).
    const vi = recipesOf(5)[0]; s.farmLv = 4; s.makers = [{ end: 0 }, { end: 0 }]; s.vault = Object.fromEntries(Object.entries(D.makePlan(vi).needs).map(([i, n]) => [i, n * 5])); g.make(0, vi, 1, 5); assert(!s.makers[0].end, 'VI in a row waits for Lv.5'); }

  // 2. Copies: own ids, not among the keys of ITEMS, no evolved form, never grown, worth 2900 x 1.1, and a dish with one is ordered least.
  assert.equal(J(D.CURIOS), J(CURIOS));
  const keys = Object.keys(D.ITEMS);
  for (const id of CURIOS) {
    const def = it(id), orig = D.RARES.find(r => r.id === def.curio);
    assert(def && !keys.includes(id) && !Object.keys(D.ITEMS).includes(id + '__up') && !D.ITEMS[id + '__up'], id);
    assert(orig && orig.tab === 'food' && def.curio === 'x_' + id.slice(2) && def.tier === 5 && def.pollution === 0 && def.name.endsWith('·复制'), id);
    assert.equal(def.cat, { c_carrot: 'plant', c_moonfish: 'sea', c_dino_egg: 'meat' }[id]);
    assert.equal(D.growPlan(id), null, 'never grown'); assert.equal(D.getItemBasePrice(id), 3190); assert(D.getStackCap(id) > 1);
    assert.equal(D.dishOrderWeight({ materials: { [id]: 1, rotten_beef: 2 } }), .1); assert.equal(D.dishOrderWeight({ materials: { [id]: 1, rift_steak: 1 } }), .1);
    // Sane for the lab: a range inside the char limit, a peak inside it, a taste row the size of other VI food.
    const [lo, hi] = def.edibleRange, t = D.TASTE[id], k = D.knownTaste(id), vi = D.knownTaste('rift_steak');
    assert(lo >= 0 && lo < def.ediblePeak && def.ediblePeak < hi && hi < def.charLimit, id);
    assert(t.flav.length === 5 && t.tex.length === 4 && t.own && k.hidden === vi.hidden, id + ' taste');
    assert(D.evaluateDish([{ ...D.labItem(id, 2), h: def.ediblePeak }]).edible > D.evaluateDish([{ ...D.labItem(id, 2), h: def.charLimit }]).edible, id + ' cooks best at its peak');
    assert(['carrot_song', 'fish_moon', 'egg_scarf'].includes(def.pic) && D.PACK.places[def.pic], id + ' has a picture of its own');
  }
  assert.equal(D.dishOrderWeight({ materials: { rift_steak: 1 } }), .3); assert.equal(D.dishOrderWeight({ materials: { ember_heart: 1 } }), .5);
  assert(!keys.some(id => D.RARES.some(r => r.id === id)), 'no original is an item');

  // 3 and 4. Copying: only a found original, at factory Lv.5, 16 pieces a batch at every level, ingredients taken, 4 hours.
  { const y = boot(), g = y.g, s = g.state, html = () => y.get('farmActions').innerHTML; s.open.all = true; g.mode('farm'); s.farmLv = 5; s.farmHalls = 1; s.dishes = []; s.rares = [];
    const id = 'c_carrot', plan = D.makePlan(id), fill = k => { s.makers = [{ end: 0 }, { end: 0 }]; s.vault = Object.fromEntries(Object.entries(plan.needs).map(([i, n]) => [i, n * k])); };
    assert.equal(J(plan.needs), J({ p_rift_berry: 6, p_frost_lotus: 4 })); assert.equal(J(D.makePlan('c_moonfish').needs), J({ nebula_eel: 6, sunfin: 4 })); assert.equal(J(D.makePlan('c_dino_egg').needs), J({ m_comet_egg: 6, m_thunder_drum: 4 }));
    for (const lv of [1, 3, 5]) assert.equal(D.makePlan(id, lv).count, 16, 'no YIELD on copies');
    assert(!Object.keys(D.FARM_RECIPES).some(k => CURIOS.includes(k)), 'FARM_RECIPES stays as it was');
    // Not found: not listed, refused, and nothing drops.
    fill(1); g.make(0, id); assert(!s.makers[0].end, 'not found: not copied'); assert.match(y.get('toast').textContent, /还没找到/); assert.equal(s.vault.p_rift_berry, 6);
    g.openMaker(0); y.get('farmTab-plant').onclick(); assert(!html().includes('id="grow-c_carrot"'), 'not listed'); assert(html().includes('找到过的奇珍食材'), 'one quiet line at Lv.5');
    y.get('closeFarm').onclick();
    y.rnd(0); assert.equal(g.curioDrop('cruise', 5), null); assert.equal(g.curioDrop('boss'), null); y.rnd(null);
    // Found: listed, copied, 16 a batch, 80 from five in a row, 4 h each.
    s.rares = ['x_carrot']; fill(1); g.openMaker(0); y.get('farmTab-plant').onclick(); assert(html().includes('id="grow-c_carrot"') && !html().includes('id="grow-c_moonfish"'), 'the found one only'); y.get('closeFarm').onclick();
    g.make(0, id); assert.equal(J([s.makers[0].n, s.makers[0].ms]), J([16, 240 * 60000])); assert.equal(s.vault.p_rift_berry, 0); assert.equal(s.vault.p_frost_lotus, 0);
    now += 240 * 60000 + 1; g.make(0, 'collect'); assert.equal(s.vault[id], 16);
    fill(5); g.make(0, id, 1, 5); assert.equal(J([s.makers[0].n, s.makers[0].ms]), J([80, 5 * 240 * 60000])); for (const k in plan.needs) assert.equal(s.vault[k], 0);
    for (const k in plan.needs) s.vault[k] = plan.needs[k] * 4; g.make(1, id, 1, 5); assert(!s.makers[1].end, 'four batches of ingredients are not five');
    // Stopping early works as for any machine.
    g.ask(async () => true); s.vault = {}; now += 5 * 120 * 60000; await g.stop(0, true); assert.equal(s.vault[id], 40); assert.equal(J(s.makers[0]), J({ end: 0 }));
    // 4. Factory Lv.4: refused.
    s.farmLv = 4; fill(1); g.make(0, id); assert(!s.makers[0].end, 'copies need factory Lv.5'); assert.match(y.get('toast').textContent, /工厂 Lv\.5/);
    g.openMaker(0); y.get('farmTab-plant').onclick(); assert(!html().includes('找到过的奇珍食材'), 'the line waits for Lv.5'); y.get('closeFarm').onclick();
    // Copies are no kinds of their own: the codex and its counts leave them out, the original's entry tells how to copy it, the stock page shows them.
    s.rares = []; s.vault = {}; const book = g.codexBook(true); s.rares = ['x_carrot']; s.vault = { c_carrot: 9 }; if (!s.discoveredItems.includes(id)) s.discoveredItems.push(id);
    const food = g.CODEX.btnCodexMat[0][2](); assert(!food.some(e => CURIOS.includes(e.id)), 'no codex entry of a copy');
    assert.equal(g.codexBook(true).total, book.total); assert.equal(g.codexBook(true).got, book.got + 1, 'the original counts, the copy does not');
    const about = food.find(e => e.id === 'x_carrot').about().join(' '); assert(about.includes(it(id).name) && about.includes('Lv.5') && about.includes('SSS'), about);
    assert(g.stockRows().some(r => r.id === id && r.have === 9), 'the stock page shows it'); assert(g.ways(id).every(w => !w[2].includes('undefined')) && g.ways(id).length === 3); }

  // 5. Drops: cruise 1 % per catch at scan Lv.5 and never below, boss 10 % at 地狱 won by hand with SSS and never otherwise. One of the found ones, evenly.
  { const y = boot(), g = y.g, s = g.state; s.rares = ['x_carrot', 'x_moonfish'];
    const count = (on, lv, n) => { let k = 0; const got = {}; for (let i = 0; i < n; i++) { const c = g.curioDrop(on, lv); if (c) { k++; got[c] = (got[c] || 0) + 1; } } return { share: k / n, got }; };
    const cruise = count('cruise', 5, 200000); assert(Math.abs(cruise.share - .01) < .0015, 'cruise ' + cruise.share);
    assert(!cruise.got.c_dino_egg && Math.abs(cruise.got.c_carrot / cruise.got.c_moonfish - 1) < .2, 'only found ones, evenly: ' + J(cruise.got));
    assert.equal(count('cruise', 4, 50000).share, 0); assert.equal(count('cruise', undefined, 5000).share, 0); assert.equal(count('fight', 5, 5000).share, 0);
    const boss = count('boss', 0, 50000); assert(Math.abs(boss.share - .1) < .01, 'boss ' + boss.share);
    // A catch on the cruise: through the storage box like the rest, and the card shows it. Below 1 % it drops, above it does not.
    const catchAt = (level, r) => { s.boxes = [[]]; s.staging = []; y.rnd(r); g.capture({ itemId: 'rotten_beef', def: D.ITEMS.rotten_beef, tier: 0, tInfo: D.TIERS[0], level, quantity: 2 }); y.rnd(null);
      return [...s.boxes[0], ...s.staging].filter(x => CURIOS.includes(x.id)).reduce((n, x) => n + x.count, 0); };
    assert.equal(catchAt(5, .009), 10); assert(y.get('stageBox').innerHTML.includes(it('c_carrot').name), 'shown on the card');
    assert.equal(catchAt(5, .011), 0); assert.equal(catchAt(4, .005), 0); s.rares = []; assert.equal(catchAt(5, .005), 0, 'nothing while nothing is found'); }
  { const y = boot(), g = y.g, s = g.state, a = y.adv, A = y.A; s.open.all = true; s.rares = ['x_dino_egg']; s.guide.ease = 0;
    s.open.taken = A.BOSSES.flatMap(b => [0, 1, 2, 3].map(k => A.bossKey(b.key, k)));   // first-win gifts are tested in bossgifts.cjs
    const fight = (grade, r, { broken = false, practice = false } = {}) => {
      s.bestTimes = { boss_d3: 50 }; a.raid = 0; a.raidGrade = grade; a.equipBag = []; a.gearWait = []; g.mode('hub'); s.energy = 12;
      y.get(practice ? 'raidTry' : 'raidGo').onclick(); y.run(1); const t = g.target; assert(t && t.boss.grade === grade && !!t.practice === practice, 'the fight started');
      Object.assign(t.battle, { spent: 30000, maxCombo: 25, misses: 0, broken, hits: 30 });
      const had = copies(s); y.rnd(r); t.finish(true, 'slow'); y.rnd(null); const text = y.T.card.text; y.get('advKey0').onclick();
      return { got: copies(s) - had, text };
    };
    const hell = fight(3, .05); assert.equal(hell.got, 10, '地狱 SSS'); assert(hell.text.includes('grade-SSS') && hell.text.includes(it('c_dino_egg').name), 'shown in the result');
    assert.equal(fight(3, .15).got, 0, 'above 10 %');
    const ss = fight(3, .05, { broken: true }); assert(ss.text.includes('grade-SS"') && !ss.got, 'SS: never');
    assert.equal(fight(2, .05).got, 0, '困难: never');
    // 速战 at 地狱 with the best rating SSS: never.
    const key = A.bossKey('boss', 3); s.bestTimes = { [key]: 50 }; s.bestGrades = { [key]: 'SSS' }; s.handWeek = { [key]: A.weekNow(now) }; a.raid = 0; a.raidGrade = 3; a.equipBag = []; a.gearWait = []; a.newGear = []; g.mode('hub'); s.energy = 12;
    const had = copies(s); y.run(12); y.get('raidSweep').onclick(); assert(y.T.card.settle && y.T.card.title === '批量速战', 'the quick win asks');
    y.run(12); y.rnd(.05); y.get('advKey0').onclick(); y.rnd(null); assert.equal(y.T.card.title, '速战完成'); assert.equal(copies(s), had, '速战: never'); y.run(12); y.get('advKey' + (y.T.card.keys.length - 1)).onclick();
    // Last: the first key of a practice result starts the next one.
    assert.equal(fight(3, .05, { practice: true }).got, 0, 'practice: never'); }

  // 6. A save from before (x_carrot found) loads and can copy at once. Copies in the warehouse, the storage box, a running batch and a dish survive a reload.
  { const raw = JSON.parse(fs.readFileSync('tests/saves/v14.13.json', 'utf8')), db = {};
    Object.assign(raw, { rares: [...(raw.rares || []), 'x_carrot'], farmLv: 5, farmHalls: 1, makers: [], vault: { ...raw.vault, p_rift_berry: 6, p_frost_lotus: 4 } });
    db[SAVE] = J(raw);
    const y = boot(db), g = y.g, s = g.state; g.mode('farm'); assert.equal(s.farmLv, 5); assert(s.rares.includes('x_carrot'));
    g.make(0, 'c_carrot'); assert.equal(J([s.makers[0].id, s.makers[0].n]), J(['c_carrot', 16]), 'copies at once');
    s.makers[1] = { id: 'c_moonfish', end: now + 1e6, n: 160, ms: 10 * 240 * 60000 }; s.rares.push('x_moonfish', 'x_dino_egg');
    s.vault.c_moonfish = 7; s.boxes = [[...(s.boxes[0] || []).filter(x => x.y > 3), { uid: 990001, id: 'c_dino_egg', count: 5, x: 0, y: 0, shape: [[0, 0]] }]];
    const dish = { id: 990002, name: '会唱歌的汤', steps: 1, reqLevel: 1, edibleStars: 3, darkStars: 0, methods: ['boil'], utensils: [], materials: { c_carrot: 2, rotten_beef: 1 } };
    s.dishes.unshift(dish); s.menu[dish.id] = { active: true, price: D.getDishMaxPrice(dish) }; g.saveState();
    const z = boot(db).g.state;
    assert.equal(z.vault.c_moonfish, 7); assert.equal(z.boxes[0].filter(x => x.id === 'c_dino_egg').reduce((n, x) => n + x.count, 0), 5);
    assert.equal(J(z.makers.map(m => [m.id, m.n])), J([['c_carrot', 16], ['c_moonfish', 160]]));
    const back = z.dishes.find(d => d.id === dish.id); assert.equal(J(back.materials), J(dish.materials)); assert.equal(z.menu[dish.id].price, D.getDishMaxPrice(dish));
    assert(D.getDishMaxPrice(dish) > D.getItemBasePrice('c_carrot') * 2, 'the price comes from the usual formula');
    const cut = JSON.parse(J(z)); cut.makers[1].n = 1e6; g.normalize(cut); assert.equal(cut.makers[1].n, 160, 'an impossible number is cut to ten batches'); }

  // 7. Never bought or offered: market, traders, the chef, ordering by hand, swap orders, the diner's order to the factory.
  { const y = boot(), g = y.g, s = g.state, C = new Set(CURIOS); s.open.all = true; s.rares = D.RARES.map(r => r.id); s.gold = 1e9; g.mode('farm');
    s.dishes = [{ id: 1, name: '汤', steps: 1, reqLevel: 1, edibleStars: 3, darkStars: 0, materials: { c_carrot: 1, rotten_beef: 1 } }]; s.menu = { 1: { active: true, price: 99 } };
    for (let i = 0; i < 300; i++) { s.market.hourIdx = -1; s.market.offers = []; g.market(); assert(!s.market.offers.some(o => C.has(o.id)), 'market'); }
    for (let i = 0; i < 300; i++) for (const m of D.MERCHANT_TYPES) assert(!g.offer(m, 5).offer.some(o => C.has(o.id)), 'trader');
    for (const id of C) { assert(!g.canOrder(id), 'hand order'); assert.equal(g.orderIn(id, 1), 0); assert.equal(s.vault[id] || 0, 0); }
    assert.equal(g.quote([['c_carrot', 1]]), null, 'the chef finds it nowhere');
    s.swaps = { day: 0, list: [] }; g.swapDay(); for (let i = 0; i < 2000; i++) { s.farmLv = 1 + i % 5; g.reroll(0); assert(!Object.keys(s.swaps.list[0].get).some(id => C.has(id)), 'swap order'); }
    s.vault = {}; for (let i = 0; i < 5; i++) g.lose(s.dishes); assert(!s.farmLost.c_carrot && s.farmLost.rotten_beef > 0, 'the diner does not order it from the factory'); }

  console.log('Curio copies passed: recipes a level earlier, copying, drops, saves and pools');
})().catch(e => { console.error(e); process.exit(1); });
