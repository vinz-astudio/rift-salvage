// Run from the game root: node tests/plating.cjs
// Every vessel and food has a picture, and a recipe of any age turns into one. How it looks: tools/screens/plating-check.mjs.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const c = vm.createContext({ console }); c.window = c;
for (const f of ['data', 'items-extra', 'recipes-ur', 'plating-data', 'plating']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f });
const D = c.RIFT_DATA, G = c.PLATING_DATA, see = d => c.Plating.describe({ id: 'x', ...d }, D);
for (const [id, def] of Object.entries(D.ITEMS)) {
  if (D.isVessel(id)) assert(G.vessel[def.pic], 'no vessel picture: ' + id);
  else if (!D.isSpice(id)) assert.equal(see({ materials: { [id]: 1 } }).foods.length, 1, 'no food picture: ' + id);
}
for (const [n, v] of Object.entries(G.vessel)) { assert(v.dry && v.at && (v.open || v.rim), n); if (v.glass) assert(v.wet && v.glass.length > 20, n + ': the wall is traced, not a few numbers'); }
// A flat vessel never becomes a bowl (the rusty plate of 18 signature dishes did).
for (const r of D.UR_RECIPES) { const own = D.ITEMS[r.vesselId]; assert(own, r.id); if (!own.holdsLiquid) assert(G.vessel[see(r).vessel].open, r.id + ' ' + r.vesselId); }
// Each food shows its own steps. Dishes without the record: all food took every step.
const dish = { vesselId: 'cracked_bowl', methods: ['precision_bake', 'freeze'], materials: { mutant_wagyu: 1, m_frog_back: 1 } }, look = d => see(d).foods.map(f => f.look).join('|');
assert.equal(look({ ...dish, cooked: [{ id: 'mutant_wagyu', s: [0], c: 0 }, { id: 'm_frog_back', s: [1], c: 0 }] }), 'brown:0.38|frost:1');
assert.equal(look(dish), 'brown:0.38,frost:1|brown:0.38,frost:1');
console.log('Plating passed: ' + Object.keys(G.vessel).length + ' vessels, ' + D.UR_RECIPES.length + ' signature dishes');
