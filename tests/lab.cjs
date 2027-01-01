// Run from the game root: node tests/lab.cjs
// The hidden edible rules (since v4): every item, building materials too, has an edible char range, a best char and pollution.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const c = vm.createContext({ console }); c.window = c;
for (const f of ['data', 'items-extra', 'recipes-ur']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c);
const D = c.RIFT_DATA, food = (id, h = 0, more = {}) => ({ ...D.labItem(id), h, ...more }), best = id => food(id, D.ITEMS[id].ediblePeak);

// Points of one item, copied here so that they cannot drift. Grey food reaches 3 stars at most, cyan 4, better food 5.
function v4(def, char) {
  const [minC, maxC] = def.edibleRange;
  if (char < minC || char > maxC) return 0;
  const half = Math.max(10, (maxC - minC) / 2), ratio = Math.max(0.25, 1 - Math.abs(char - def.ediblePeak) / (half * 1.4));
  return Math.round((def.cat === 'junk' ? 12 : def.tier >= 2 ? 36 : def.tier ? 26 : 20) * ratio * .55);   // .55: nothing it likes is in the pot
}
// Left alone, every item keeps its own hidden range, best char and pollution.
for (const [id, def] of Object.entries(D.ITEMS)) for (let h = 0; h <= def.charLimit + 40; h += 7) {
  const now = D.evaluateDish([food(id, h)]);
  assert.equal(now.edible, v4(def, h), `${id} at ${h}`); assert.equal(now.pollution, def.pollution, id);
}
// The taste table: complete, clean, and with 1 to 3 likes kept back by the codex.
const OPP = { h: 's', s: 'h', d: 'w', w: 'd', r: 'g', g: 'r' }, likes = [];
for (const [id, def] of Object.entries(D.ITEMS)) {
  const t = D.TASTE[id], k = D.knownTaste(id), base = Math.min(def.tier, 5);
  assert(t && t.flav, id + ' has a taste');
  assert([...t.flav].every(f => D.FLAVORS[f]) && [...t.tex, ...t.own].every(x => D.TEXTURES[x]) && [...t.traits].every(x => D.TRAITS[x]), id);
  for (const x of [t.flav, t.tex, t.own, t.traits]) assert.equal(new Set(x).size, x.length, id);
  if (def.isSeasoning) { assert.equal(t.tex + t.own, '', id); assert.equal(k.hidden, 0); continue; }
  assert(t.own.length, id + ' has a texture of its own');
  // Opposites are liked together only as a pair at the start of the row (outside, inside); the codex always shows both.
  const pair = D.texPair(id); assert([...t.tex].every(x => !t.own.includes(x) && (pair.includes(x) || !t.tex.includes(OPP[x]))), id + ' can have all it likes'); assert(!pair || base >= 3 && k.tex.startsWith(pair), id);
  assert(k.hidden >= 1 && k.hidden <= 3 && k.flav && k.tex, id); assert.equal(t.flav.length + t.tex.length - k.flav.length - k.tex.length, k.hidden, id);
  (likes[base] ||= []).push(t.flav.length + t.tex.length);
}
for (let i = 1; i < 6; i++) assert(Math.min(...likes[i]) > Math.max(...likes[i - 1]), 'better food has more suitable ways');
assert.deepEqual({ ...D.tasteOf('titan_bone__up') }, { ...D.TASTE.titan_bone });
for (const t of Object.keys(D.TEXTURES)) assert(Object.values(D.LAB_METHODS).some(m => m.tex.includes(t)), t);
for (const [t, by] of [['p', 'P'], ['m', 'M'], ['n', 'N']]) for (const x of [t, by]) assert(Object.keys(D.ITEMS).some(id => D.tasteOf(id).traits.includes(x)), x);

const size = (it, pot) => { const r = D.labRange(it, D.labAir(pot)); return r.hi - r.lo; }, wide = (it, ...rest) => size(it, [it, ...rest]);
// Seasoning: the right flavour widens, a wrong one narrows, the same one twice counts once, a burnt one is no help.
const beef = food('jerky_beef', 300), plain = wide(beef), hot = food('smoked_paprika'), sour = food('z_vinegar_rice');
assert(wide(beef, hot) > plain); assert(wide(beef, sour) < plain); assert.equal(wide(beef, hot, food('smoked_paprika')), wide(beef, hot));
assert.equal(wide(beef, food('smoked_paprika', 500)), plain); assert.equal(wide(beef, food('z_vinegar_rice', 999)), plain, 'burnt: no flavour left, good or bad');
// Whatever is tagged numbing numbs, seasoning or not, burnt or not. It never counts for itself, and never adds to another numbing one.
{ const id = Object.keys(D.ITEMS).find(i => D.isSpice(i) && D.tasteOf(i).traits.includes('n') && !D.tasteOf(i).flav.includes('N')); assert(D.labMeets('jerky_beef', D.labAir([beef, food(id)])).N); assert(D.labMeets('jerky_beef', D.labAir([beef, food(id, 999)])).N); }
assert(!D.labMeets('wire_octopus', D.labAir([food('wire_octopus')])).N);
// The words of a tool say the numbers of its technique.
for (const u of D.UTENSILS) { const [m] = u.methods, say = re => u.desc.match(re)?.[1]; for (const [re, v] of [[/（(\d+)焦\/秒/, m.rate], [/上限 ×([\d.]+)/, m.limitMult], [/(?:降低|污染降) (\d+)%/, Math.round((1 - m.pollMult) * 100)]]) if (say(re)) assert.equal(Number(say(re)), v, u.id); }
// An item that is not in the table yet, food or seasoning, cooks on its plain hidden numbers and changes nothing else.
D.ITEMS.new_food = { ...D.ITEMS.jerky_beef }; D.ITEMS.new_spice = { ...D.ITEMS.ash_salt };
{ const it = best('new_food'); for (const m of Object.keys(D.LAB_METHODS)) D.labApply([it], m); it.h = D.ITEMS.new_food.ediblePeak * it.k;
  assert.equal(wide(it, hot, sour, food('rotten_beef')), D.ITEMS.new_food.edibleRange[1] - D.ITEMS.new_food.edibleRange[0]); assert.equal(D.evaluateDish([it, hot]).edible, 26);
  assert.equal(D.evaluateDish([best('new_food')]).pollution, 18); assert.equal(wide(beef, food('new_spice')), plain); assert.equal(D.knownTaste('new_food').hidden, 0); }
delete D.ITEMS.new_food; delete D.ITEMS.new_spice;
// Technique: a liked texture widens, a wrong one narrows, repeating it adds nothing, the first one of an opposite cancels.
const via = (id, ...ways) => { const it = food(id); for (const w of ways) D.labApply([it], w); return it; };
assert(wide(via('jerky_beef', 'boil', 'boil')) > plain); assert.equal(wide(via('jerky_beef', 'boil')), plain); assert(wide(via('jerky_beef', 'grind')) < plain);
assert.equal(wide(via('jerky_beef', 'boil', 'boil', 'boil')), wide(via('jerky_beef', 'boil', 'boil')));
const sides = it => { const t = D.labTextures(it); return [...t.out].sort().join('') + '/' + [...t.inn].sort().join(''); };
// Its own dryness and hardness are inside: the first boil takes them away, the second makes it soft and moist, the third changes nothing. Smoke stays outside.
assert.equal(D.labClash([food('jerky_beef')], 'boil').map(x => x.join('')).join(), 'hs,dw');
for (const [ways, want] of [[[], '/dh'], [['boil'], '/'], [['boil', 'boil'], '/sw'], [['boil', 'boil', 'boil'], '/sw'], [['boil', 'smoke'], 'dh/'], [['smoke'], 'dh/dh'], [['smoke', 'coat'], 'h/dh'], [['boil', 'boil', 'freeze'], '/w']]) assert.equal(sides(via('jerky_beef', ...ways)), want, ways.join());
assert(D.labChanges([via('jerky_beef', 'boil')], 'boil')); assert(!D.labChanges([via('jerky_beef', 'boil', 'boil')], 'boil'));
// Crisp outside and sticky inside live side by side and both count; the letters of a pair count on their own side only.
{ const id = 'pure_wagyu', fit = it => { const r = D.labRange(it, D.labAir([it])); return r.good + '/' + r.bad; };
  assert.equal(D.texPair(id), 'rg'); assert.equal(fit(via(id, 'pan_sear', 'grind')), '2/0'); assert.equal(fit(via(id, 'grind', 'pan_sear')), '2/0');
  const turned = food(id); turned.x = { r: 20, G: 20 }; assert.equal(fit(turned), '0/0'); }
// Every pair can be had without anything wrong, and every hidden texture is found by one technique used at most twice, without Quantum Cook.
{ const plain = Object.keys(D.LAB_METHODS).filter(m => m !== 'quantum_cook'), foods = Object.keys(D.ITEMS).filter(id => !D.isSpice(id) && !id.includes('__')); let pairs = 0;
  for (const id of foods) {
    for (const t of D.hiddenLikes(id).t) assert(plain.some(m => D.evaluateDish([via(id, m, m)]).fit.finds.some(([, l]) => l === t)), id + ' ' + t);
    if (!D.texPair(id)) continue; pairs++;
    assert(plain.some(a => plain.some(b => { const it = via(id, a, b), got = D.labGained(it), r = D.labRange(it, D.labAir([it])); return [...D.texPair(id)].every(t => got[t]); })), id);
  } assert.equal(pairs, 24); }
// Quantum Cook adds what the player knows the food likes, never a hidden texture. With nothing left to add, only its heat works.
{ const id = 'mutant_rat', open = D.knownTaste(id).tex, hid = D.hiddenLikes(id).t, all = () => Object.keys(D.labGained(via(id, ...Array(6).fill('quantum_cook')))).sort().join('');
  assert(hid); assert.equal(all(), [...open].sort().join('')); D.useFinds(() => ({ [id]: { t: hid } })); assert.equal(all(), [...open + hid].sort().join('')); D.useFinds(() => null); }
// However wrong, the best char itself still works; however right, never past the char limit.
for (const [id, def] of Object.entries(D.ITEMS)) if (!def.isSeasoning) {
  const it = best(id), all = ['S', 'W', 'B', 'H', 'T', 'O', 'N'], air = good => ({ ...D.labAir([it]), smelly: good ? [] : ['x'], flav: Object.fromEntries(all.filter(f => D.tasteOf(id).flav.includes(f) === good).map(f => [f, { good: 35, bad: 17 }])) });
  assert(D.ediblePoints(it, air(false)) > 0, id); const r = D.labRange(it, air(true)); assert(r.hi <= Math.max(def.edibleRange[1], def.charLimit) && r.lo >= 0, id); assert.equal(r.good, D.tasteOf(id).flav.length);
}
// Edible stars are the mean of all food; seasonings are left out of the mean.
const mean = (...pot) => D.evaluateDish(pot);
assert.equal(mean(best('rust_potato'), best('p_rad_cabbage')).edible, 12.5); assert.equal(mean(best('rust_potato'), food('p_rad_cabbage', 999)).edible, 5.5);
assert.equal(mean({ ...best('rust_potato'), n: 3 }, food('p_rad_cabbage', 999)).edible, 8.25); assert.equal(mean(best('rust_potato'), food('z_sesame_paste', 999)).edible, 11);
// Timing alone gives 3 stars at most. Three matches give all: 3 stars for grey food, 4 for cyan, 5 above. Each wrong one takes a little (Vinz, 2026-12-26).
const liked = (id, n, bad = 0) => { const it = best(id), t = D.tasteOf(id), all = Object.keys(D.FLAVORS), wrong = all.filter(f => !t.flav.includes(f)).slice(0, bad); for (const x of [...t.tex].slice(0, Math.max(0, n - t.flav.length))) it.x[x] = 20;
  return D.ediblePoints(it, { flav: Object.fromEntries([...[...t.flav].slice(0, n), ...wrong].map(f => [f, { good: 20, bad: 10 }])), smelly: [], numbing: [] }); }, starsOf = pts => Math.round(pts / D.LAB.star);
for (const [id, def] of Object.entries(D.ITEMS)) if (!def.isSeasoning && def.cat !== 'junk') { const full = def.tier >= 2 ? 5 : def.tier ? 4 : 3;
  assert(starsOf(liked(id, 0)) <= 3 && starsOf(liked(id, 3)) === full && liked(id, 2) < liked(id, 3), id); assert(liked(id, 1) > liked(id, 0) && liked(id, 1, 1) < liked(id, 1), id); }
assert(Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier === 1 && !D.isSpice(id) && D.ITEMS[id].cat !== 'junk').every(id => mean(best(id)).edibleStars <= 4)); assert.equal(mean(best('mutant_wagyu')).edibleStars, 3); assert.equal(mean(best('broken_glass')).edibleStars, 1);
// Pollution is a plain sum, seasonings too. Only a remover takes some away.
assert.equal(mean(food('rust_potato'), { ...food('p_rad_cabbage'), n: 2 }, food('z_sesame_paste')).pollution, 14 + 32 + 8);
// Removers do nothing by lying in the same pot, nor in a step without `cancels` (Vinz, 2026-12-26).
assert.equal(mean(food('s_puffer')).pollution, 78); assert.equal(mean(food('s_puffer'), food('z_tea_oil')).pollution, 80);
assert(wide(beef, food('rotten_beef')) < plain); assert.equal(wide(beef, food('rotten_beef'), food('p_white_radish')), wide(beef, food('rotten_beef')));
assert(wide(beef, food('wire_octopus')) < plain); assert(wide(beef, food('wire_octopus'), food('p_milk_shroom')) < plain); assert(wide(beef, hot, food('p_rust_melon')) > plain);
{ const pot = [food('s_puffer'), food('z_tea_oil')]; assert.equal(D.labApply(pot, 'flame').length, 0); assert.equal(pot.map(D.labTraits).join('|'), 'pn|P'); }
// No food takes away what it likes or a seasoning what it brings, and every flavour has removers.
for (const [id] of Object.entries(D.ITEMS)) for (const t of D.tasteOf(id).traits) for (const f of D.REMOVES[t] || '') if (t !== 'N') assert(!D.tasteOf(id).flav.includes(f), id + ' and ' + t);
for (const f of 'SWBHTO') assert(Object.keys(D.ITEMS).filter(id => D.tasteOf(id).traits.includes(f.toLowerCase())).length >= 4, 'removers of ' + f);
// A seasoning works until it looks burnt. Techniques that raise its char limit let it last longer (Vinz's corn, 2026-12-26).
{ const pot = ['blue_corn', 'black_garlic', 'z_butter_cream'].map(id => food(id)); for (const m of ['purify_spin', 'quantum_cook', 'boil']) D.labApply(pot, m); for (const x of pot) D.labHeat(x, 549 - x.h);
  assert(pot.every(D.labFresh)); const { flav } = D.labAir(pot); assert(flav.W.good && flav.O.good); D.labHeat(pot[1], D.labLimit(pot[1]) * .86 - pot[1].h + 1); assert(!D.labAir(pot).flav.W); assert(D.labAir(pot).flav.O.good); }
for (const id of Object.keys(D.ITEMS)) { const top = D.ITEMS[id].charLimit * D.LAB.burnt; assert(D.labFresh(food(id, top - 1)) && !D.labFresh(food(id, top + 1)), id); }
// A raised char limit moves everything together: the same place on the bar scores the same, whatever the limit (Vinz, 2026-12-26).
for (const id of Object.keys(D.ITEMS)) for (const k of [1.1, 1.5, 1.8, 2.21, 4]) for (let r = 0; r <= 1.1; r += .1) {
  const h = Math.round(r * D.ITEMS[id].charLimit); assert.equal(D.ediblePoints(food(id, h * k, { k })), D.ediblePoints(food(id, h)), `${id} ×${k} at ${h}`); }
// Vinz's corn, and freezing before the kiln: the best char is reached, at the same place as without a raised limit.
for (const ways of [['purify_spin', 'quantum_cook', 'boil'], ['cryo_blast', 'kiln_bake']]) for (const [id, def] of Object.entries(D.ITEMS)) {
  const it = food(id); for (const w of ways) D.labApply([it], w); it.h = def.ediblePeak * it.k; const top = D.ediblePoints(it); assert(top > 0 && top === D.ediblePoints({ ...it, h: def.ediblePeak, k: 1 }), id); }
// Techniques that cancel: opposites in the step take each other away for good.
assert.deepEqual(Object.values(D.LAB_METHODS).filter(m => m.cancels).map(m => m.id).sort(), ['boil', 'deep_pickle', 'meld', 'water_bath']);
for (const m of ['boil', 'deep_pickle', 'meld', 'water_bath']) { const pot = [food('s_puffer'), food('z_tea_oil')]; assert.equal(D.labApply(pot, m).join('|'), 'p,P', m); assert.equal(pot.map(D.labTraits).join('|'), 'n|', m); }
{ const pot = [food('s_puffer'), food('z_tea_oil')]; D.labApply(pot, 'meld'); assert.equal(D.evaluateDish(pot).pollution, Math.round(78 * .15 + 2)); D.labHeat(pot[1], 600); assert.equal(D.evaluateDish(pot).pollution, 14);
  pot.push(food('s_puffer')); assert.equal(D.labApply(pot, 'meld').length, 0, 'the remover is used up'); assert.equal(D.evaluateDish(pot).pollution, 14 + 78); }
{ const pot = [food('rotten_beef'), food('z_ginger_juice')]; D.labApply(pot, 'meld'); assert.equal(D.evaluateDish(pot).pollution, Math.round(62 * .35 + 10)); assert.equal(wide(beef, pot[0]), plain, 'no smell left'); }
{ const pot = [food('jerky_beef', 300), food('smoked_paprika'), food('p_rust_melon')]; assert.equal(D.labApply(pot, 'meld').join('|'), 'H,h'); assert.equal(D.labFlavors(pot[1]), ''); assert.equal(size(pot[0], pot), plain);
  assert(size(pot[0], [...pot, food('smoked_paprika')]) > plain, 'new spice works again'); }
// Nothing to cancel: a remover stays on its own item for later. A burnt one is no use. Food against numbness does not cancel itself.
{ const pot = [food('jerky_beef', 300), food('z_ginger_juice')]; assert.equal(D.labApply(pot, 'meld').length, 0); assert.equal(pot.map(D.labTraits).join('|'), '|M'); assert.equal(D.labFlavors(pot[1]), 'H'); }
{ const pot = [food('s_puffer'), food('z_tea_oil', 600)]; assert.equal(D.labApply(pot, 'meld').length, 0, 'burnt'); }
{ const pot = [food('p_milk_shroom')], was = D.labTraits(pot[0]); assert(was.includes('N')); assert.equal(D.labApply(pot, 'meld').length, 0); assert.equal(D.labTraits(pot[0]), was);
  pot.push(food('wire_octopus')); assert.equal(D.labApply(pot, 'meld').join('|'), 'n,N'); assert(!D.labTraits(pot[0]).includes('N') && !D.labTraits(pot[1]).includes('n')); }
assert(D.labOpposed(food('s_puffer'), food('z_tea_oil')) && D.labOpposed(food('z_tea_oil'), food('s_puffer')) && !D.labOpposed(food('p_milk_shroom'), food('p_milk_shroom')));
// Steps add up: char, char limit and cleaning.
const it = food('rotten_beef'); D.labApply([it], 'deep_pickle'); D.labApply([it], 'deep_pickle'); D.labHeat(it, 200);
assert.deepEqual([it.h, it.p], [280, .5625]); D.labApply([it], 'freeze'); assert.equal(it.h, 200); assert.equal(D.labLimit(it), 675);
// Tough first, tender later beats all at once.
const cook = stages => { const pot = []; for (const [ids, heat] of stages) { pot.push(...ids.map(id => food(id))); D.labApply(pot, 'flame'); for (const x of pot) D.labHeat(x, heat); } return D.evaluateDish(pot).edible; };
assert(cook([[['titan_bone'], 350], [['glacier_uni'], 80]]) > cook([[['titan_bone', 'glacier_uni'], 430], [[], 0]]));
// Finds: a hidden like that a dish met is new once. Found, it counts as known; the score and the hidden numbers do not move.
// Values come from another vm in the app tests, here from this one: still compared as JSON text.
{
  const J = JSON.stringify, ids = Object.keys(D.ITEMS), id = ids.find(i => D.hiddenLikes(i).f), hid = D.hiddenLikes(id), l = hid.f[0];
  const spice = ids.find(s => D.isSpice(s) && D.tasteOf(s).flav.includes(l)), pot = () => [best(id), food(spice)];
  let rec = {}; D.useFinds(() => rec);
  const base = D.knownTaste(id), before = D.evaluateDish(pot());
  assert(!base.flav.includes(l) && base.hidden >= 1 && base.found === '' && base.fresh === '');
  assert.equal(J(before.fit.finds), J([[id, l]])); assert.equal(before.fit.secret, 1);
  rec = { [id]: { f: l, n: l } };
  const now = D.knownTaste(id), after = D.evaluateDish(pot());
  assert(now.flav.includes(l) && !now.tex.includes(l)); assert.equal(now.hidden, base.hidden - 1); assert.equal(now.found, l); assert.equal(now.fresh, l);
  assert.equal(J(after.fit.finds), '[]'); assert.equal(after.fit.secret, 0, 'a like that is recorded is not new again');
  assert.equal(J([after.edible, after.pollution, after.edibleStars, after.fit.good, after.fit.bad]), J([before.edible, before.pollution, before.edibleStars, before.fit.good, before.fit.bad]), 'the score does not change');
  // Every hidden like found: nothing is left to count. The hidden range, best char and pollution are not part of what the codex says.
  rec = { [id]: { f: hid.f, t: hid.t } }; assert.equal(D.knownTaste(id).hidden, 0); assert.equal(D.knownTaste(id).found, hid.f + hid.t);
  assert.equal(J(Object.keys(D.knownTaste(id)).sort()), J(Object.keys(base).sort()));
  // A texture is found the same way: the technique gives it, the dish meets it.
  const tid = ids.find(i => D.hiddenLikes(i).t), tl = D.hiddenLikes(tid).t[0], way = Object.values(D.LAB_METHODS).find(m => m.tex.includes(tl) && m.tex !== '?');
  rec = {}; { const it = best(tid); D.labApply([it], way.id); D.labApply([it], way.id); const fit = D.evaluateDish([it]).fit; assert(fit.finds.some(([i, x]) => i === tid && x === tl), 'texture ' + tl); assert.equal(fit.secret, fit.finds.length);
    rec = { [tid]: { t: tl } }; assert(!D.evaluateDish([it]).fit.finds.some(([i, x]) => i === tid && x === tl)); assert(D.knownTaste(tid).tex.includes(tl)); }
  // A broken record changes nothing: wrong types, letters that are not hidden likes of the food, foods that do not exist, a thrown error.
  for (const bad of [null, 'junk', 7, [], { [id]: 'x' }, { [id]: null }, { [id]: { f: 5, t: {}, n: [] } }, { [id]: { f: 'zzz', t: 'Q', n: 'z' } }, { gone: { f: 'S' } }, { [id]: [l] }]) {
    rec = bad; assert.equal(J(D.knownTaste(id)), J(base), J(bad)); assert.equal(J(D.evaluateDish(pot()).fit), J(before.fit));
  }
  D.useFinds(() => { throw new Error('broken'); }); assert.equal(J(D.knownTaste(id)), J(base));
  rec = { [id]: { f: l + l + 'Z', n: 'Z' } }; D.useFinds(() => rec); assert.equal(D.knownTaste(id).flav.split(l).length - 1, 1, 'a letter is never doubled'); assert.equal(D.knownTaste(id).fresh, '');
  D.useFinds(() => null);
}
// The sixth star: sure when every term is met, gone (but almost) when any one is missed, and never without the steps.
{
  const Q = 'quantum_cook', ids = ['s_leviathan_fin', 'p_gold_bamboo', 'p_sun_squash'];
  // Found by the player: else Quantum Cook could not bring the hidden textures.
  D.useFinds(() => Object.fromEntries(ids.map(id => { const h = D.hiddenLikes(id); return [id, { f: h.f, t: h.t }]; })));
  const make = ({ spice = ['z_truffle_salt', 'z_void_nectar'], off = 0, food = ids, more = [] } = {}) => {
    const pot = food.map(id => D.labItem(id)), by = id => pot.filter(x => x.id === id), steps = [], step = (m, on, h) => { D.labApply(on, m); steps.push(m); for (const x of on) D.labHeat(x, h); };
    for (const h of [500, 500, 275]) step(Q, pot, h); step('boil', by(ids[0]), 1152); step('precision_bake', by(ids[2]), 495);
    pot[0].h += off * D.labLimit(pot[0]); pot.push(...[...spice, ...more].map(id => D.labItem(id))); return { pot, steps };
  }, judge = ({ pot, steps }, s = steps) => { const r = D.evaluateDish(pot, s); return [r.edibleStars, r.almost].join(); };
  for (let i = 0; i < 3; i++) assert.equal(judge(make()), '6,false');
  assert.equal(judge(make(), []), '5,true'); assert.equal(judge(make(), [Q, Q, 'boil']), '5,true', 'techniques');
  assert.equal(judge(make({ off: .05 })), '5,true', 'char'); assert.equal(judge(make({ food: ids.slice(0, 2) })), '5,true', 'kinds');
  assert.equal(judge(make({ spice: ['z_truffle_salt', 'z_maple_drop'] })), '5,true', 'a like is missing');
  { const p = make(); p.pot[0].a += 6; assert.equal(judge(p), '5,true', 'pollution'); p.pot[0].h += .05 * D.labLimit(p.pot[0]); assert.equal(judge(p), '5,false', 'two short'); }
  assert(!judge(make({ food: [...ids, 'broken_glass'] })).startsWith('6'), 'building material');
  // Its price: above 5 stars, never above the dearest ultra-rare dish, never below the same dish with 5.
  const top = Math.max(...D.UR_RECIPES.filter(r => r.edibleStars > 5).map(r => D.getDishMaxPrice(r))), at = (s, n, ur = false) => D.calcSuggestedPrice(s, 5, ur, Object.fromEntries(ids.map(id => [id, n])));
  assert.equal(top, 4590); assert(at(6, 1) > at(5, 1) && at(6, 1) === at(6, 1, true)); assert(at(6, 2) <= top || at(6, 2) === at(5, 2)); assert.equal(at(6, 5), at(5, 5));
}
console.log('Hidden edible rules passed');

// The five steps of the lab (D.LAB_STEPS): a rule that has not opened never costs anything.
{ const early = D.labRules(1), mid = D.labRules(3);
  const onFlame = ids => { const pot = ids.map(id => D.labItem(id)); D.labApply(pot, 'flame'); for (const it of pot) it.h = D.ITEMS[it.id].ediblePeak; return pot; };
  // A strong smell narrows nothing before the traits, and the dish gets one skull at most.
  { const pot = onFlame(['blue_corn', 'oil_clam']); assert(D.evaluateDish(pot, ['flame'], early).edible > D.evaluateDish(pot, ['flame']).edible, 'no smell yet');
    const dirty = onFlame(['crow_wing', 'ash_salt']); assert(D.evaluateDish(dirty, ['flame']).darkStars >= 2); assert.equal(D.evaluateDish(dirty, ['flame'], mid).darkStars, 1, 'nobody is poisoned before pollution is taught'); }
  // A texture it does not like costs nothing before step 3; one it likes counts all along.
  { const pot = [D.labItem('jerky_beef')]; D.labApply(pot, 'grind'); pot[0].h = D.ITEMS.jerky_beef.ediblePeak;
    assert(D.evaluateDish(pot, ['grind']).fit.bad > D.evaluateDish(pot, ['grind'], early).fit.bad);
    assert.equal(D.evaluateDish(onFlame(['blue_corn']), ['flame'], early).fit.good, D.evaluateDish(onFlame(['blue_corn']), ['flame']).fit.good); }
  // Each step is left by a dish that earns it, or by the count of dishes made.
  const dish = (edibleStars, methods = ['flame']) => ({ edibleStars, methods });
  assert.equal(D.LAB_STEPS.map(s => s.made).join(), '3,6,10,15');
  assert(D.LAB_STEPS[0].by(dish(2)) && !D.LAB_STEPS[0].by(dish(1)) && D.LAB_STEPS[1].by(dish(3)) && !D.LAB_STEPS[2].by(dish(3)) && D.LAB_STEPS[2].by(dish(3, ['boil'])) && D.LAB_STEPS[3].by(dish(4)) && !D.LAB_STEPS[3].by(dish(3)));
}
console.log('Lab steps passed');
