// Run from the game root: node tests/lab.cjs
// The hidden edible rules (since v4): every item, building materials too, has an edible char range, a best char and pollution.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const c = vm.createContext({ console }); c.window = c;
for (const f of ['data', 'items-extra', 'recipes-ur']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c);
const D = c.RIFT_DATA, food = (id, h = 0, more = {}) => ({ ...D.labItem(id), h, ...more }), best = id => food(id, D.ITEMS[id].ediblePeak);

// The formula of v4 to v13.35, copied here so that it cannot drift.
function v4(products) {
  let edibleSum = 0, pollSum = 0;
  for (const p of products) {
    const def = D.ITEMS[p.baseId], widen = p.widen || 0, minC = Math.max(0, def.edibleRange[0] - widen), maxC = def.edibleRange[1] + widen;
    if (p.char >= minC && p.char <= maxC) {
      const half = Math.max(10, (maxC - minC) / 2), ratio = Math.max(0.25, 1 - Math.abs(p.char - def.ediblePeak) / (half * 1.4));
      edibleSum += Math.round((def.cat === 'junk' ? 12 : def.tier >= 2 ? 36 : 26) * ratio);
    }
    pollSum += Math.max(0, Math.round(p.pollution));
  }
  const s = v => Math.max(0, Math.min(5, Math.round(v)));
  return [s(edibleSum / 22), s(pollSum / 28)];
}
for (const [id, def] of Object.entries(D.ITEMS)) {
  assert(D.ediblePoints(best(id)) >= 12, id + ' can be edible');
  assert.equal(D.ediblePoints(food(id, def.edibleRange[1] + 1)), 0, id); if (def.edibleRange[0]) assert.equal(D.ediblePoints(food(id, def.edibleRange[0] - 1)), 0, id);
  for (const w of [0, 25, 60]) for (let h = 0; h <= def.charLimit; h += 7) {
    const now = D.evaluateDish([food(id, h, { w })], 1);
    assert.deepEqual([now.edibleStars, now.darkStars], v4([{ baseId: id, char: h, widen: w, pollution: def.pollution }]), `${id} at ${h}`);
  }
}
// Building materials keep their narrow place in the design.
assert.equal(D.ediblePoints(food('broken_glass', 962)), 12); assert.equal(D.ediblePoints(food('broken_glass', 940)), 0);
assert(D.evaluateDish(['tough_leather', 'wet_mud', 'banana_leaf', 'broken_glass'].map(best), 4).edibleStars >= 2);
// One item per step counts, as one main ingredient per step did. The others only add pollution, at 70%.
const three = ['rust_potato', 'smog_onion', 'rad_turnip'].map(best);
assert.equal(D.evaluateDish(three, 1).edibleSum, 26); assert.equal(D.evaluateDish(three, 3).edibleSum, 78);
assert.equal(D.evaluateDish(three, 3).pollSum, Math.round(14 + .7 * (28 + 22)));
// Steps add up: char, tolerance, char limit and cleaning.
const it = food('rotten_beef'); D.labApply([it], 'deep_pickle'); D.labApply([it], 'deep_pickle'); D.labHeat(it, 200);
assert.deepEqual([it.h, it.w, it.p], [280, 80, .5625]); D.labApply([it], 'freeze'); assert.equal(it.h, 200); assert.equal(D.labLimit(it), 675);
// Tough first, tender later beats all at once.
const cook = stages => { const pot = []; for (const [ids, heat] of stages) { pot.push(...ids.map(id => food(id))); D.labApply(pot, 'flame'); for (const x of pot) D.labHeat(x, heat); } return D.evaluateDish(pot, 2).edibleSum; };
assert(cook([[['titan_bone'], 350], [['glacier_uni'], 80]]) > cook([[['titan_bone', 'glacier_uni'], 430], [[], 0]]));
console.log('Hidden edible rules passed');
