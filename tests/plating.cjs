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
// Small vessels holding a lot are repeated: nothing left out, no empty one, the mains apart. A big one stays alone.
const F = (n, q = 1, main = false) => ({ n, q, main, look: '' }), five = [F('a', 1, true), F('b', 1, true), F('c', 3), F('d'), F('e')], deal = (vessel, foods, seed = 4) => c.Plating.share({ vessel, foods, seed }).units.map(u => u.map(f => f.n));
for (let seed = 0; seed < 9; seed++) for (let n = 1; n <= 5; n++) for (const vessel of ['tin_red', 'spoon', 'jar_glass', 'pot']) {
  const units = deal(vessel, five.slice(0, n), seed); assert.equal(new Set(units.flat()).size, n); assert(units.every(u => u.length) && units.length <= 3);
  if (units.length > 1 && n > 1) assert(!units.some(u => u.includes('a') && u.includes('b')), 'two mains in one small vessel');
}
assert.equal(deal('tin_red', [F('a')]).length, 1); assert.equal(deal('tin_red', [F('a', 5)]).length, 2); assert.equal(deal('tin_red', five).length, 3); assert.equal(deal('pot', five).length, 1);
// Two or three vessels stand close together: in the diner (82 across) every foot stays on the table top, 100 x 50.
{
  const src = fs.readFileSync('plating.js', 'utf8'), STAND = vm.runInNewContext(src.match(/const STAND = (.*?);/)[1]), S = 82;
  const wide = vm.runInNewContext(src.match(/\[[.\d]+, [.\d]+\](?=\[units\.length - 2\])/)[0]);
  STAND.slice(1).forEach((spots, n) => { for (const [x, y] of spots) for (const end of [-.33, .33]) {
    const dx = (x - .5 + end * wide[n]) * S, dy = (y - .93) * S + 6 - .06 * S;   // iso-scene.js draws the canvas with .93 of its height 6 below the middle of the top
    assert(Math.abs(dx) / 50 + Math.abs(dy) / 25 <= 1, `${n + 2} vessels: a foot past the edge (${dx.toFixed(1)}, ${dy.toFixed(1)})`);
  } });
}
console.log('Plating passed: ' + Object.keys(G.vessel).length + ' vessels, ' + D.UR_RECIPES.length + ' signature dishes');
