const assert = require('node:assert/strict');
const fs = require('node:fs');
require('../data.js');
const D = global.RIFT_DATA;
const css = fs.readFileSync(require.resolve('../styles.css'), 'utf8');
const bg = css.match(/span\.rarity\s*\{[^}]*background:(#[0-9a-f]{6})/i)[1];
function luminance(hex) {
  return hex.slice(1).match(/../g).reduce((sum, pair, i) => {
    const v = parseInt(pair, 16) / 255;
    return sum + [0.2126, 0.7152, 0.0722][i] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  }, 0);
}
for (const [id, label] of ['I','II','III','IV','V','VI'].entries()) {
  const color = D.TIERS[id].color;
  const tag = D.rarity(id);
  assert(tag.includes('>' + label + '<') && tag.includes(color));
  const contrast = (luminance(color) + .05) / (luminance(bg) + .05);
  assert(contrast >= 4.5, label + ' contrast ' + contrast);
  console.log(label, contrast.toFixed(2));
}
assert.equal(D.rarity(undefined), '');
assert.equal(D.RING.rush, 500);

require('../items-extra.js');
require('../recipes-ur.js');
// The collection has 108 recipes: the five ultra-rare ones (never drawn) and 103 that are. ur_22 and ur_25 are retired: still in UR_RECIPES
// (pictures, old saves) and in no count.
assert.equal(D.UR_RECIPES.length, 110); assert.equal(D.COLLECTION.length, 108);
assert.equal(JSON.stringify(D.UR_RECIPES.filter(r => r.retired).map(r => r.id)), '["ur_22","ur_25"]');
assert.equal(JSON.stringify(D.COLLECTION.filter(r => r.rare).map(r => r.id).sort()), JSON.stringify(['ur_03', 'ur_04', 'ur_30', 'ur_cake', 'ur_rice']));
const recipes = D.COLLECTION.filter(r => !r.rare);
assert.equal(recipes.length, 103);
assert.equal(new Set(D.COLLECTION.map(r => r.id)).size, 108);
assert.equal(new Set(D.COLLECTION.map(r => r.name)).size, 108);
assert.equal(D.rarityText(D.rarity(4)), D.rarity(4));
let lastMax = 0;
for (const [tier, count] of [6,10,14,20,26,32].entries()) {
  assert.equal(D.COLLECTION.filter(r => r.tier === tier).length, count);
  const group = recipes.filter(r => r.tier === tier);
  const costs = group.map(r => {
    assert(D.ITEMS[r.vesselId]);
    assert(r.utensils.every(name => D.UTENSILS.some(u => u.name === name)));
    return Object.entries(r.materials).reduce((n,[id,q]) => n + D.getItemBasePrice(id) * q, 0);
  });
  assert(Math.min(...costs) > lastMax);
  lastMax = Math.max(...costs);
}
const known = [];
for(let i=0; i<103; i++) {
  const found = D.drawRecipe(known, .012, () => 0);
  assert(found && !known.includes(found.id));
  known.push(found.id);
}
assert.equal(D.drawRecipe(known, .012, () => 0), null);
assert.equal(D.drawRecipe([], .012, () => .012), null);
assert.deepEqual([D.FLOORS.at(-1).cols, D.FLOORS.at(-1).rows], [18,14]);
