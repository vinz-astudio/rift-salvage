// Run from the game root: node tests/dark-cuisine.cjs
// Verifies dark decor aggregation & caps, dark guest patience & payout, poison & Adu -65%, and universal overwork quitting.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');

function boot() {
  let now = 1.8e12;
  const noop = () => {}, els = {}, get = id => els[id] ??= {
    hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop },
    style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [],
    setAttribute: noop, getBoundingClientRect: () => ({ top: 0 }), addEventListener: noop, appendChild: noop
  };
  const c = vm.createContext({
    window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console,
    wall: () => now, localStorage: { getItem: () => null, setItem: noop },
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: true },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop
  });
  vm.runInContext('Date.now = () => wall();', c);
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { state, D, tick: stepRestaurantTick, staffMin: stepStaffMinutes, getDarkDecor, newGuest }; })();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  require('./saves/older.cjs')(c.game.state, c.game.D);
  return { c, g: c.game, stepNow: ms => { now += ms; } };
}

// 1. Dark decor deduplication, 5 existing mild items, and caps (+18% lure -> 30% chance, +0.25 drain)
{
  const { g } = boot(), { state, D } = g;
  state.layout = [
    { id: 'f_potted_moss', x: 0, y: 0 }, { id: 'f_potted_moss', x: 1, y: 0 }, // duplicate: counts once
    { id: 'f_shroom_lamp', x: 2, y: 0 }, { id: 'f_aquarium', x: 3, y: 0 }
  ];
  state.front.items = [{ id: 'o_planter', x: 0, y: 5 }];
  state.walls.items = [{ id: 'w_rift', side: 'R', slot: 0 }];
  const mild = g.getDarkDecor();
  assert(Math.abs(mild.lure - 0.05) < 1e-9, '5 existing mild items = +5%');
  assert.equal(mild.drain, 0, 'existing mild items have 0 drain');
  assert(Math.abs(mild.chance - 0.17) < 1e-9);

  // Stack new dark items beyond cap
  state.layout.push({ id: 'f_abyss_altar', x: 0, y: 1 }, { id: 'f_incense_skull', x: 1, y: 1 }, { id: 'f_specimen_jar', x: 2, y: 1 });
  state.front.items.push({ id: 'o_purple_mist_sign', x: 1, y: 5 });
  state.walls.items.push({ id: 'w_blackmarket_neon', side: 'R', slot: 1 });
  const capped = g.getDarkDecor();
  assert(capped.rawLure > D.DARK.maxBonus && capped.rawDrain > D.DARK.maxDrain);
  assert.equal(capped.lure, D.DARK.maxBonus);
  assert.equal(capped.drain, D.DARK.maxDrain);
  assert(Math.abs(capped.chance - 0.30) < 1e-9);
}

// 2. Dark guest patience (0.55x) & dark decor drain bypassing 0.25 floor
{
  const { c, g } = boot(), { state, D } = g;
  state.open.all = true;
  state.guide.done = true;
  state.rep = 2000;
  const origRand = vm.runInContext('Math.random', c);
  vm.runInContext('Math.random = () => 0.01', c); // force dark guest
  const dg = g.newGuest();
  assert.equal(dg.isDark, true);
  assert.equal(dg.patienceSec, Math.max(4, Math.round(D.getQueuePatienceSec(2000) * D.DARK.guestPatience)));
  vm.runInContext('Math.random = () => 0.99', c); // force normal guest
  const ng = g.newGuest();
  assert.equal(ng.isDark, false);
  assert.equal(ng.patienceSec, D.getQueuePatienceSec(2000));

  // Verify calm bypasses 0.25 floor when darkDrain > 0
  state.upgrades.decor = 6; // 1 - 0.6 = 0.4, plus furniture patienceBonus -> hits 0.25 floor
  state.layout = [
    { id: 'f_piano', x: 0, y: 0 }, { id: 'f_arcade', x: 1, y: 0 },
    { id: 'f_abyss_altar', x: 2, y: 0 }, { id: 'f_incense_skull', x: 3, y: 0 }, { id: 'f_specimen_jar', x: 4, y: 0 } // drain capped at 0.25
  ];
  state.seats[0] = { uid: 1, custName: 'n', isDark: false, phase: 'cooking', cookDuration: 100, elapsed: 0, patienceMax: 100, patienceLeft: 100, patienceSeconds: 100 };
  state.seats[1] = { uid: 2, custName: 'd', isDark: true,  phase: 'cooking', cookDuration: 100, elapsed: 0, patienceMax: 100, patienceLeft: 100, patienceSeconds: 100 };
  g.tick();
  // calm = 0.25 + 0.25 = 0.50 -> normal loses 0.50, dark loses 0.50 / 0.55 = 0.909...
  assert(Math.abs((100 - state.seats[0].patienceLeft) - 0.50) < 1e-6, 'normal seat drain with dark decor');
  assert(Math.abs((100 - state.seats[1].patienceLeft) - (0.50 / D.DARK.guestPatience)) < 1e-5, 'dark seat drain');
  c.__r = origRand; vm.runInContext('Math.random = __r', c);
}

// 3. Dark pay ladder, poison 7%/star * 2.2x fine, and Adu -65% poison (not 100% immune)
{
  const { c, g } = boot(), { state, D } = g;
  state.open.all = true;
  state.guide.done = true;
  state.gold = 10000;
  // Dark guest 5-skull joy -> 3.0x
  state.checkoutQueue = [{ uid: 1, custName: 'dg', dishName: 'd', isDark: true, price: 100, edibleStars: 5, darkStars: 5, patienceMax: 100, patienceLeft: 100, patienceSec: 60, elapsed: 0 }];
  g.tick();
  assert.equal(state.gold, 10300, '5-skull dark guest pays 3.0x');

  // Normal guest + Adu (safeDark=true) at roll = 0.10 (< 5 * 0.07 * 0.35 = 0.1225): STILL poisons!
  vm.runInContext('Math.random = () => 0.10', c);
  state.gold = 10000;
  state.checkoutQueue = [{ uid: 2, custName: 'ng', dishName: 'd', isDark: false, safeDark: true, price: 100, edibleStars: 5, darkStars: 5, patienceMax: 100, patienceLeft: 100, patienceSec: 60, elapsed: 0 }];
  g.tick();
  assert.equal(state.gold, 10000 - 220, 'Adu reduces poison by 65% (0.1225 threshold), 0.10 still poisons for 2.2x fine');

  // Normal guest + Adu at roll = 0.15 (>= 0.1225): does NOT poison
  vm.runInContext('Math.random = () => 0.15', c);
  state.gold = 10000;
  state.checkoutQueue = [{ uid: 3, custName: 'ng2', dishName: 'd', isDark: false, safeDark: true, price: 100, edibleStars: 5, darkStars: 5, patienceMax: 100, patienceLeft: 100, patienceSec: 60, elapsed: 0 }];
  g.tick();
  assert.equal(state.gold, 10100, '0.15 > 0.1225 protected by Adu');
}

// 4. Universal overwork guarantee: exhausted staff (stamina=0) MUST lose mood and quit even with nonstop happy guests
{
  const { g, stepNow } = boot(), { state } = g;
  state.open.all = true;
  state.guide.done = true;
  state.gold = 1e6;
  state.staff = [
    { uid: 'adu', role: 'chef', name: '阿毒', perk: 'safe', skill: 10, onDuty: true, shiftMorning: true, shiftEvening: true, stamina: 100, maxStamina: 100, mood: 100, loyalty: 100, wage: 10 },
    { uid: 'waiter', role: 'waiter', name: 'w1', skill: 10, onDuty: true, shiftMorning: true, shiftEvening: true, stamina: 100, maxStamina: 100, mood: 100, loyalty: 100, wage: 10 }
  ];
  state.lastStaffMin = Math.floor(Date.now() / 60000);
  let start = state.staff.length;
  // Run 5 hours of nonstop happy checkouts every minute with both shifts enabled
  for (let m = 1; m <= 300 && state.staff.length === start; m++) {
    for (let k = 0; k < 5; k++) {
      state.checkoutQueue = [{ uid: m * 10 + k, custName: 'g', dishName: 'd', isDark: false, price: 100, edibleStars: 5, darkStars: 0, patienceMax: 100, patienceLeft: 100, patienceSec: 60, elapsed: 1 }];
      g.tick();
    }
    stepNow(60000);
    g.staffMin();
  }
  assert.equal(state.staff.length, 0, 'both exhausted double-shift staff must quit despite nonstop guest cheers');
}

console.log('Dark cuisine & universal overwork: all assertions passed');
