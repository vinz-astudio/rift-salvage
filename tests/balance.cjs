// Run from the game root: node tests/balance.cjs
// Three ways to materials keep their places. Bosses: a short burst, most per minute, held back by energy. Cruises: several times the
// minutes, more per energy. The factory: no energy, real hours of waiting, and a day of it brings less than a day of energy spent on bosses.
// A quick win (速战) saves time and nothing else: for every energy, at any rating, it pays less than a plain A by hand, less than a cruise,
// and less than 45 % of a fight by hand with the same rating.
// Worth is the list price of what comes in less what goes in.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const c = vm.createContext({ window: {}, console, document: {} }); for (const f of ['data', 'items-extra', 'adventure']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c);
const { RIFT_DATA: D, RIFT_ADVENTURE: A } = c.window, F = D.FARM, V = D.getItemBasePrice, IDS = Object.keys(D.ITEMS).filter(id => !id.endsWith('__up')), avg = a => a.reduce((n, v) => n + v, 0) / a.length;
const tierWorth = (t, cats) => { const all = IDS.filter(id => D.ITEMS[id].tier === t), fit = all.filter(id => !cats || cats.includes(D.ITEMS[id].cat)); return avg((fit.length ? fit : all).map(V)); };
const mix = (lv, cats) => (Array.isArray(lv) ? lv : D.getExploreLevelDef(Math.min(5, lv)).probs).reduce((n, p, t) => n + p / 100 * tierWorth(t, cats), 0), FOOD = ['meat', 'sea', 'plant', 'season'];

// A plain win (rating A) in par time. card: reading the result and starting again.
const card = 25, boss = (lv, grade) => { const all = A.BOSSES.map(b => b.grades[grade]).map(b => { const l = b.loot; return { v: b.own * mix(l, [b.cat]) + (b.count - b.own) * mix(l, FOOD), sec: b.par + 3 + card }; }); return { v: avg(all.map(x => x.v)), sec: avg(all.map(x => x.sec)) }; };
// A cruise: catches until the box is full. An ordinary catch brings about 5 pieces of a kind and 1.5 of seasoning in about 25 seconds, and takes about 3.3 cells of the box, stacks included.
const cruise = (lv, cols) => { const n = cols * 9 / 3.3, each = 5 * mix(lv) + 1.5 * avg(IDS.filter(id => D.ITEMS[id].isSeasoning).map(V)); return { v: n * each / D.BOX_TELEPORT_COST, sec: n * 25, perMin: each / 25 * 60 }; };
const grey = tierWorth(0), farmDay = (lv, plots, t) => [180, 240, 240, 240, 540].reduce((sum, gap) => { const p = F.byTier[t], k = [...(t <= F.bulk.upTo[lv - 1] ? F.bulk.sizes : [1])].reverse().find(k => p.minutes * F.levels[lv - 1].speed * k <= gap); return sum + (k ? plots * k * ((p.count - p.seed) * tierWorth(t, FOOD) - p.feed * grey) : 0); }, 0);
for (const [name, lv, grade, scan, cols, farmLv, plots] of [['new', 1, 0, 1, 8, 1, 4], ['middle', 2, 1, 2, 12, 3, 10], ['late', 3, 2, 3, 18, 5, 18], ['hell', 4, 3, 4, 18, 5, 18]]) {
  const b = boss(lv, grade), z = cruise(scan, cols), day = 4 * D.ENERGY.add * b.v, best = Math.max(...F.byTier.flatMap((p, t) => p.lv <= farmLv ? [farmDay(farmLv, plots, t)] : []));
  console.log(name, 'boss', Math.round(b.v), 'an energy,', Math.round(b.v / b.sec * 60), 'a minute; cruise', Math.round(z.v), 'an energy,', Math.round(z.perMin), 'a minute; a day: bosses', Math.round(day), 'factory at best', Math.round(best));
  assert(b.v / b.sec * 60 > 1.3 * z.perMin, name + ': a boss is the faster way'); assert(z.v > b.v, name + ': a cruise makes more of an energy'); assert(z.sec > 1.5 * b.sec, name + ': and takes longer'); assert(best < day, name + ': the factory is the slow way');
  // The same prices as boss(): own materials of the boss's kind, the rest food. By hand: the count of the rating, as the won branch of a fight rolls it. Per energy.
  const worth = (x, count, own) => own * mix(x.loot, [x.cat]) + (count - own) * mix(x.loot, FOOD), grades = A.BOSSES.map(x => x.grades[grade]);
  const hand = r => avg(grades.map(x => { const count = Math.max(1, Math.round(x.count * A.RATING_MULT[r])); return worth(x, count, Math.min(count, x.own)); })) / A.BOSS_ENERGY;
  const quick = r => avg(grades.map(x => { const p = A.sweepPay(lv, x, r); return worth(x, p.count, p.own); })) / A.SWEEP.energy;
  for (const r of Object.keys(A.RATING_MULT)) {
    assert(quick(r) < b.v / A.BOSS_ENERGY, name + ' ' + r + ': a quick win pays less than a plain A by hand');
    assert(quick(r) < z.v, name + ' ' + r + ': and less than a cruise');
    assert(quick(r) < .45 * hand(r), name + ' ' + r + ': and under 45 % of a fight by hand with the same rating (' + Math.round(quick(r)) + ' / ' + Math.round(hand(r)) + ')');
  }
}
// Rare food: a day of a full factory and a day of bosses in hell bring about as much, so a player who only farms gets there too.
const best = A.GRADES[3], share = t => best.loot[t] / 100, rare = [4, 5].map(t => { const p = F.byTier[t]; return [(p.count - p.seed) * 18 * Math.floor(1440 / (p.minutes * F.levels[4].speed)), share(t) * best.count * 4 * D.ENERGY.add]; });
for (const [farm, bosses] of rare) assert(farm > .5 * bosses && farm < 2.5 * bosses, [farm, bosses].join(' / '));
// Better food waits longer, and beyond the first taste nothing is ready in a few minutes.
for (let t = 1; t < F.byTier.length; t++) assert(F.byTier[t].minutes > F.byTier[t - 1].minutes); assert(F.byTier[0].minutes * F.levels.at(-1).speed >= 10);
assert(F.quick.ids.length <= 5 && F.quick.minutes * 60 === 15 && F.quick.plots * F.quick.count * 4 * grey < .3 * cruise(1, 8).perMin, 'the quick crops never replace playing');
// A lost boss fight always pays less than the poorest win, and nothing for no damage.
for (const b of A.BOSSES.flatMap(b => b.grades)) { assert.equal(A.bossSolace(b, 0), 0); assert(A.bossSolace(b, 1) < Math.round(b.count * .55)); assert(A.bossSolace(b, .5) >= 6); }
assert(D.ENERGY.most >= 2 * D.ENERGY.add && D.ENERGY.most < 3 * D.ENERGY.add, 'twelve hours away lose nothing, a day away does');
console.log('Balance passed: bosses, cruises, factory, quick wins');
