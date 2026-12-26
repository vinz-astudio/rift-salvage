// Run from the game root: node tests/codex.cjs
// What the codex says about where things come from is what the game does: every source is played many times and compared.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), noop = () => {};
const els = {}, get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, getBoundingClientRect: () => ({ top: 0 }), addEventListener: noop, appendChild: noop };
const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
  localStorage: { getItem: () => null, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
let seed = 7; c.dice = () => (seed = seed * 48271 % 2147483647) / 2147483647;
vm.runInContext('Math.random = () => dice()', c);
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'events', 'app']) {
  let s = fs.readFileSync(f + '.js', 'utf8');
  if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { state, D, CODEX, ways: itemWays, foes: threats, offer: generateMerchantOffer, market: refreshMaterialMarket, swap: newSwap, holes: pickItemFromCat, tierOf: materialTier, holeOdds, pickTier: pickTierFromExplore, adventure, canOrder };\n})();');
  vm.runInContext(s, c, { filename: f + '.js' });
}
const g = c.game, { D, state } = g, A = c.window.RIFT_ADVENTURE, E = c.window.RIFT_EVENTS, ALL = Object.keys(D.ITEMS);
const way = Object.fromEntries(ALL.map(id => [id, Object.fromEntries(g.ways(id).map(([, name, text]) => [name, text]))]));
// from: what a source gave in many tries. All of it must be claimed, and all that is claimed must have come.
const same = (name, from, says = id => !!way[id][name]) => assert.deepEqual([...from].sort(), ALL.filter(says).sort(), name);

// Every entry of the codex says how to get it, seen or not, in whole words.
for (const [tab, , list] of Object.values(g.CODEX).flat()) for (const e of list()) {
  const ways = e.ways(); assert(ways.length, tab + ' ' + e.id);
  for (const w of ways) assert(w.length === 3 && w.every(x => typeof x === 'string' && x) && !/undefined|NaN|\[object|：。|：$/.test(w.join('|')), tab + ' ' + e.id + ' ' + w);
}
// Rifts hold everything; where the text names the low scan levels, the higher ones do not have it.
{ const got = new Set(), late = new Set();
  for (let lv = 1; lv <= 5; lv++) for (let i = 0; i < 30000; i++) {
    const id = g.holes(['meat', 'sea', 'plant', 'season', 'junk'][i % 5], g.tierOf(g.pickTier({ probs: g.holeOdds[lv - 1] }, c.dice() * 100), lv, false, c.dice()), Math.floor(c.dice() * 1e6));
    got.add(id); if (lv === 5) late.add(id);
  }
  same('巡航探索', got);
  for (const id of late) assert(!way[id]['巡航探索'].includes('主要在扫描'), id); }
// Ruins: the named stops are those that roll its kind.
for (const id of ALL) { const stops = { meat: ['撬锁'], sea: ['垂钓'], plant: ['撬锁', '采集'], season: ['废墟搜索', '撬锁'], junk: ['废墟搜索', '撬锁'] }[D.ITEMS[id].cat];
  for (const s of [...stops, '遭遇战']) assert(way[id]['巡航探索'].includes(s), id + s); }
// Bosses, by the tables they roll from.
for (const id of ALL) { const { tier, cat } = D.ITEMS[id], text = way[id]['首领'], on = A.GRADES.filter(x => x.loot[tier] > 0);
  assert.equal(!!text, on.length > 0, id); if (!text) continue;
  assert(text.includes(A.BOSSES.find(b => b.cat === cat).name), id); assert.equal(text.includes('其他首领'), cat !== 'junk', id);
  assert.equal(on.length < 4, text.includes('难度'), id); if (on.length < 4) assert(text.includes(on[0].name), id); }
assert(way.ember_heart['首领'].includes('困难以上难度') && ALL.filter(id => D.ITEMS[id].tier === 5).every(id => way[id]['首领'].includes('只在地狱')));
// The market, ordering, traders, swap orders and the event.
{ const got = new Set(); for (let h = 1; h < 1500; h++) { state.market.hourIdx = -1; g.market(h * 3600000); state.market.offers.forEach(o => got.add(o.id)); }
  same('食材市场', got); same('订货', ALL.filter(g.canOrder), id => !!way[id]['食材市场']?.includes('指定订货')); }
for (const m of D.MERCHANT_TYPES) { const got = new Set(); for (let i = 0; i < 6000; i++) g.offer(m, 1 + i % 5).offer.forEach(o => got.add(o.id)); same(m.name, got, id => !!way[id]['旅商']?.includes(m.name)); }
for (let lv = 1; lv <= 5; lv++) { const got = new Set(); state.farmLv = lv; for (let i = 0; i < 6000; i++) Object.keys(g.swap().get).forEach(id => got.add(id));
  same('交换订单 ' + lv, got, id => Number(/Lv\.(\d)/.exec(way[id]['交换订单'])?.[1] || 9) <= lv); }
{ const got = new Set(); const st = { honors: { got: {} }, discoveredItems: ALL }, offer = t => E.offers(st, t); for (let i = 0; i < 900; i++) { const prize = { week: 9, mark: i % 4 }; st.honors.prizes = [prize]; Object.keys(E.fetchPrize(st, prize, { pick: { item: offer(4)[(i >> 2) % offer(4).length] }, either: { item: offer(5)[(i >> 2) % offer(5).length] } }, c.dice).things).forEach(id => got.add(id)); } same('首领狂想', got); }
// The factory.
same('培育', ALL.filter(id => D.growPlan(id))); same('加工坊', ALL.filter(id => D.makePlan(id)));
for (const id of ALL) if (way[id]['培育']) assert(way[id]['培育'].includes('Lv.' + D.growPlan(id).lv) && way[id]['培育'].includes('样本') === D.ITEMS[id].tier > D.FARM.startTier, id);
// What an unseen product is made of stays a secret.
{ state.discoveredItems = []; state.vault = {}; const text = () => g.ways('pure_wagyu').find(w => w[1] === '加工坊')[2], main = D.ITEMS[D.FARM_RECIPES.pure_wagyu[0]].name; assert(!text().includes(main)); state.discoveredItems.push('pure_wagyu'); assert(text().includes(main)); }
console.log(`Codex passed: ${ALL.length} materials, every source played and compared`);
