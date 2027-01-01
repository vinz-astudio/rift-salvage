// Run from the game root: node tests/audit.cjs
// Bugs found in the full check of v13.30: lost UR recipes, stuck cruises, silent quitting, lost supplies and hauls, gear thrown away.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = 1.8e12;
function boot(save) {
  const els = {}, db = save ? { rift_bistro_v7: JSON.stringify(save) } : {}; let clock = null;
  const mk = id => ({ id, hidden: false, classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop, removeProperty: noop }, dataset: {}, firstElementChild: { appendChild: noop }, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop, remove: noop,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 440, height: 324, right: 440, bottom: 324 }) });
  const get = id => els[id] ??= mk(id);
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: () => mk(''), querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false, body: { appendChild: noop } },
    localStorage: { getItem: k => db[k], setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: (f, ms) => { if (ms === 1000) clock ||= f; }, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
  vm.runInContext('Date.now = () => wall()', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, `globalThis.game = { get state() { return state; }, D, adventure, addLoot, openCodex, showAmbush, advanceDailyQuest, renderCodex, get mode() { return mode; },
      winChest(t) { activeTarget = t; winChest(t); }, finish(...a) { activeTarget.finish(...a); }, get target() { return activeTarget; } };})();`);
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  require('./saves/older.cjs')(c.game.state, c.game.D);
  return { g: c.game, s: c.game.state, get, click: id => get(id).onclick(), random: f => { c.draw = f; vm.runInContext('Math.random = () => draw()', c); }, jump: sec => { now += sec * 1000; clock(); }, saved: () => JSON.parse(db.rift_bistro_v7) };
}

// A single chest roll gives the recipe and dish, initially off sale.
{ const x = boot(), { g, s } = x; let drew = false;
  x.random(() => { const at = new Error().stack.split('\n').slice(2, 5).join(); if (/rollRare|RARES/.test(new Error().stack)) return .9; if (at.includes('rollURRecipe')) { drew = true; return 0; } return drew ? 0 : .9; });
  g.winChest({ level: 1, rewards: g.D.getExploreLevelDef(2), tInfo: { id: 1, name: 'x', color: '#fff' } });
  assert.equal(s.urUnlocked.length, 1); assert.equal(s.dishes[0]?.id, s.urUnlocked[0]); assert.equal(s.menu[s.urUnlocked[0]].active, false);
  const file = x.saved(), id = file.urUnlocked[0]; file.dishes = []; file.menu = {};
  const y = boot(file); assert.equal(y.s.dishes[0].id, id, 'an old save gets its dish back'); assert.equal(y.s.menu[id].active, false); assert(y.s.events[0].includes(y.s.dishes[0].name));
  const z = boot({ ...file, dishes: y.s.dishes, menu: { [id]: { active: true, price: 9 } }, events: [] }); assert.equal(z.s.dishes.length, 1); assert.equal(z.s.menu[id].price, 9); assert.equal(z.s.events.length, 0); }

// One teleport energy: it pays for teleports and boss challenges. 8 more come every six hours, up to 18. Departing is free, going home gives none.
{ const x = boot(), { g, s } = x; x.click('btnDepartCruise'); assert.equal(s.energy, 12); s.energy = 2;
  for (let n = 0; n < 2; n++) { g.addLoot('rotten_beef', 1); x.click('btnTeleBox'); }
  assert.equal(s.energy, 0); g.addLoot('rotten_beef', 1); const had = s.vault.rotten_beef; x.click('btnTeleBox'); assert.equal(s.vault.rotten_beef, had, 'no energy, no teleport');
  x.click('confirmReturnCruise'); assert.equal(s.energy, 0, 'returning gives none');
  const file = x.saved(), at = file.energyAt, y = boot(file); assert.equal(y.s.energy, 0); for (const want of [8, 16, 18]) { y.jump(6 * 3600); assert.equal(y.s.energy, want, 'six hours bring 8, and 18 is all there is room for'); }
  const later = (gone, energy) => { const z = boot({ ...file, energyAt: at + 1.5 - gone / 2, energy }); z.jump(2); return z.s.energy; };
  assert.equal(later(0, 5), 5, 'filled by the clock, not by loading'); assert.equal(later(1, 3), 11); assert.equal(later(2, 1), 17); assert.equal(later(9, 0), 18, 'also after days away');
  // Rewards may stand above 18: a teleport takes 2 off what is shown, the refill neither adds to it nor cuts it.
  assert.equal(later(1, 27), 27); assert.equal(later(3, 17), 18); { const z = boot({ ...file, energy: 27 }); assert.equal(z.s.energy, 27); z.g.addLoot('rotten_beef', 1); z.click('btnTeleBox'); assert.equal(z.s.energy, 25); assert.equal(z.get('energyTop').textContent, '25/18'); }
  { const z = boot({ ...file, energy: 18, guide: { ...file.guide, bank: 9 } }); assert.equal(z.s.energy, 27); assert(!('bank' in z.s.guide)); assert.equal(boot(z.saved()).s.energy, 27, 'only once'); }
  const { energyAt, ...old } = file, can = count => boot({ ...old, energy: 3, teleEnergy: 0, regenLeft: 9, boxes: [[{ uid: 1, id: 'sup:energy', count, x: 0, y: 0, shape: [[0, 0]] }]] }).s, o = can(1);
  assert.equal(o.energy, 17, 'an older save starts with 12 and its cans are used'); assert(!('teleEnergy' in o)); assert.equal(o.boxes[0].length, 0); assert.equal(can(3).energy, 18);
  assert(boot({ ...file, energyAt: at + 99 }).s.energyAt < at + 9, 'a clock that was set back'); }

// Going home during an attack ends the attack. Supplies stay in the box, the rest is lost as announced.
{ const x = boot(), { g, s } = x; s.energy = 12; x.click('btnDepartCruise'); s.ambush = { level: 1, enemy: 0, elite: false }; g.showAmbush();
  g.addLoot('sup:booster', 1); x.click('btnReturnCruise'); assert.equal(s.cruiseActive, false, 'supplies alone need no warning');
  assert.equal(s.ambush, null); assert.equal(g.mode, 'idle'); x.click('btnDepartCruise');
  g.addLoot('rotten_beef', 2); x.click('btnReturnCruise'); assert.equal(s.cruiseActive, true); x.click('confirmReturnCruise');
  assert.deepEqual(Array.from(s.boxes[0], i => i.id), ['sup:booster']);
  const hit = { level: 1, enemy: 0, elite: false }, file = x.saved();
  assert.equal(boot({ ...file, ambush: hit, cruiseActive: false }).s.ambush, null, 'a stuck save recovers');
  assert.equal(boot({ ...file, ambush: hit, cruiseActive: true }).g.mode, 'ambush', 'an attack on a running cruise goes on'); }

// While away, wages are paid as the hours pass, out of what those hours earned. Whoever leaves is named.
{ const diner = (gold, dishes) => { const x = boot(), { s } = x, day = Math.floor(now / 3600000);
    s.gold = gold; s.rep = 300; s.vault = { cracked_bowl: 9, rotten_beef: 99999 };
    if (dishes) { s.dishes = [{ id: 1, name: 'd', steps: 2, reqLevel: 1, edibleStars: 3, darkStars: 0, materials: { rotten_beef: 1 } }]; s.menu = { 1: { active: true, price: 30 } }; }
    s.staff = ['chef', 'waiter'].map((role, i) => ({ uid: 50 + i, id: 's' + i, role, name: '员工' + i, skill: 3, wage: 80, stamina: 100, mood: 100, loyalty: 100, shiftMorning: true, shiftEvening: true, onDuty: true, restStartMin: null, restNeedMin: 20, unpaidDebt: false, lastPaidDay: day }));
    x.jump(1); x.jump(4 * 3600); return x; };
  const busy = diner(100, true); assert.equal(busy.s.staff.length, 2); assert(busy.s.gold > 1000); assert(!busy.get('awayText').innerHTML.includes('离职'));
  const broke = diner(0, false), text = broke.get('awayText').innerHTML; assert.equal(broke.s.staff.length, 0);
  assert(text.includes('员工0') && text.includes('员工1') && text.includes('离职'), text); assert(broke.s.events.some(e => e.includes('离职'))); }

// A lost fight sends home what is left. So does an old save.
{ const x = boot(), { g, s } = x, a = s.adv; x.click('btnModeMap');
  const enter = () => { a.sta = 100; a.route = { events: ['duel', 'fish', 'search'], index: 0, foe: 0 }; a.loot = { ember_heart: 3 }; x.click('expedition'); x.click('advKey0'); assert(g.adventure.busy()); };
  a.sta = 100; a.route = { events: ['duel', 'fish', 'search'], index: 0, foe: 0 }; a.loot = { ember_heart: 3 }; x.click('expedition');
  assert(g.adventure.test.card.title.startsWith('1 / 3')); x.click('advKey1'); assert.equal(s.vault.ember_heart, 3); assert.equal(a.route, undefined);
  const lost = s.daily.quests[1] = { ...g.D.DAILY_QUEST_TEMPLATES.find(q => q.type === 'win_fight'), prog: 0, claimed: false };
  enter(); g.finish(false, 'slow'); assert.equal(a.route, undefined); assert.equal(lost.prog, 0); assert.equal(s.vault.ember_heart, 6); assert(g.adventure.test.card.text.includes('其余战利品')); x.click('advKey0');
  a.loot = { ember_heart: 3 }; x.click('btnModeRest'); x.click('btnModeMap'); assert.equal(s.vault.ember_heart, 9);

  // Gear that fell into a full store waits; none of what is held goes.
  const piece = (tier, i) => ({ ...g.D.rollRandomEquip(1, 1), uid: 'g' + i, tier });
  a.equipBag = Array.from({ length: 100 }, (_, i) => piece(i === 0 ? 5 : i === 30 || i === 31 ? 1 : 3, i)); a.equip = { [a.equipBag[30].slot]: 'g30' }; a.sta = 100;
  // The daily fight task counts won fights only.
  const hunt = s.daily.quests[0] = { ...g.D.DAILY_QUEST_TEMPLATES.find(q => q.type === 'win_fight'), prog: 0, claimed: false };
  x.click('raidGo'); assert(g.target.boss); g.target.battle.maxCombo = 25; x.random(() => .5); const parts = () => Object.values(s.vault).reduce((n, v) => n + v, 0), before = parts();
  g.finish(true, 'fast'); assert.equal(hunt.prog, 1); const left = a.equipBag.map(p => p.uid); assert.equal(a.equipBag.length, 100);
  if (a.gearWait.length) { assert(left.includes('g0') && left.includes('g30') && left.includes('g31') && g.adventure.test.card.text.includes('待整理')); assert(parts() > before); } else assert.fail('no gear dropped: ' + g.adventure.test.card.text); }

// The codex counts kinds of furniture, not pieces. The daily furniture task cannot count past its goal.
{ const { g, s, get } = boot(); g.renderCodex(); const kinds = new Set([...s.layout.map(n => n.id), ...Object.keys(s.furnitureInv)]).size;
  g.openCodex('btnCodexTool', 'furn'); assert(get('codexCount').textContent.startsWith(`家具 ${kinds}/${g.D.FURNITURE.length}`));
  // Creatures count once met, and an older save knows them from its fight records.
  const seen = () => { g.openCodex('btnCodexMore', 'beast'); return get('codexCount').textContent; }; g.state.met = []; g.state.bestTimes = {}; assert.equal(seen(), '生物 0/15'); assert.equal(get('codexPct').textContent, '0%');
  g.state.bestTimes = { boss_1: 95 }; assert.equal(seen(), '生物 1/15'); g.state.met.push('foes0'); assert.equal(seen(), '生物 2/15');
  assert.equal(g.D.DAILY_QUEST_TEMPLATES.find(q => q.type === 'place_furniture').target, 1); }
console.log('Audit passed: UR recipes, cruise return, away wages, ruin escape, gear limit, codex count');
