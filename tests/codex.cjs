// Run from the game root: node tests/codex.cjs
// What the codex says about where things come from is what the game does: every source is played many times and compared.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), noop = () => {};
const els = {}, get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, getBoundingClientRect: () => ({ top: 0 }), addEventListener: noop, appendChild: noop };
const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
  localStorage: { getItem: () => null, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
let seed = 7; c.dice = () => (seed = seed * 48271 % 2147483647) / 2147483647;
vm.runInContext('Math.random = () => dice()', c);
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let s = fs.readFileSync(f + '.js', 'utf8');
  if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { state, D, CODEX, ways: itemWays, foes: threats, offer: generateMerchantOffer, market: refreshMaterialMarket, swap: newSwap, holes: pickItemFromCat, tierOf: materialTier, holeOdds, pickTier: pickTierFromExplore, adventure, canOrder, plateDish, normalizeExplore, tasteAbout, likeWords, potLikes, drawCodex, codexView, lab: () => lab };\n})();');
  vm.runInContext(s, c, { filename: f + '.js' });
}
const g = c.game, { D, state } = g, A = c.window.RIFT_ADVENTURE, E = c.window.RIFT_EVENTS, ALL = Object.keys(D.ITEMS);
state.open.all = true;   // this test is about where things come from, not about what the diner's level has opened (tests/unlocks.cjs)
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
assert(way.ember_heart['首领'].includes('普通以上难度') && ALL.filter(id => D.ITEMS[id].tier === 5).every(id => way[id]['首领'].includes('只在地狱')));
// The market, ordering, traders, swap orders and the event.
{ const got = new Set(); for (let h = 1; h < 1500; h++) { state.market.hourIdx = -1; g.market(h * 3600000); state.market.offers.forEach(o => got.add(o.id)); }
  same('食材市场', got); same('订货', ALL.filter(g.canOrder), id => !!way[id]['食材市场']?.includes('指定订货')); }
for (const m of D.MERCHANT_TYPES) { const got = new Set(); for (let i = 0; i < 6000; i++) g.offer(m, 1 + i % 5).offer.forEach(o => got.add(o.id)); same(m.name, got, id => !!way[id]['旅商']?.includes(m.name)); }
// Swap orders bring what the player lacks, so with an empty store everything can come.
const kept = state.vault; state.vault = {};
for (let lv = 1; lv <= 5; lv++) { const got = new Set(); state.farmLv = lv; for (let i = 0; i < 6000; i++) Object.keys(g.swap().get).forEach(id => got.add(id));
  same('交换订单 ' + lv, got, id => Number(/Lv\.(\d)/.exec(way[id]['交换订单'])?.[1] || 9) <= lv); }
state.vault = kept;
{ const got = new Set(); const st = { honors: { got: {} }, discoveredItems: ALL }, offer = t => E.offers(st, t); for (let i = 0; i < 900; i++) { const prize = { week: 9, mark: i % 4 }; st.honors.prizes = [prize]; Object.keys(E.fetchPrize(st, prize, { pick: { item: offer(4)[(i >> 2) % offer(4).length] }, either: { item: offer(5)[(i >> 2) % offer(5).length] } }, c.dice).things).forEach(id => got.add(id)); } same('首领狂想', got); }
// The factory.
same('培育', ALL.filter(id => D.growPlan(id))); same('加工坊', ALL.filter(id => D.makePlan(id)));
for (const id of ALL) if (way[id]['培育']) assert(way[id]['培育'].includes('Lv.' + D.growPlan(id).lv) && way[id]['培育'].includes('样本') === D.ITEMS[id].tier > D.FARM.startTier, id);
// What an unseen product is made of stays a secret.
{ state.discoveredItems = []; state.vault = {}; const text = () => g.ways('pure_wagyu').find(w => w[1] === '加工坊')[2], main = D.ITEMS[D.FARM_RECIPES.pure_wagyu[0]].name; assert(!text().includes(main)); state.discoveredItems.push('pure_wagyu'); assert(text().includes(main)); }
// New finds: a dish that meets a like the codex keeps back records it once, names it on the card, and from then on the codex and the lab count it as known.
// What comes out of the game's vm is compared as JSON text.
{
  const J = JSON.stringify, ids = ALL.filter(i => !D.ITEMS[i].isSeasoning), id = ids.find(i => D.hiddenLikes(i).f), hid = D.hiddenLikes(id), l = hid.f[0], name = D.ITEMS[id].name;
  const spice = ALL.find(s => D.isSpice(s) && D.tasteOf(s).flav.includes(l)), it = D.labItem(id), air = D.labAir([it]), base = D.knownTaste(id);
  const serve = () => { state.labDraft = { pot: [{ ...D.labItem(id), h: D.ITEMS[id].ediblePeak, s: [0] }, { ...D.labItem(spice), s: [0] }], steps: ['flame'], main: '', name: 'finder', vessel: '' }; g.plateDish(); return g.lab().last; };
  const about = () => g.tasteAbout(id).filter(Boolean).join('\n'), card = () => get('labRoot').innerHTML;
  state.finds = {}; state.discoveredItems = [...new Set([...state.discoveredItems, id])];
  assert(g.likeWords(it, air).includes('?×' + base.hidden) && about().includes(`还有 ${base.hidden} 种`) && !about().includes('found-mark'));
  // The first dish finds it: named on the card, counted once, kept in the save.
  const first = serve();
  assert.equal(J(first.fit.finds), J([[id, l]])); assert.equal(first.fit.secret, 1);
  assert(card().includes(`<li><b>${name}</b><span>味道：${D.FLAVORS[l]}</span></li>`), 'the card names the food and the flavour');
  assert.equal(J(state.finds), J({ [id]: { f: l, n: l } }));
  // The same dish again: nothing new, nothing written twice.
  const again = serve();
  assert.equal(J(again.fit.finds), '[]'); assert.equal(again.fit.secret, 0); assert(!card().includes('done-finds')); assert.equal(J(state.finds), J({ [id]: { f: l, n: l } }));
  // The codex entry shows it as found, with the new mark, and the count of hidden likes drops.
  assert(about().includes('found-mark') && about().includes('new-tag'));
  assert.equal(D.knownTaste(id).hidden, base.hidden - 1); assert.equal(about().includes('还有'), base.hidden - 1 > 0);
  assert(g.CODEX.btnCodexMat[0][2]().find(e => e.id === id).fresh);
  assert(!about().includes('undefined') && !/<[a-z]+ [^>]*undefined/.test(about()));
  // The lab: the pot's like tags, the count of the rest and potLikes.
  assert(g.likeWords(it, air).includes(D.FLAVORS[l]) && g.likeWords(it, air).includes('?×') === (base.hidden - 1 > 0)); assert(g.potLikes('flav', [it]).has(l));
  // Looking at the entry takes the new mark away; the finds stay.
  Object.assign(g.codexView, { key: 'btnCodexMat', tab: 'food', cat: '', tier: '', q: '', show: '', open: id });
  g.drawCodex(); assert(state.finds[id].n, 'still marked while it is open'); g.codexView.open = null; g.drawCodex();
  assert.equal(J(state.finds), J({ [id]: { f: l } })); assert(!about().includes('new-tag') && about().includes('found-mark'));
  assert(!g.CODEX.btnCodexMat[0][2]().find(e => e.id === id).fresh);
  // Save and load: the record comes back as it was, and a save without the field loads.
  assert.equal(J(g.normalizeExplore(JSON.parse(JSON.stringify(state))).finds), J({ [id]: { f: l } }));
  assert.equal(J(g.normalizeExplore({}).finds), '{}');
  // A broken field is tolerated, in a save and while playing; letters that are no hidden like of that food do not stay.
  for (const bad of [null, 'junk', 7, [], { [id]: 'x' }, { [id]: null }, { [id]: { f: 5, t: {}, n: [] } }, { [id]: { f: 'zz', t: 'Q', n: 'z' } }, { gone: { f: l } }]) assert.equal(J(g.normalizeExplore({ finds: bad }).finds), '{}', J(bad));
  assert.equal(J(g.normalizeExplore({ finds: { [id]: { f: l + 'Z', t: '?', n: l + 'Q' }, gone: { f: l } } }).finds), J({ [id]: { f: l, n: l } }));
  const kept = state.finds; for (const bad of [null, 'junk', [], 5]) { state.finds = bad; assert.equal(J(D.knownTaste(id)), J(base)); assert(about().length > 0); serve(); assert.equal(J(state.finds), J({ [id]: { f: l, n: l } })); }
  // Every hidden like found: the line about the rest is gone.
  state.finds = { [id]: { f: hid.f, t: hid.t } }; assert(!about().includes('还有') && !g.likeWords(it, air).includes('?×')); state.finds = {};
}
console.log(`Codex passed: ${ALL.length} materials, every source played and compared`);
