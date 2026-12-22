// Run from the game root: node tests/farm.cjs
// The factory is the slow and certain way to every material: a player who never explores, fights or buys can still fill the codex.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = 1.8e12;
function boot() {
  const els = {}, db = {};
  const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
  vm.runInContext('Date.now = () => wall()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, mode: setMainMode, needs: growNeeds, work: workPlot, upgrade: upgradeFarm };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  return { ...c.game, get state() { return c.game.state; }, get };
}
const J = x => JSON.parse(JSON.stringify(x));
const probe = boot(), { D } = probe, ALL = Object.keys(D.ITEMS), F = D.FARM;

// Every material has a plan, and better ones take longer, give no more, and need a better factory.
for (const id of ALL) { const p = D.growPlan(id); assert(p, id); assert(p.count > p.seed, id + ' pays back its sample'); assert(p.lv <= F.levels.length, id); }
for (let t = 1; t < F.byTier.length; t++) { const a = F.byTier[t - 1], b = F.byTier[t]; assert(b.minutes > a.minutes && b.count <= a.count && b.feed >= a.feed && b.lv >= a.lv, 'tier ' + t); }
assert.equal(D.growPlan('rotten_beef__up'), null, 'evolved finds come from scanning only');
// Every part of an upgrade can be grown one level earlier.
F.levels.forEach((l, i) => { for (const id in l.cost) assert(D.growPlan(id).lv <= i, id + ' for Lv.' + (i + 1)); });

// Starters.
{ const g = boot(), s = g.state; g.mode('farm'); s.farmLv = 5; s.dishes = []; s.discoveredItems = ['rotten_beef'];
  s.vault = { rotten_beef: 2, mutant_rat: 9 };
  assert.deepEqual(J(g.needs('rotten_beef')), { block: '', seed: 0, parents: {}, feed: { mutant_rat: 1 } }, 'a known grey food needs feed only');
  assert.deepEqual(J(g.needs('jerky_beef')).parents, { mutant_rat: 3 }, 'an unseen cyan food starts from three grey ones');
  assert(g.needs('monster_loin').block, 'blue does not start from grey'); assert(g.needs('glow_shrimp').block, 'nor from another kind');
  s.vault = { mutant_rat: 3 }; assert(g.needs('jerky_beef').block, 'one piece is never used twice'); s.vault.mutant_rat = 4; assert.equal(g.needs('jerky_beef').block, '');
  s.vault = { ember_heart: 1, mutant_rat: 9, pure_wagyu: 9 }; assert.deepEqual(J(g.needs('ember_heart')), { block: '', seed: 1, parents: {}, feed: { mutant_rat: 6 } }, 'a sample saves the gold ones');
  s.vault.ember_heart = 0; assert.deepEqual(J(g.needs('ember_heart')).parents, { pure_wagyu: 3 });
  // Food of the menu is not used as a starter.
  s.dishes = [{ id: 1, name: 'd', steps: 1, reqLevel: 1, edibleStars: 1, darkStars: 0, materials: { pure_wagyu: 1 } }]; s.menu = { 1: { active: true, price: 9 } }; assert(g.needs('ember_heart').block);
  s.dishes = []; g.work(1, 'ember_heart'); assert.equal(s.vault.pure_wagyu, 6); assert.equal(s.vault.mutant_rat, 3); assert.equal(s.farm[1].end - now, 180 * 60000);
  assert.match(g.get('farmPlots').innerHTML, /3:00:00/); now += 181 * 60000; g.work(1, 'collect'); assert.equal(s.vault.ember_heart, 2); assert(s.discoveredItems.includes('ember_heart'));
  // The wire that pays for a repair cannot be a starter as well.
  s.vault = { scrap_wire: 3, mutant_rat: 9 }; s.discoveredItems = ['scrap_wire']; g.work(2, 'guitar_case'); assert.equal(s.vault.scrap_wire, 3, 'refused and refunded'); assert.equal(s.farm.length, 2);
}

// A farm-only player from a new save. `hours`: when the factory is visited each day.
function farmOnly(hours, limit = 200) {
  const g = boot(), s = g.state, start = now = 1.8e12 - 1.8e12 % 864e5, seen = {}; g.mode('farm');
  const it = id => D.ITEMS[id], stock = (cat, t) => ALL.filter(k => it(k).cat === cat && it(k).tier === t).reduce((n, k) => n + (s.vault[k] || 0), 0);
  const can = id => D.growPlan(id).lv <= s.farmLv && !g.needs(id).block, kind = (cat, t) => ALL.filter(k => it(k).cat === cat && it(k).tier === t);
  const coming = id => s.farm.reduce((n, p) => n + (p.end && p.id === id ? p.n : 0), 0), left = () => ALL.filter(id => !s.discoveredItems.includes(id) && !coming(id));
  // What to plant to get closer to `id`: itself, or enough of the tier below it, all the way down.
  function towards(id, depth = 0) {
    const { cat, tier } = it(id);
    if (D.growPlan(id).lv > s.farmLv || depth > 5) return null;
    if (can(id)) return id;
    const below = kind(cat, Math.max(0, tier - 1)).filter(k => k !== id).sort((a, b) => (s.vault[b] || 0) - (s.vault[a] || 0));
    if (below.reduce((n, k) => n + coming(k), 0) > 2) return null;   // on its way
    for (const k of below) if (can(k)) return k;
    return tier > 1 && below.length ? towards(below[0], depth + 1) : null;
  }
  for (let day = 0; day < limit; day++) for (const h of hours) {
    now = start + day * 864e5 + h * 36e5;
    for (let i = 0; i < s.farm.length; i++) if (s.farm[i].end && s.farm[i].end <= now) g.work(i, 'collect');
    g.upgrade();
    ALL.forEach(id => { if (s.discoveredItems.includes(id)) seen[it(id).tier] ??= day + 1; });
    seen['lv' + s.farmLv] ??= day + 1;
    if (!left().length && ALL.every(id => s.discoveredItems.includes(id))) return { days: day + 1, seen };
    for (let i = 0; i < 6; i++) {
      if (s.farm[i]?.end) continue;
      if (i > s.farm.length || (i === s.farm.length && (s.vault.scrap_wire || 0) < i - 1)) break;
      const next = F.levels[s.farmLv]?.cost || {}, parts = Object.keys(next).filter(id => (s.vault[id] || 0) + coming(id) < next[id]);
      if (s.farm.length < 6 && (s.vault.scrap_wire || 0) + coming('scrap_wire') < 12) parts.unshift('scrap_wire');
      const goals = [...parts, ...left().sort((a, b) => it(b).tier - it(a).tier)];
      let pick = null; for (const id of goals) if ((pick = towards(id))) break;
      pick ||= can(F.free) ? F.free : null;
      if (pick) g.work(i, pick);
    }
  }
  return { days: null, seen, left: left() };
}
const casual = farmOnly([8, 13, 19, 23]), keen = farmOnly([8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
assert(casual.days && keen.days, 'every material can be grown without leaving the factory: ' + JSON.stringify(casual));
assert(keen.days >= 7, 'the factory stays slow: ' + keen.days);
console.log(`farm: all ${ALL.length} materials from a new save, factory only: ${casual.days} days at 4 visits a day, ${keen.days} at 16`, JSON.stringify({ casual: casual.seen, keen: keen.seen }));
