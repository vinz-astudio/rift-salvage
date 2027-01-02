// Run from the game root: node tests/menu.cjs
// A restaurant tick must not replace the price field while the player is typing in it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const elements = {};
const get = id => elements[id] ??= {
  classList: { contains: () => id === 'drawer', toggle: noop, add: noop, remove: noop },
  style: {}, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop
};
const document = { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null };
const c = vm.createContext({
  window: { addEventListener: noop }, navigator: { userAgent: '' }, document,
  localStorage: { getItem: noop, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop,
  requestAnimationFrame: noop, cancelAnimationFrame: noop, performance, console
});
for (const file of ['data', 'items-extra', 'recipes-ur', 'feedback','adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    openWindow = 'menu'; pageOf.menu = 'price';
    globalThis.game = { state, D, normalizeExplore, grantStove, dishMethods, refitOrders, renderRestaurantMenu, renderMaterialMarket, runMethod, afterStep, goesOn, plateDish, likeTags, wayTip, texTags, beginStep, flavTags, doneness, willCancel, showLab: () => { pageOf.menu = 'lab'; }, showPrice: () => { openWindow = 'menu'; pageOf.menu = 'price'; }, closeDrawer, drawWindow, lab: () => lab, wip: () => wip(), tick: stepRestaurantTick };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const { state, tick, D, normalizeExplore, renderRestaurantMenu } = c.game;
require('./saves/older.cjs')(state, D); state.upgrades.thrift = 0;   // these checks count every ingredient
// Guest arrival depends on reputation (checked at the end). The older checks below want a guest at every free seat at once.
const footfall = D.FOOTFALL.perHour, rival = D.FOOTFALL.rival; D.FOOTFALL.perHour = () => 3600; D.FOOTFALL.rival = 0;
// Guests walk to a table first. Tick until the first of them sits.
const untilSeated = () => { for (let i = 0; i < 20 && !state.seats.some(Boolean); i++) tick(); return state.seats.find(Boolean); };
state.dishes = [{ id: 1, name: 'test', reqLevel: 1, edibleStars: 1, darkStars: 0, materials: { rotten_beef: 1 } }];
state.menu = { 1: { active: true, price: 20 } };

let renders = 0, html = '';
Object.defineProperty(get('restMenuPane'), 'innerHTML', { get: () => html, set: v => { html = v; renders++; } });
function ticks(focused) {
  document.activeElement = focused;
  renders = 0;
  // A growing gather timer marks every tick as changed.
  for (let i = 0; i < 5; i++) { state.autoGatherSec = 1; tick(); }
  return renders;
}
assert.equal(ticks({ matches: () => false }), 5, 'menu refreshes when no price field is focused');
assert.equal(ticks({ matches: sel => sel === '[data-price-dish]' }), 0, 'menu was rebuilt while a price was being typed');
assert.equal(ticks(null), 5, 'menu refresh resumes after typing');
assert(html.includes('data-price-dish="1"'));
assert(html.includes(`<span class="dish-mat">${D.rarity(D.ITEMS.rotten_beef.tier)}<span>`), 'the rarity stands in front of each ingredient');
get('restMenuPane').querySelectorAll = sel => sel === '.dish-stock[open]' ? [{ dataset: { stockId: '1' } }] : [];
renderRestaurantMenu();
assert(html.includes('data-stock-id="1" open'), 'an expanded recipe stays open across menu updates');
assert(html.includes('class="price-strip"') && html.includes('class="rule-fold menu-help"'));
get('restMenuPane').querySelectorAll = () => [];
console.log('Menu price field survives restaurant ticks');

// Price cap: what the food and the stars are worth, on input and in older saves.
const dish = state.dishes[0], ur = { id: 'ur', isUR: true, name: 'ur', reqLevel: 1, edibleStars: 5, darkStars: 0, steps: 5, materials: { rotten_beef: 1 } };
const max = D.getDishMaxPrice(dish);
assert.equal(max, D.calcSuggestedPrice(1, undefined, false, dish.materials));
{ // Food that costs 100 sells for 110 with one star, 120 with three and 130 with five. Fine food cooked badly sells at a loss.
  const grey = { rotten_beef: 20 }, gold = { [Object.keys(D.ITEMS).find(id => D.ITEMS[id].tier === 4)]: 1 }, share = (stars, m) => Math.round(D.calcSuggestedPrice(stars, 1, false, m) / D.dishWorth(m) * 100);
  assert.deepEqual([1, 2, 3, 4, 5].map(n => share(n, grey)), [110, 115, 120, 125, 130]); assert(share(0, grey) < 100);
  assert.deepEqual([0, 1, 3, 5].map(n => share(n, gold)), [50, 90, 120, 130]);
  // The traders are fair, an order costs more, and more again with every lot. A bigger diner gets bigger lots.
  for (const id of ['rotten_beef', 'mutant_wagyu']) for (let lv = 1; lv <= 5; lv++) assert(D.getMerchantSellPrice(id, lv) <= D.orderPrice(id, 0));
  const rare = Object.keys(D.ITEMS).find(id => D.ITEMS[id].tier === 3 && D.ITEMS[id].cat === 'meat'); assert(D.orderPrice(rare, 0) > D.getDishMaxPrice({ edibleStars: 1, materials: { [rare]: 1 } }), 'a one-star dish of rare ordered food loses money'); assert(D.orderPrice(rare, 0) > D.getMerchantSellPrice(rare, 1)); assert(D.orderCost('mutant_wagyu', 0, 300) > D.orderCost('mutant_wagyu', 0, 300, 0, 5));
}
const field = { dataset: { priceDish: '1' } };
get('restMenuPane').querySelectorAll = sel => sel === '[data-price-dish]' ? [field] : [];
state.rep = 9999;
renderRestaurantMenu();
for (const [typed, saved] of [[max + 500, max], [max, max], [7, 7], ['', 1]]) {
  field.value = typed; field.onchange();
  assert.equal(state.menu[1].price, saved);
}
assert(html.includes('设为最高<b>' + D.money(max) + '</b>'));
// Low reputation lowers the limit. The price the owner set is kept and comes back with the reputation.
const button = { dataset: { priceTop: '1' } }, rich = { ...dish, edibleStars: 5, steps: 5, materials: { rotten_beef: 9 } };
get('restMenuPane').querySelectorAll = sel => sel === '[data-price-dish]' ? [field] : sel === '[data-price-top]' ? [button] : [];
state.dishes = [rich]; state.menu[1].price = 1; renderRestaurantMenu();
button.onclick(); const full = D.getDishMaxPrice(rich);
assert.equal(state.menu[1].price, full, 'one tap sets the highest price');
state.rep = 10; const low = D.getMaxAcceptablePrice(10); assert(low < full);
assert.equal(D.getMenuPrice(rich, state.menu[1], 10), low); assert.equal(D.getMenuPrice(rich, state.menu[1], 9999), full);
renderRestaurantMenu(); assert(html.includes(`value="${low}"`) && html.includes('名声不足'));
field.value = full; field.onchange(); assert.equal(state.menu[1].price, low, 'typing cannot pass the reputation limit');
state.menu[1].price = 1; button.onclick(); assert.equal(state.menu[1].price, low);
// One key on the menu board sets every dish, also those off sale, and rests when nothing can be raised.
state.rep = 9999; state.dishes = [rich, { ...rich, id: 2 }]; state.menu[1].price = 1; state.menu[2] = { active: false, price: 1 }; renderRestaurantMenu();
assert.equal(get('btnTopAll').disabled, false); get('btnTopAll').onclick();
assert.deepEqual([state.menu[1].price, state.menu[2].price, state.menu[2].active, get('btnTopAll').disabled], [full, full, false, true]); delete state.menu[2];
assert(/id="menuBoard"[\s\S]*?id="btnTopAll"[\s\S]*?<\/section>/.test(fs.readFileSync('index.html', 'utf8')), 'on the board, in sight without scrolling');
state.dishes = [dish]; state.rep = 9999;
const old = normalizeExplore({ dishes: [dish, ur], menu: { 1: { active: true, price: 5000 }, ur: { active: false, price: 9 } } });
assert.equal(old.menu[1].price, max);
assert.equal(old.menu[1].active, true);
assert.equal(old.menu.ur.price, 9);
normalizeExplore({});
console.log('Dish price cap passed');

// Stock: every dish pays for its ingredients.
const { runMethod, afterStep, goesOn, plateDish, lab, wip } = c.game;
Object.assign(state, { rep: 100, layout: [{ id: 'f_scrap_table', x: 1, y: 1 }, { id: 'f_scrap_table', x: 3, y: 1 }], vault: { cracked_bowl: 4, rotten_beef: 3 }, guests: [], seats: Array(8).fill(null), events: [] });
state.dishes = [dish]; state.menu = { 1: { active: true, price: 5 } };
let cooked = 0;
for (let i = 0; i < 25; i++) { const was = [...state.seats]; tick(); state.seats.forEach((x, k) => { if (x && x !== was[k]) cooked++; }); }
assert(cooked <= 3 + 2, 'more dishes than ingredients: ' + cooked);
state.seats.fill(null); state.guests = []; state.vault = { cracked_bowl: 4 }; state.autoGatherSec = 0; state.events = []; state.errand = null; state.shut = false; state.gold = 0;
tick();
assert(state.guests.length, 'guests cannot know that the pantry is empty');
for (let i = 0; i < 11; i++) { tick(); if (i < 10) assert(state.seats.every(x => !x?.dishName), 'cooked with no ingredients'); }
assert(state.events.some(e => e.includes('自动采集带回')), 'free supplies must be announced');
state.seats.fill(null); state.guests = []; state.dishes = [{ ...dish, materials: {} }]; state.vault = { cracked_bowl: 4 };
for (let i = 0; i < 20; i++) tick();
assert(state.seats.every(x => !x), 'a recipe without ingredients must not cook');
renderRestaurantMenu();
assert(html.includes('请重新研发'));
// The restaurant used the chosen item while the player was still cooking.
const pick = (id, n = 1) => wip().pot.push({ ...D.labItem(id, n), raw: true });
state.labStep = D.LAB_ALL;   // every technique, several steps to a dish (D.LAB_STEPS)
lab().method = 'quick_cure'; pick('rotten_beef'); state.vault = { cracked_bowl: 1, rotten_beef: 0 };
runMethod();
assert.equal(wip().pot.length, 0); assert.equal(wip().steps.length, 0);
state.vault.rotten_beef = 3; pick('rotten_beef', 2); runMethod();
assert.equal(state.vault.rotten_beef, 1); assert.equal(wip().steps.join(), 'quick_cure'); assert.equal(wip().pot[0].h, 25);
runMethod(); assert.equal(wip().steps.length, 2, 'each run is a step'); assert.equal(wip().pot[0].h, 50);
assert.equal(state.vault.rotten_beef, 1, 'food is paid for once');
// A half-done dish is part of the save. Broken entries are dropped.
const kept = normalizeExplore({ labDraft: { ...JSON.parse(JSON.stringify(wip())), steps: ['quick_cure', 'nope'], extra: 1, vessel: 'x' } }).labDraft;
assert.equal(kept.steps.join(), 'quick_cure'); assert.equal(kept.vessel, ''); assert.equal(kept.pot[0].h, 50);
assert.equal(normalizeExplore({ labDraft: { pot: [{ id: 'gone' }, null], steps: 5 } }).labDraft.pot.length, 0);
// The first food is the main ingredient: it leads the recipe and names the dish. The player may choose another; seasonings never lead.
for (const [main, lead] of [['', 'rotten_beef'], ['rad_fish', 'rad_fish'], ['ash_salt', 'rotten_beef']]) {
  const half = JSON.parse(JSON.stringify(wip())), had = { ...state.vault }, dishes = state.dishes, menu = { ...state.menu };
  Object.assign(state.vault, { ash_salt: 1, rotten_beef: 1, rad_fish: 1 });
  Object.assign(wip(), { pot: [], steps: ['quick_cure'], main, name: '' }); for (const id of ['ash_salt', 'rotten_beef', 'rad_fish']) pick(id);
  plateDish();
  assert.equal(Object.keys(state.dishes[0].materials)[0], lead); assert.equal(Object.keys(state.dishes[0].materials).at(-1), 'ash_salt'); assert(state.dishes[0].name.includes(D.ITEMS[lead].name));
  assert.equal(state.dishes[0].cooked[0].id, lead);   // the picture puts it in front
  state.labDraft = half; state.vault = had; state.dishes = dishes.filter(d => d !== state.dishes[0]); state.menu = menu;
}
// Food added after the last step goes on the plate raw and is paid for when serving.
state.dishes = []; pick('rotten_beef'); plateDish();
const made = state.dishes[0];
assert.equal(made.materials.rotten_beef, 3); assert.equal(state.vault.rotten_beef, 0); assert.equal(made.methods.join(), 'quick_cure,quick_cure'); assert.equal(made.steps, 2);
assert.equal(state.menu[made.id].price, D.calcSuggestedPrice(made.edibleStars, 2, false, made.materials)); assert.equal(wip().pot.length, 0);
// The lab page says what the rules do. Random pots, step by step: every lit like, every word and every forecast is checked against data.js.
{
  const { likeTags, flavTags, doneness, willCancel } = c.game, count = (s, cls) => s.split(`tag ${cls}"`).length - 1, plain = x => JSON.stringify(x);
  const all = Object.keys(D.ITEMS), ways = Object.values(D.LAB_METHODS), half = JSON.parse(plain(wip())), had = { ...state.vault }, tools = state.unlockedUtensils;
  let seed = 7; const rnd = n => (seed = seed * 16807 % 2147483647) % n;
  state.unlockedUtensils = D.UTENSILS.map(u => u.id);
  for (let round = 0; round < 400; round++) {
    Object.assign(wip(), { pot: [], steps: [] });
    for (let step = 0; step < 4; step++) {
      for (let k = 0; k < 2; k++) { const id = all[rnd(all.length)]; if (!wip().pot.some(x => x.id === id)) { state.vault[id] = 9; pick(id); } }
      wip().pot.forEach(it => { if (!it.raw) { if (rnd(4)) delete it.off; else it.off = true; } });
      const m = ways[rnd(ways.length)], fire = m.kind === 'manual_heat'; lab().method = m.id; lab().target = 10 + rnd(400);
      if (!fire) { const pairs = m.cancels ? willCancel() : [], seen = afterStep(), was = wip().pot.map(it => D.labTraits(it) + '/' + D.labFlavors(it)); runMethod();
        wip().pot.forEach((it, i) => { assert.equal(plain([it.h, it.k, it.p, it.x]), plain([seen[i].h, seen[i].k, seen[i].p, seen[i].x]), 'forecast'); if (!pairs.length || it.off) assert.equal(D.labTraits(it) + '/' + D.labFlavors(it), was[i], 'nothing cancelled'); }); }
      else { D.labApply(wip().pot.filter(it => !it.off), m.id); for (const it of wip().pot) { delete it.raw; if (!it.off) D.labHeat(it, 60 + rnd(300)); } wip().steps.push(m.id); }
      const pot = wip().pot, air = D.labAir(pot), lit = new Set();
      for (const it of pot) {
        assert.equal(doneness(it)[0] === 'burnt', !D.labFresh(it), 'the word and the rule');
        if (D.isSpice(it.id)) { const n = count(flavTags(it), 'flav'); assert.equal(n, D.labFresh(it) ? D.labFlavors(it).length : 0); if (n) [...D.labFlavors(it)].forEach(f => lit.add(f)); continue; }
        const r = D.labRange(it, air); const tags = likeTags(it, air), halves = tags.split('class="got"').length - 1;
        // A pair is one tag, green when both halves are met; each half also lights up by itself.
        assert.equal(count(tags, 'yes') - (halves === 2) + halves, r.good - r.secret, it.id + ': lit likes');
      }
      assert.equal([...lit].sort().join(), Object.keys(air.flav).sort().join(), 'lit flavours are the flavours of the pot');
      const back = normalizeExplore({ labDraft: JSON.parse(plain(wip())) }).labDraft; assert.equal(plain(D.evaluateDish(back.pot)), plain(D.evaluateDish(pot)), 'saved and loaded');
    }
  }
  state.labDraft = half; state.vault = had; state.unlockedUtensils = tools;
}
// Its own hardness is inside: the first boil takes it away, lighting the same fire again is a new step and makes it soft, and once more only goes on heating.
{
  const { wayTip, texTags, beginStep } = c.game, half = wip(), tools = state.unlockedUtensils, had = { ...state.vault }; state.unlockedUtensils = D.UTENSILS.map(u => u.id);
  state.labDraft = { pot: [], steps: [], main: '', name: '', vessel: '' }; state.vault = { cracked_bowl: 1, mutant_rat: 2 }; pick('mutant_rat'); lab().method = 'boil'; const boil = D.LAB_METHODS.boil;
  assert(texTags(boil).includes('+里软') && texTags(D.LAB_METHODS.kiln_bake).includes('+外硬'));
  assert(wayTip(boil).includes('会抵消：硬 × 软')); beginStep(boil); assert.equal(wip().steps.join(), 'boil'); assert.equal(D.labTextures(wip().pot[0]).inn.join(''), 'w');
  assert(!wayTip(boil).includes('会抵消')); beginStep(boil); assert.equal(wip().steps.join(), 'boil,boil'); assert.equal([...D.labTextures(wip().pot[0]).inn].sort().join(''), 'sw');
  beginStep(boil); assert.equal(wip().steps.length, 2, 'the same fire goes on');
  wip().pot = [{ ...D.labItem('mutant_rat'), s: [7] }]; D.labApply(wip().pot, 'boil'); wip().steps = Array(7).fill('freeze').concat('boil'); assert(goesOn('boil'), 'the last step can still be heated'); wip().steps = ['boil'];
  // Quantum Cook never tells that a hidden like is left.
  wip().pot = [D.labItem('mutant_rat')]; const Q = D.LAB_METHODS.quantum_cook; assert(texTags(Q).includes('补一种已知喜欢的口感')); for (let i = 0; i < 6; i++) D.labApply(wip().pot, Q.id); assert(texTags(Q).includes('没有已知的口感可补'));
  // A pot saved before there were sides: each texture goes to the side where it counts, and what it drove out stays gone.
  const old = (id, x) => normalizeExplore({ labDraft: { steps: ['boil'], pot: [{ id, n: 1, h: 9, k: 1, p: 1, a: 0, x }] } }).labDraft.pot[0];
  assert.equal(JSON.stringify(old('mutant_rat', { s: 20, c: 10 })), JSON.stringify({ ...D.labItem('mutant_rat'), h: 9, s: [0], x: { s: 20, C: 10 }, gone: 'h' })); assert.equal(Object.keys(D.labGained(old('pure_wagyu', { r: 5, g: 5 }))).sort().join(''), 'gr');
  state.labDraft = half; state.unlockedUtensils = tools; state.vault = had;
}
// Food set aside is left alone by a step: no char, no texture, no record of it. Everything joins unless it is set aside.
{
  const [A, B] = ['rotten_beef', 'mutant_wagyu'], at = i => wip().pot[i]; state.unlockedUtensils = D.UTENSILS.map(u => u.id); state.vault = { cracked_bowl: 1, [A]: 9, [B]: 9 };
  lab().method = 'precision_bake'; lab().target = 100; pick(A); runMethod(); assert.equal(at(0).h, 100);
  const was = JSON.stringify(at(0)); lab().method = 'freeze'; afterStep(); assert.equal(JSON.stringify(at(0)), was, 'the forecast changes nothing');
  at(0).off = true; pick(B); const seen = afterStep(); assert.equal(seen[0].h, 100); runMethod();
  const { off, ...rest } = at(0); assert(off); assert.equal(JSON.stringify(rest), was, 'set aside: untouched'); assert.equal(at(1).s.join(), '1'); assert(!at(0).x.h && at(1).gone === 's' && at(0).gone === 'w');
  // Saved and loaded in the middle: who is set aside and who took which step stay.
  const back = normalizeExplore({ labDraft: JSON.parse(JSON.stringify(wip())) }).labDraft; assert.equal(back.pot[0].off, true); assert.equal(back.pot.map(x => x.s.join()).join('|'), '0|1');
  // A pot from before: all of it took every step.
  const older = normalizeExplore({ labDraft: { steps: ['flame', 'boil'], pot: [{ id: A, n: 1, h: 9 }, { id: B, n: 1, raw: true }] } }).labDraft; assert.equal(older.pot.map(x => x.s.join()).join('|'), '0,1|'); assert(!older.pot.some(x => x.off));
  // The same fire goes on only under the same food; other food is a new step.
  delete at(0).off; D.labApply(wip().pot, 'flame'); wip().steps.push('flame'); at(0).s.push(2); at(1).s.push(2); assert(goesOn('flame')); at(1).off = true; assert(!goesOn('flame')); assert(!goesOn('boil')); at(0).off = true; assert(!goesOn('flame'));
  const n = wip().steps.length; lab().method = 'freeze'; runMethod(); assert.equal(wip().steps.length, n, 'nothing to work on: no step');
  plateDish(); const [dish] = state.dishes; assert.equal(JSON.stringify(dish.cooked.map(x => [x.id, x.s])), JSON.stringify([[A, [0, 2]], [B, [1, 2]]])); assert.equal(dish.methods.join(), 'precision_bake,freeze,flame');
}
assert.equal(c.game.dishMethods({steps:3,utensils:['拼装煮锅','温控烘烤机']}).join(),'boil,boil,precision_bake');
const gifts = D.UTENSILS.filter(u=>u.gift);
assert.equal(gifts.length,3);
const file = { unlockedUtensils:gifts.map(u=>u.id), furnitureInv:{} };
for(const u of gifts){
  const f = D.FURNITURE.find(x=>x.id===u.gift);
  assert(f.methods.includes(u.methods[0].id));
  c.game.grantStove(file,u); c.game.grantStove(file,u);
  assert.equal(file.furnitureInv[u.gift],1);
}
console.log('Method history and single stove gifts passed');
// Auto-gather brings common food only and says what must be found.
const rareId = Object.keys(D.ITEMS).find(id => D.ITEMS[id].tier === 3);
state.dishes = [{ ...dish, materials: { rotten_beef: 1, [rareId]: 1 } }]; state.seats.fill(null); state.autoGatherSec = 0; state.events = [];
state.vault = { cracked_bowl: 4 };
const told = new Set();   // the log keeps four lines only, guests may push this one out
for (let i = 0; i < 200; i++) { tick(); state.events.forEach(e => told.add(e)); assert(state.seats.every(x => !x?.dishName)); }
assert.equal(state.vault.rotten_beef, 5, 'five portions, before anything runs out'); assert.equal(state.vault[rareId] || 0, 0);
assert([...told].some(e => e.includes('缺少' + D.ITEMS[rareId].name)));
console.log('Ingredient accounting passed');
// One step takes 5 seconds, longer dishes more. Only a better chef or stove shortens it, down to 1 second.
const slow = Array.from({ length: 8 }, (_, i) => D.getCookSeconds(i + 1));
assert(slow[0] === 5 && slow.every((s, i) => !i || s > slow[i - 1]), slow.join());
for (let steps = 1; steps <= 8; steps++) for (let level = 1; level <= 10; level++) {
  assert.equal(D.patienceSeconds(steps, level), Math.ceil(D.getCookSeconds(steps, Math.max(.2, 1 - (level-1)*.08)) * 1.5) + 5);
  assert((D.getCookSeconds(steps, Math.max(.2, 1 - (level-1)*.08)) + 2) / D.patienceSeconds(steps, level) < 2 / 3, 'a meal made and carried without delay is not late');
}
const cookFor = chef => {
  Object.assign(state, { layout: [{ id: 'f_scrap_table', x: 1, y: 1 }], vault: { cracked_bowl: 1, rotten_beef: 9 }, guests: [], seats: Array(8).fill(null), dishes: [{ ...dish, steps: 1 }], menu: { 1: { active: true, price: 5 } } });
  state.upgrades.chef = chef;
  const s = untilSeated(); let n = 0; s.wish = null;
  while (s.phase !== 'cooking') tick();
  while (s.phase === 'cooking') { tick(); n++; }
  return n;
};
const times = [1, 5, 10].map(cookFor);
{ // Wishes: a guest whose wish is on the menu always gets it. A missing one may end the visit, unhappy: no stock used, the rating pulls reputation down.
  const beef = { ...dish, id: 1, name: 'beef' }, fish = { ...dish, id: 2, name: 'fish', materials: { rad_fish: 1 } };
  const visit = (wish, dishes) => {
    Object.assign(state, { queue:[],dirtyTables:[],checkoutQueue:[],rep: 500, ratings: '', rateHold: 0, fameDay: null, events: [], vault: { cracked_bowl: 1, rotten_beef: 5, rad_fish: 5 }, guests: [], seats: Array(8).fill(null), dishes, menu: Object.fromEntries(dishes.map(d => [d.id, { active: true, price: 5 }])) });
    const s = untilSeated(); s.wish = wish; s.thinkDuration = 3;
    const stock = () => state.vault.rotten_beef + state.vault.rad_fish;
    assert.equal(stock(), 10, 'nothing is taken before the order'); assert.equal(s.dishName, undefined);
    for (let i = 0; i < 12 && state.seats[0] === s && s.phase !== 'cooking'; i++) tick();
    const left = state.seats[0] !== s; assert.equal(stock(), left ? 10 : 9); assert(left ? state.rep < 500 : state.rep === 500, 'leaving without a meal costs reputation: ' + state.rep);
    if (left) assert(state.events.some(e => e.includes('想吃水产，但现在点不到')));
    return left ? null : s.dishName;
  };
  let gone = 0;
  for (let k = 0; k < 80; k++) { assert.equal(visit('sea', [beef, fish]), 'fish'); assert(visit(null, [beef])); if (visit('sea', [beef]) === null) gone++; }
  assert(gone > 30 && gone < 66, 'about 60% leave: ' + gone + '/80');
  Object.assign(state, { vault: { cracked_bowl: 9, rotten_beef: 1 }, guests: [], seats: Array(8).fill(null), dishes: [beef], menu: { 1: { active: true, price: 5 } }, layout: [0, 1, 2].map(i => ({ id: 'f_scrap_table', x: i, y: 1 })) });
  tick(); assert.equal(state.guests.length, 3, 'low stock keeps nobody away');
}
{ // Sit down, think, order, cook, in this order. Some guests think, some do not.
  const steps = new Set(); let quick = 0, slowOnes = 0;
  for (let k = 0; k < 60; k++) {
    Object.assign(state, { vault: { cracked_bowl: 1, rotten_beef: 9 }, guests: [], seats: Array(8).fill(null), upgrades: { ...state.upgrades, chef: 1 } });
    const s = untilSeated(), seen = []; s.wish = null; for (let i = 0; i < 40 && s.phase !== 'cooking'; i++) { if (seen.at(-1) !== s.phase) seen.push(s.phase); tick(); }
    steps.add(seen.join('>')); s.thinkDuration ? slowOnes++ : quick++; assert(s.thinkDuration <= 6);
  }
  assert.equal([...steps].join('|'), 'thinking'); assert(quick > 5 && slowOnes > 15, quick + '/' + slowOnes);
}
assert(times[0] === 5 && times[0] > times[1] && times[1] > times[2] && times[2] === 1, times.join());
assert.equal(D.getCookSeconds(1, .01), 1);
state.upgrades.chef = 1;
console.log('Cooking time passed: one step at chef 1, 5, 10 =', times.join(' / '), 's');
for (const key of ['gatherSpeed', 'gatherQty']) assert(D.UPGRADES[key].mult >= 2, key + ' must at least double');

{
  const oldSave = { unlockedUtensils:['smoker','oven','boil_pot'], furnitureInv:{ f_barrel_stove:2 } };
  const once = normalizeExplore(oldSave);
  assert.equal(once.furnitureInv.f_barrel_stove,3);
  assert.equal(once.furnitureInv.f_gas_range,1);
  assert.equal(once.furnitureInv.f_reactor_oven,1);
  once.furnitureInv.f_gas_range=0; // placed
  assert.equal(normalizeExplore(JSON.parse(JSON.stringify(once))).furnitureInv.f_gas_range,0);
  Object.assign(state,{layout:[{id:'f_scrap_table',x:0,y:1},{id:'f_barrel_stove',x:2,y:1}],
    dishes:[{...dish,steps:1,methods:['precision_bake']}],menu:{1:{active:true,price:5}},
    vault:{rotten_beef:3,cracked_bowl:2}, guests:[],seats:Array(8).fill(null),autoGatherSec:-1e9}); state.upgrades.thrift=0;
  for(let i=0;i<15;i++) tick();
  renderRestaurantMenu();
  assert(html.includes('暂停接单') && html.includes('微型聚变炉灶'));
  assert(!state.seats.some(Boolean));assert.equal(state.vault.rotten_beef,3);
  state.layout.push({id:'f_reactor_oven',x:3,y:1});
  state.autoGatherSec=-1e9;const order=untilSeated();order.wish=null;
  for(let i=0;i<12 && order.phase!=='cooking';i++)tick();
  assert.equal(order.phase,'cooking');assert.equal(state.vault.rotten_beef,2);
  state.layout.pop();c.game.refitOrders();tick();
  assert(order.needsStove);assert.equal(order.elapsed,0);
  state.layout.push({id:'f_reactor_oven',x:3,y:1});
  c.game.refitOrders();tick();assert.equal(order.elapsed,1);
  assert.equal(state.vault.rotten_beef,2);
  console.log('Old save gift replay, missing equipment and order resume passed');
}

// Lv.8, three pan steps: the chef promises five seconds, gas cuts work to three.
function timedOrder(decor = 0) {
  Object.assign(state, { queue:[],checkoutQueue:[],dirtyTables:[],layout:[{id:'f_scrap_table',x:0,y:0},{id:'f_gas_range',x:2,y:0}],
    guests:[],seats:Array(8).fill(null),vault:{rotten_beef:1,cracked_bowl:2},returnTrip:0,rep:60,autoGatherSec:-1e9,
    dishes:[{...dish,steps:3,methods:Array(3).fill('pan_sear')}],menu:{1:{active:true,price:10}} });
  Object.assign(state.upgrades,{chef:8,decor});
  const s=untilSeated();s.wish=null;s.thinkDuration=0;s.isDark=false;
  tick();
  assert.equal(s.phase,'cooking');assert.equal(s.patienceLeft,100);
  assert.equal(s.cookDuration,3);assert.equal(s.patienceSeconds,14);
  s.patienceSeconds=8;                 // the counts below are for eight seconds
  return s;
}
{
  const s=timedOrder();
  renderRestaurantMenu();assert(html.includes('基础耐心 13 秒'));
  tick();tick();tick();
  assert.equal(s.phase,'delivering');assert.equal(s.patienceLeft,62.5);
  tick();tick();assert.equal(s.phase,'eating');assert.equal(s.patienceLeft,37.5);
}
{
  const s=timedOrder();
  state.seats[1]={phase:'delivering',elapsed:0,deliverDuration:1,patienceLeft:100,patienceSeconds:8,eatDuration:10};
  tick();assert.equal(s.elapsed,0);assert.equal(s.patienceLeft,87.5);
  tick();assert.equal(s.elapsed,0);assert.equal(s.patienceLeft,75);
  tick();tick();tick();
  assert.equal(s.phase,'delivering');assert.equal(s.patienceLeft,37.5);
  tick();tick();assert.equal(s.phase,'eating');
}
{
  const s=timedOrder(1);
  tick();tick();tick();assert.equal(s.patienceLeft,66.25);
}
{
  const s=timedOrder();
  state.returnTrip=3; state.rep=3000; state.ratings=''; state.rateHold=0; state.fameDay=null;   // 3000 is a rating of 56.4; one guest who left with nothing makes it 0: 2 x 56.4 / 20, 5 or 6
  for(let i=0;i<8;i++) tick();
  assert(!state.seats.includes(s),'late order must expire');
  assert(state.rep>=2994&&state.rep<=2995,'a guest who leaves angry got nothing: '+state.rep);
  assert.equal(state.vault.rotten_beef,0);
  assert(state.events.some(x=>/名声 -[56]）/.test(x)));
  const r=state.rep; tick();assert.equal(state.rep,r,'charge only once');
}
console.log('Chef-only patience, queue, walking, decor, deadline and delivery passed');
{
  const s=timedOrder();
  delete s.patienceSeconds;
  s.drain=4.5; s.patienceLeft=80; s.elapsed=1; // old in-progress order
  tick(); assert(Math.abs(s.patienceLeft-(80-100/14))<1e-9); assert.equal(s.patienceSeconds,14);
  tick(); assert.equal(s.phase,'delivering');
}
{
  const s=timedOrder();
  state.layout.push({id:'f_water_fountain',x:1,y:0});
  tick();assert.equal(s.patienceLeft,88.75,'furniture slows loss without changing the deadline base');
  assert.equal(s.patienceSeconds,8);
}
{
  const s=timedOrder();
  s.patienceSeconds=3; s.cookDuration=3;
  tick();tick();tick();
  assert(!state.seats.includes(s),'deadline expires before handoff');
}
{ // A guest who leaves before anything reached the stove wastes nothing.
  const s=timedOrder(); assert.equal(state.vault.rotten_beef,0); s.elapsed=0; s.patienceLeft=1; state.returnTrip=9;
  tick(); assert(!state.seats.includes(s)); assert.equal(state.vault.rotten_beef,1,'raw food goes back');
}
{ // Reputation brings guests: higher reputation fills seats faster and lets a longer queue form outside.
  D.FOOTFALL.perHour = footfall; D.FOOTFALL.rival = rival;
  assert(footfall(20) < footfall(300) && footfall(300) < footfall(3000) && footfall(3000) < footfall(1e5), 'more guests with more reputation');
  assert(D.FOOTFALL.queueMax(0) < D.FOOTFALL.queueMax(300), 'queue grows with reputation'); assert.equal(D.FOOTFALL.queueMax(1e5, 5), 6, 'nobody joins a line that five tables cannot seat in time');
  const random = vm.runInContext('Math.random', c);
  vm.runInContext('Math.random = () => .2', c);
  const seated = rep => {
    Object.assign(state, { queue: [], checkoutQueue: [], dirtyTables: [], rep, layout: [{ id: 'f_scrap_table', x: 0, y: 0 }, { id: 'f_gas_range', x: 2, y: 0 }],
      guests: [], seats: Array(8).fill(null), vault: { rotten_beef: 5, cracked_bowl: 1 }, dishes: [{ ...dish }], menu: { 1: { active: true, price: 5 } } });
    tick(); return state.guests.length;
  };
  assert.equal(seated(0), 0, 'a little-known diner waits for guests');
  assert.equal(seated(1e5), 1, 'a famous diner fills the seat at once');
  // At checkout the guest goes into the rating (it is still paid for): 800 is a rating of 40, which a satisfied guest of a 1-star dish gives. tests/guests.cjs has the rest.
  const pay = (unhappy, tasteResult, edibleStars = 1, rep = 800) => {
    state.walls.items = [];   // no decoration in the numbers: the counter alone is none
    Object.assign(state, { layout: [{ id: 'f_counter', x: 5, y: 0 }], guests: [], seats: Array(8).fill(null), queue: [], dirtyTables: [], rep, ratings: '', rateHold: 0, fameDay: null, vault: {},
      checkoutQueue: [{ uid: 1, custName: 'g', dishName: 'd', price: 10, edibleStars, darkStars: 0, unhappy, tasteResult, patienceMax: 100, patienceLeft: 100, patienceSec: 60, elapsed: 0 }] });
    const gold = state.gold; tick(); return [state.rep - rep, state.gold - gold];
  };
  const bad = pay(true, 'broken'); assert(bad[0] === -2 && bad[1] === 10, 'an unhappy guest pays but pulls the rating down (10 + 15 = 25: 1.5, rounded up here): ' + bad);
  assert(pay(false, 'love', 3)[0] > 0, 'a rating above what the reputation deserves raises it'); assert.equal(pay(false, 'love', 1)[0], 0, 'the rating it deserves changes nothing');
  assert.equal(pay(false, 'broken', 1)[0], 0, 'the sick face itself is no slip: the stars count');
  c.__r = random; vm.runInContext('Math.random = __r', c);
  console.log('Reputation footfall and unhappy-guest penalty passed');
}

{ // Buying by recipe: a tick on every dish, a spending limit for the chef, two buttons in the market.
  const HOUR = 3600000, clock = vm.runInContext('Date', c), realNow = clock.now, start = 1000 * HOUR; let now = start;
  clock.now = () => now;
  const d1 = { ...dish, id: 1, name: 'a', steps: 1, materials: { rotten_beef: 1 } }, d2 = { ...d1, id: 2, name: 'b', materials: { rad_fish: 2 } };
  const offers = () => [{ id: 'rotten_beef', price: 10, stock: 8, maxStock: 8 }, { id: 'rad_fish', price: 10, stock: 9, maxStock: 9 },
    ...Array.from({ length: 8 }, () => ({ id: 'scrap_wire', price: 10, stock: 3, maxStock: 3 }))];
  const setup = (over = {}) => {
    now = start;
    Object.assign(state, { gold: 1000, events: [], staff: [{ role: 'chef', uid: 'x', id: 'x', name: 'x', loyalty: 100, mood: 100, skill: 1 }], shut: false, autoClose: false,
      layout: [{ id: 'f_scrap_table', x: 1, y: 1 }], vault: { cracked_bowl: 2 }, queue: [], guests: [], seats: Array(8).fill(null), autoGatherSec: 0,
      dishes: [d1, d2], menu: { 1: { active: true, price: 60 }, 2: { active: true, price: 60 } },
      market: { hourIdx: 1000, offers: offers(), batch: -1, lastAutoLog: '' } }, over);
  };
  D.FOOTFALL.perHour = () => 1e-9;
  const got = id => state.vault[id] || 0;
  setup(); tick(); assert(got('rotten_beef') > 0 && got('rad_fish') > 0 && got('scrap_wire') === 0, 'only what the menu needs');
  { const gold = state.gold; tick(); assert.equal(state.gold, gold, 'one delivery at a time'); }
  setup({ menu: { 1: { active: true, price: 5, auto: false }, 2: { active: false, price: 5 } } }); tick();
  assert.equal(state.gold, 1000, 'an unticked dish and one that is not on sale buy nothing');
  setup({ staff: [] }); tick(); assert.equal(state.gold, 1000, 'no delivery without a chef');
  // Restocked before the diner decides to close.
  setup({ autoClose: true }); tick(); assert(!state.shut && !state.events.some(e => e.includes('停业')));
  // Buttons show the price, then charge exactly that. They are not bound by the hourly limit.
  let page = ''; Object.defineProperty(get('restMarketPane'), 'innerHTML', { get: () => page, set: v => { page = v; } });
  // The quoted batch is limited by both stock and cash. Extra gold cannot increase it after display.
  setup({ gold:45 });
  const market = get('restMarketPane'), oldQuery = market.querySelectorAll;
  const batch = { dataset: { mktBuy:'0', qty:'all' } };
  market.querySelectorAll = sel => sel === '[data-mkt-buy]' ? [batch] : oldQuery(sel);
  c.game.renderMaterialMarket();
  const quote = page.match(/data-mkt-buy="0" data-qty="all" data-batch="(\d+)".*?<b>.*?(\d+)<\/b>/);
  assert.deepEqual(quote.slice(1), ['4','40']);
  batch.dataset.batch = quote[1];
  state.gold = 105; batch.onclick();
  assert.equal(state.gold,65); assert.equal(state.vault.rotten_beef,4);
  market.querySelectorAll = oldQuery;
  const shown = id => Number(page.match(new RegExp(`id="${id}".*?</span><span>.*?(\\d+)</span>`, 's'))[1]);
  for (const [id, beef, fish] of [['btnBuyOnce', 5, 9], ['btnBuyMenu', 8, 9]]) {
    setup(); c.game.renderMaterialMarket();
    const price = shown(id); get(id).onclick();
    assert.equal(1000 - state.gold, price); assert.equal(price, (beef + fish) * 10);
    assert.equal(got('rotten_beef'), beef); assert.equal(got('rad_fish'), fish);
  }
  setup({ gold: 45 }); c.game.renderMaterialMarket(); assert(page.includes('金币不够买齐')); get('btnBuyMenu').onclick(); assert.equal(state.gold, 5);
  assert(!page.includes('data-auto-recipe'));
  // Old saves: auto-buy that was off waits an hour and says so; a hand-picked list becomes ticks.
  const oldSave = autoBuy => ({ dishes: [d1, d2], staff: [{ role: 'chef' }], events: ['x'], menu: { 1: { active: true, price: 5 }, 2: { active: true, price: 5 } }, market: { hourIdx: 990, offers: offers(), autoBuy, lastAutoLog: '' } });
  now = start;
  let s = normalizeExplore(oldSave({ enabled: false, recipeIds: [] }));
  assert.equal(s.market.chefOrder, false); assert(s.events[0].includes('自动进货')); assert.equal(s.market.autoBuy, undefined); assert.notEqual(s.menu[1].auto, false);
  setup({ market: s.market }); tick(); now += HOUR; tick(); assert.equal(state.gold, 1000, 'off stays off');
  s = normalizeExplore(oldSave({ enabled: true, recipeIds: ['1'] }));
  assert.notEqual(s.menu[1].auto, false); assert.equal(s.menu[2].auto, false); assert.notEqual(s.market.chefOrder, false); assert.equal(s.events.length, 1);
  // The tick in the menu.
  setup(); const box = { dataset: { autoDish: '1' } };
  get('restMenuPane').querySelectorAll = sel => sel === '[data-auto-dish]' ? [box] : [];
  renderRestaurantMenu(); box.onclick(); assert.equal(state.menu[1].auto, false); assert(html.includes('aria-checked="false" data-auto-dish="1"'));
  box.onclick(); assert.equal(state.menu[1].auto, true);
  clock.now = realNow;
  console.log('Buying by recipe passed');
}

// Deleting a dish: asks first, keeps orders already taken, and cannot touch a UR recipe.
{
  const keys = {}, press = (sel, data = {}) => { renderRestaurantMenu(); const b = keys[sel][0]; Object.assign(b.dataset, data); b.onclick(); };
  get('restMenuPane').querySelectorAll = sel => (keys[sel] = [{ dataset: {} }]);
  const urDef = D.UR_RECIPES[0], ur = { ...urDef, isUR: true }, copy = { ...dish, id: 3, isUR: true, name: 'copy' };
  Object.assign(state, { dishes: [{ ...dish }, copy, ur], menu: { 1: { active: true, price: 5 }, 3: { active: true, price: 5 }, [ur.id]: { active: true, price: 9 } } });
  renderRestaurantMenu();
  assert(html.includes('data-drop-dish="1"') && html.includes('data-drop-dish="3"') && !html.includes(`data-drop-dish="${ur.id}"`) && !html.includes('drop-ask'));
  press('[data-drop-dish]', { dropDish: '1' }); assert(html.includes('data-drop-yes="1"') && html.includes('确认遗忘') && html.includes('遗忘后无法恢复菜谱') && !html.includes('删除')); assert.equal(state.dishes.length, 3, 'the first tap only asks');
  renderRestaurantMenu(); assert(html.includes('data-drop-yes="1"'), 'a kitchen tick keeps the question open');
  press('[data-drop-no]'); assert(!html.includes('drop-ask')); assert.equal(state.dishes.length, 3);
  const seat = { dishName: 'test', price: 5 }; state.seats[0] = seat; lab().last = { dish: state.dishes[0] }; lab().view = 'result';
  press('[data-drop-dish]', { dropDish: '1' }); press('[data-drop-yes]', { dropYes: '1' });
  assert.equal(state.dishes.map(d => d.id).join(), [3, ur.id].join()); assert(!(1 in state.menu)); assert.equal(state.seats[0], seat, 'an order already taken goes on'); assert.equal(lab().last, null);
  press('[data-drop-yes]', { dropYes: ur.id }); assert.equal(state.dishes.length, 2, 'a UR recipe stays');
  state.seats[0] = null; state.dishes = [copy]; press('[data-drop-yes]', { dropYes: '3' }); assert(html.includes('尚无已研发')); for (let i = 0; i < 5; i++) tick();
  console.log('Deleting dishes passed');
}

// A long menu renders one price editor and keeps the selected row through a redraw.
{
  const pane = get('restMenuPane'), list = { replaceChildren(f) { this.rows = f.children; } };
  const query = { value: '', setAttribute: noop }, filter = { value: '', dataset: {}, classList: { toggle: noop }, setAttribute: noop };
  const sort = { value: '', dataset: {}, classList: { toggle: noop }, setAttribute: noop };
  const parts = { input: query, '.drop-key': filter, '.sort-key': sort, output: {}, '.dish-list': list };
  const board = { querySelector: k => parts[k], dataset: {}, classList: { toggle: noop } };
  pane.parentElement = { querySelector: () => board };
  pane.querySelectorAll = () => [];
  document.createElement = document.createDocumentFragment = () => ({ dataset: {}, children: [], setAttribute: noop, append(...a) { this.children.push(...a); } });
  state.dishes = Array.from({length:100}, (_,i) => ({...dish, id:i+1, name:'Stew '+(i+1)}));
  state.menu = Object.fromEntries(state.dishes.map(d => [d.id, {active:d.id%2===0, price:10}]));
  renderRestaurantMenu();
  assert.equal(list.rows.length,100);
  list.scrollTop = 4000;
  list.onclick({target:{closest:()=>list.rows[99]}});
  renderRestaurantMenu();
  assert.equal(list.scrollTop,4000);
  assert.equal(html.match(/data-price-dish=/g).length,1);
  assert(html.includes('data-price-dish="100"'));
  query.value = 'stew 100'; query.oninput();
  assert.equal(list.rows.length,1);
  filter.value = 'off'; filter.onchange();
  assert(!html.includes('data-price-dish='), 'no stale editor for empty results');
  query.value = ''; query.oninput();
  assert.equal(list.rows.length,50);
  // Working on a dish leaves the list where it is, also when the dish no longer fits the filter or is gone.
  const press = (sel, data) => { const b = { dataset: data }; pane.querySelectorAll = k => k === sel ? [b] : []; renderRestaurantMenu(); b.onclick(); pane.querySelectorAll = () => []; };
  filter.value = 'on'; filter.onchange(); list.onclick({target:{closest:()=>list.rows[30]}}); list.scrollTop = 1300;
  press('[data-toggle-dish]', {toggleDish:'62'});
  assert(!state.menu[62].active && html.includes('data-price-dish="62"'), 'a paused dish stays open'); assert.deepEqual([list.scrollTop, list.rows.length], [1300, 50]);
  press('[data-toggle-dish]', {toggleDish:'62'}); assert(state.menu[62].active, 'the same key takes it back');
  press('[data-drop-yes]', {dropYes:'62'}); assert.equal(list.scrollTop, 1300); assert(html.includes('data-price-dish="64"'), 'the next dish follows a deleted one');
  state.menu[64].active = false; filter.onchange(); assert.equal(list.scrollTop, 0); assert.equal(list.rows.length, 48, 'a new filter starts afresh');
  // Sorting by either rating.
  filter.value = ''; state.dishes.forEach((d, i) => { d.edibleStars = i % 6; d.darkStars = 5 - i % 6; });
  const rated = key => list.rows.map(r => state.dishes.find(d => String(d.id) === r.dataset.pick)[key]);
  for (const [way, key, first] of [['edible-down', 'edibleStars', 5], ['edible-up', 'edibleStars', 0], ['dark-down', 'darkStars', 5], ['dark-up', 'darkStars', 0]]) {
    sort.value = way; sort.onchange();
    const got = rated(key); assert.equal(got[0], first); assert.deepEqual(got, [...got].sort((a, b) => first ? b - a : a - b));
  }
  assert(/🍊<\/i>×5.*×0/.test(list.rows[0].children[0].innerHTML), 'ratings on the left of the row');
  sort.value = ''; sort.onchange();
  // The picture opens large and closes again. The list, the search and the chosen dish stay as they were.
  {
    const app = get('app'), views = [], filled = [], made = document.createElement;
    app.appendChild = v => views.push(v);
    document.createElement = () => { const cv = { dataset: {}, style: {} }; return { className: '', innerHTML: '', setAttribute: noop, querySelector: k => k === 'canvas' ? cv : { focus: noop }, querySelectorAll: () => [], remove() { this.gone = true; }, cv }; };
    c.window.Plating = { fill: (root, find) => { const m = /data-plate="([^"]+)"/.exec(root.innerHTML || ''); if (root.cv && m) filled.push(find(m[1])); } };
    list.scrollTop = 777;
    const id = board.dataset.pick, same = () => JSON.stringify([list.scrollTop, query.value, filter.value, board.dataset.pick]), before = same();
    const open = () => { press('[data-zoom-dish]', { zoomDish: id }); return views.at(-1); };
    let view = open();
    assert(html.includes(`class="plate-zoom" data-zoom-dish="${id}"`) && html.includes('class="dish-top"'), 'the small picture is a key');
    assert.equal(views.length, 1);
    assert(view.className === 'dish-pic-view' && view.innerHTML.includes(`data-plate="${id}"`) && view.innerHTML.includes('dish-pic-x'));
    assert.equal(JSON.stringify(filled.map(d => String(d.id))), JSON.stringify([id]), 'painted from the plating source');
    assert(Number(view.cv.dataset.size) > 104 && view.cv.style.width === view.cv.dataset.size + 'px', 'painted at its own size');
    assert.equal(same(), before, 'opening changes nothing behind it');
    view.onclick();   // a tap anywhere; the ✕ sits inside the view and its tap reaches the same handler
    assert(view.gone); assert.equal(same(), before);
    view = open(); const first = view; view = open(); assert(first.gone && !view.gone, 'one view at a time');
    c.game.closeDrawer(false); assert(view.gone, 'leaving closes it'); c.game.showPrice();
    view = open(); c.game.showLab(); c.game.drawWindow(); assert(view.gone, 'another page closes it'); c.game.showPrice();
    view = open(); view.onclick(); assert(view.gone); assert.equal(same(), before);
    document.createElement = made; delete c.window.Plating; app.appendChild = noop;
  }
  console.log('Long menu selection, search and filtering passed');
}

// Renaming: only the player's own dishes; an empty or unchanged name does nothing; orders already taken follow.
(async () => {
  const keys = {}, urDef = D.UR_RECIPES[0], ask = c.window.RIFT_ASK, was = ask.text, told = [];
  get('restMenuPane').querySelectorAll = sel => (keys[sel] = [{ dataset: {} }]);
  get('restMenuPane').parentElement = null;
  const own = { ...dish, id: 1, name: 'old' };
  Object.assign(state, { dishes: [own, { ...dish, id: 3, learnedFrom: 'x' }, { ...urDef, isUR: true }], menu: { 1: { active: true, price: 5 } } });
  const to = async (id, name) => { ask.text = async () => name; renderRestaurantMenu(); const b = keys['[data-rename-dish]'][0]; b.dataset.renameDish = id; b.onclick(); await new Promise(r => setImmediate(r)); };
  renderRestaurantMenu(); assert.equal(html.split('data-rename-dish=').length, 2, 'one key: the own dish');
  const social = c.window.RIFT_SOCIAL; c.window.RIFT_SOCIAL = { ...social, renamed: d => told.push(d.name), lostForGood: () => false };
  state.seats[0] = { dishId: 1, dishName: 'old', price: 5 };
  for (const no of [null, '  ', '<>', 'old']) { await to('1', no); assert.equal(own.name, 'old'); }
  await to('3', 'x'); await to(String(urDef.id), 'x'); assert.equal(told.length, 0);
  await to('1', ' <b>新"名 '); assert.equal(own.name, 'b新名'); assert.equal(state.seats[0].dishName, 'b新名'); assert.deepEqual(told, ['old']); assert(html.includes('b新名'));
  await to('1', 'x'.repeat(40)); assert.equal(own.name.length, 24);
  ask.text = was; c.window.RIFT_SOCIAL = social; state.seats[0] = null;
  console.log('Renaming dishes passed');
  // A finished dish can be forgotten right on its result card. It asks first, and keeping it changes nothing.
  const sure = ask.sure, result = async yes => { ask.sure = async o => { assert(o.danger && o.title.includes('b')); return yes; }; get('btnLabDrop').onclick(); await new Promise(r => setImmediate(r)); };
  state.vault.rotten_beef = 2; state.labDraft = { pot: [D.labItem('rotten_beef')], steps: ['quick_cure'], main: '', name: 'b', vessel: '' };
  const before = state.dishes.length; c.game.showLab(); plateDish(); const fresh = state.dishes[0]; assert.equal(state.dishes.length, before + 1);
  await result(false); assert(state.dishes.includes(fresh) && state.menu[fresh.id] && lab().view === 'result');
  await result(true); assert(!state.dishes.includes(fresh) && !state.menu[fresh.id]); assert.deepEqual([lab().view, lab().last, state.dishes.length], ['pot', null, before]);
  ask.sure = sure;
  // 「去定价」 opens the price page on that very dish, whatever was searched or filtered before.
  const find = { value: 'nothing like it' }, status = { value: 'off' }, scroll = { scrollTop: 0, clientHeight: 140, getBoundingClientRect: () => ({ top: 100 }), querySelector: () => ({ offsetHeight: 40, getBoundingClientRect: () => ({ top: 900 }) }) };
  const board = get('menuBoard'); board.querySelector = k => ({ input: find, '.drop-key': status, '.dish-list': scroll })[k];
  state.vault.rotten_beef = 2; state.labDraft = { pot: [D.labItem('rotten_beef')], steps: ['quick_cure'], main: '', name: 'c', vessel: '' };
  c.game.showLab(); plateDish(); const served = state.dishes[0]; get('btnLabPrice').onclick();
  assert.deepEqual([board.dataset.pick, find.value, status.value, scroll.scrollTop, lab().last], [String(served.id), '', '', 750, null]);
  console.log('Forgetting a dish when it is served passed');
})().catch(e => { console.error(e); process.exit(1); });
// Every fold keeps its open state when its page is drawn again: by name (drawFolds), or by its own rule (the ingredients of a dish, the menu help).
{
  const src = require('node:fs').readFileSync('app.js', 'utf8'), folds = src.match(/<details[^>]*>/g) || [];
  assert(folds.length >= 9, 'the folds are found');
  for (const tag of folds) assert(/data-fold="|data-stock-id="|menu-help/.test(tag), 'a fold without a name shuts by itself at the next drawing: ' + tag);
}
console.log('Folds keep their open state');
