// Run from the game root: node tests/lab.cjs
// Rules of the dish lab: heat adds up over the steps, and the edible value follows from food, mix, spice and craft.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const c = vm.createContext({ console }); c.window = c;
for (const f of ['data', 'items-extra', 'recipes-ur']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c);
const D = c.RIFT_DATA, food = (id, h = 0, m = []) => ({ id, n: 1, h, cold: 0, m });
const best = id => food(id, D.ITEMS[id].ediblePeak), rate = (pot, steps = ['flame']) => D.rateDish(pot, steps);

for (const [id, def] of Object.entries(D.ITEMS)) {
  const at = h => D.labQuality(food(id, h));
  assert.equal(at(def.ediblePeak), 1, id); assert.equal(at(def.charLimit), 0, id);
  let last = def.edibleRange[0] ? 0 : D.LAB.edge - 1e-9;
  for (let h = 0; h <= def.ediblePeak; h += 5) { assert(at(h) >= last - 1e-9, `${id} gets worse on the way to its best heat (${h})`); last = at(h); }
  last = 1;
  for (let h = def.ediblePeak; h <= def.charLimit; h += 5) { assert(at(h) <= last + 1e-9, `${id} gets better past its best heat (${h})`); last = at(h); }
}
// The value is the sum of its four parts, never above 100, and stars follow from it.
const pot = ['rust_potato', 'smog_onion', 'rotten_beef', 'ash_salt'].map(best), r = rate(pot, ['flame', 'boil']);
assert.equal(r.value, r.food + r.mix + r.spice + r.craft); assert.equal(r.edibleStars, Math.floor((r.value + 10) / 20));
assert.equal(r.food, 36); assert.equal(r.mix, 10); assert.equal(r.spice, 3); assert.equal(r.craft, 5);
// More kinds, a seasoning and a new technique each help; the same technique again does not, and neither does burnt food.
assert(rate(pot.slice(0, 2)).value > rate(pot.slice(0, 1)).value);
assert.equal(rate(pot, ['flame', 'boil', 'flame', 'boil']).value, r.value);
const burnt = food('blue_corn', 9999); assert(rate([...pot, burnt], ['flame', 'boil']).value < r.value);
assert.equal(rate([burnt], ['flame', 'boil', 'steam']).value, 0);
assert(rate([best('pure_wagyu')]).value > rate([best('rotten_beef')]).value, 'better food makes a better dish');
// Tough food first, tender food later beats throwing all in at once.
const cook = (stages) => { const p = []; for (const [ids, heat] of stages) { p.push(...ids.map(id => food(id))); D.labApply(p, 'flame'); for (const it of p) D.labHeat(it, heat); } return rate(p).value; };
const hard = 'titan_bone', soft = 'glacier_uni', gap = D.ITEMS[hard].ediblePeak - D.ITEMS[soft].ediblePeak;
assert(cook([[[hard], gap], [[soft], D.ITEMS[soft].ediblePeak]]) > cook([[[hard, soft], D.ITEMS[hard].ediblePeak]]) + 20);
// Techniques work once per ingredient; cold takes up heat first and does not undo it.
const one = food('rotten_beef'); D.labApply([one], 'deep_pickle'); const clean = D.labPollution(one); D.labApply([one], 'deep_pickle');
assert.equal(D.labPollution(one), clean); assert.equal(clean, D.ITEMS.rotten_beef.pollution * .75); assert.equal(one.h, 80);
D.labApply([one], 'freeze'); assert.equal(one.h, 80); D.labHeat(one, 50); assert.equal(one.h, 80); D.labHeat(one, 50); assert.equal(one.h, 100);
// Dark stars: dirtier and more food is darker, cleaning makes it lighter.
assert(rate([best('rotten_beef'), best('rad_fish')]).taint > rate([best('rad_fish')]).taint);
assert(rate([{ ...best('rad_fish'), m: ['purify_spin', 'deep_pickle'] }]).darkStars < rate([best('rad_fish')]).darkStars);
// What a player can reach: grey food four stars at most, blue food five.
const full = tier => { const of = s => Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier === tier && D.ITEMS[id].cat !== 'junk' && !!D.ITEMS[id].isSeasoning === s); return rate([...of(false).slice(0, 5), ...of(true).slice(0, 3)].map(best), ['flame', 'boil', 'steam', 'smoke']); };
assert.equal(full(0).edibleStars, 4); assert.equal(full(2).edibleStars, 5);
console.log('Dish lab rules passed');
