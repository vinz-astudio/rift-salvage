// Run from the game root: node tests/staff-special.cjs
// The talent market: its best ability follows the diner's level (not in a save with everything open), and each hour's list may hold one special
// worker (特) of a kind that is open and not employed. Each special skill is measured with and without. The next-level line and the card name them.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const elements = {};
const get = id => elements[id] ??= {
  classList: { contains: () => false, toggle: noop, add: noop, remove: noop },
  style: {}, dataset: {}, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop
};
const c = vm.createContext({
  window: { addEventListener: noop }, navigator: { userAgent: '' },
  document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null },
  localStorage: { getItem: noop, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop,
  requestAnimationFrame: noop, cancelAnimationFrame: noop, performance, console
});
for (const file of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    globalThis.game = { get state() { return state; }, D, market: generateStaffCandidate, ensure: ensureStaffMarket, plan: planStaff, load: loadState, minutes: stepStaffMinutes,
      orderIn, basketCost, thriftNow, awayRate, deduct: deductDishMaterials, stepDoor, setIdle: v => { idleSec = v; }, get door() { return atDoor; },
      nextOpens, openGroups, comingFold, specialsOpen, talentTop };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const g = c.game, state = g.state, D = g.D;
require('./saves/older.cjs')(state, D);
const same = (a, b, m) => assert.equal(JSON.stringify(a), JSON.stringify(b), m);
const worker = (uid, role, skill, extra = {}) => ({ uid, role, name: String(uid), skill, onDuty: true, shiftMorning: true, shiftEvening: true, stamina: 100, mood: 100, loyalty: 100, wage: 1, ...extra });
const level = n => { state.floor = n - 1; };
const ids = D.SPECIAL_STAFF.map(k => k.id);

{ // The table: levels, jobs, pictures and names.
  same(D.SPECIAL_STAFF.map(k => [k.id, k.level, k.roles, k.wage]), [['buy', 4, ['chef'], 1.3], ['door', 4, ['waiter'], 1.3], ['thrift', 5, ['chef'], 1.4],
    ['night', 6, ['chef', 'waiter'], 1.4], ['away', 7, ['waiter'], 1.5], ['safe', 9, ['chef'], 1.4]]);
  const others = Object.values(D.STAFF_NAMES).flat(), mine = D.SPECIAL_STAFF.map(k => k.name);
  assert.equal(new Set(mine).size, mine.length, 'a name each');
  assert(mine.every(n => !others.includes(n)), 'no name of the ordinary workers');
  for (const k of D.SPECIAL_STAFF) for (const r of k.roles) {
    assert((r === 'chef' ? D.CHEF_LOOKS : D.WAITER_LOOKS).includes(k.look[r]), `${k.name}: a picture of the ${r}s`);
    assert(D.STAFF_NAMES[k.look[r]], 'the picture is one that has names');
  }
  // The names that suit the pictures (look: 5 old traveller, 6 child in a raincoat, 14 grandmother, 1 bearded miner, 3 robot, 10 bearded man, 0 young cook).
  same(D.SPECIAL_STAFF.map(k => k.look), [{ chef: 5 }, { waiter: 6 }, { chef: 14 }, { chef: 1, waiter: 3 }, { waiter: 10 }, { chef: 0 }]);
  assert.equal(D.talentCap(1), 3); assert.equal(D.talentCap(8), 10); assert.equal(D.talentCap(9), 10); assert.equal(D.talentCap(26), 10);
}

{ // The best ability the market rolls: 2 + level, at most 10. Not in a save with everything open.
  state.staff = []; state.open.all = false;
  for (let lv = 1; lv <= 9; lv++) {
    level(lv);
    let chef = 0, waiter = 0;
    for (let i = 0; i < 600; i++) { chef = Math.max(chef, g.market('chef', 5000, i, new Set()).skill); waiter = Math.max(waiter, g.market('waiter', 5000, i, new Set()).skill); }
    assert.equal(chef, Math.min(10, 2 + lv), 'chefs at level ' + lv); assert.equal(waiter, Math.min(10, 2 + lv), 'waiters at level ' + lv);
  }
  level(1); state.open.all = true;
  let top = 0; for (let i = 0; i < 600; i++) top = Math.max(top, g.market('chef', 5000, i, new Set()).skill, g.market('waiter', 5000, i, new Set()).skill);
  assert.equal(top, 10, 'a save with everything open is not limited');
  state.open.all = false;
}

{ // Each hour's list: at most one special worker, only of kinds that are open and not employed.
  state.staff = []; state.open.all = false;
  level(2); g.ensure(true);
  assert.equal(state.staffMarket.list.length, 6); assert(!state.staffMarket.list.some(t => t.perk), 'nothing is open at level 2');
  level(4); g.ensure(false);
  assert(!state.staffMarket.list.some(t => t.perk), 'a kind that just opened comes in the next list, not this one');
  g.ensure(true);
  const special = state.staffMarket.list.filter(t => t.perk);
  assert.equal(state.staffMarket.list.length, 7); assert.equal(special.length, 1); assert(['buy', 'door'].includes(special[0].perk));
  const k = D.SPECIAL_STAFF.find(x => x.id === special[0].perk), role = special[0].role;
  assert.equal(special[0].name, k.name); assert.equal(special[0].spriteId, k.look[role]); assert.equal(role, k.roles[0]); assert.equal(special[0].trait, '特');
  assert.equal(special[0].wage, D.staffWage(role, special[0].skill, 1.3)); assert(special[0].skill <= D.talentCap(4), 'the same limit as the others');
  assert(String(special[0].id).startsWith('spc_'), 'the name is never changed by the old-save fix for names');
  for (const lv of [3, 5, 6, 9]) {
    level(lv);
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      g.ensure(true);
      const sp = state.staffMarket.list.filter(t => t.perk);
      assert(sp.length <= 1, 'at most one'); sp.forEach(t => { const kk = D.SPECIAL_STAFF.find(x => x.id === t.perk); assert(kk.level <= lv, 'only what opened'); assert(kk.roles.includes(t.role)); assert.equal(t.spriteId, kk.look[t.role]); seen.add(t.perk); });
    }
    same([...seen].sort(), ids.filter(id => D.SPECIAL_STAFF.find(x => x.id === id).level <= lv).sort(), 'every open kind comes now and then, at level ' + lv);
  }
  level(9); state.staff = [worker(1, 'chef', 3, { perk: 'buy' }), worker(2, 'waiter', 3, { perk: 'door' })];
  for (let i = 0; i < 100; i++) { g.ensure(true); assert(!state.staffMarket.list.some(t => t.perk === 'buy' || t.perk === 'door'), 'not one that is employed'); }
  level(1); state.open.all = true; state.staff = [];
  const all = new Set(); for (let i = 0; i < 300; i++) { g.ensure(true); state.staffMarket.list.filter(t => t.perk).forEach(t => all.add(t.perk)); }
  same([...all].sort(), ids.slice().sort(), 'a save with everything open has them all');
  state.open.all = false;
}

{ // 采买老赵: food bought costs 10 % less while on duty.
  state.staff = []; state.market.ordered = {};
  const id = Object.keys(D.ITEMS).find(x => D.ITEMS[x].tier === 1), base = g.basketCost([[id, 5]]);
  assert(base > 0);
  state.staff = [worker(1, 'chef', 3, { perk: 'buy', onDuty: false })]; assert.equal(g.basketCost([[id, 5]]), base, 'off duty: no cut');
  state.staff[0].onDuty = true; assert.equal(g.basketCost([[id, 5]]), Math.ceil(base * .9), 'on duty: 10 % less');
  state.gold = 1e6; const before = state.gold, paid = g.orderIn(id, 5);
  assert.equal(paid, Math.ceil(base * .9)); assert.equal(before - state.gold, paid, 'the gold and the price agree');
  state.market.ordered = {}; state.staff = [];
}

{ // 迎宾小飞: calling in and calming work twice as well; two of them never add up beyond that.
  state.staff = [worker(1, 'waiter', 6)]; g.setIdle({ 1: 99 }); g.stepDoor(false);
  const plain = { ...g.door }; assert(plain.lure > 0 && plain.calm > 0);
  state.staff = [worker(1, 'waiter', 6, { perk: 'door' })]; g.setIdle({ 1: 99 }); g.stepDoor(false);
  assert(Math.abs(g.door.lure - 2 * plain.lure) < 1e-9 && Math.abs(g.door.calm - 2 * plain.calm) < 1e-9, 'twice as much');
  state.staff = [worker(1, 'waiter', 6, { perk: 'door' }), worker(2, 'waiter', 6)]; g.setIdle({ 1: 99, 2: 99 }); g.stepDoor(false);
  const pair = { ...g.door }; state.staff = [worker(1, 'waiter', 6), worker(2, 'waiter', 6)]; g.setIdle({ 1: 99, 2: 99 }); g.stepDoor(false);
  assert(Math.abs(pair.lure - 2 * g.door.lure) < 1e-9, 'still the same two at the door, the same times 2');
  g.setIdle({}); state.staff = [];
}

{ // 省料大妈: 6 % more chance that a dish uses no food, on duty.
  state.upgrades.thrift = 3; state.staff = [];
  assert(Math.abs(g.thriftNow() - .06) < 1e-9);
  state.staff = [worker(1, 'chef', 3, { perk: 'thrift', onDuty: false })]; assert(Math.abs(g.thriftNow() - .06) < 1e-9, 'off duty');
  state.staff[0].onDuty = true; assert(Math.abs(g.thriftNow() - .12) < 1e-9, 'on duty');
  vm.runInContext('globalThis.__random = Math.random; Math.random = () => .1', c);
  const dish = { materials: { rust_plate: 2 } };
  state.staff[0].onDuty = false; state.vault.rust_plate = 5; assert.equal(g.deduct(dish), false); assert.equal(state.vault.rust_plate, 3, 'food used');
  state.staff[0].onDuty = true; assert.equal(g.deduct(dish), true); assert.equal(state.vault.rust_plate, 3, 'no food used');
  vm.runInContext('Math.random = globalThis.__random', c);
  state.staff = []; state.upgrades.thrift = 0;
}

{ // 夜班鬼手: only the evening shift, and no stamina lost on it.
  const hour = Math.floor(Date.now() / 3600000) * 3600000, ev = hour + 30 * 60000;
  const run = (staff, from, to) => { state.staff = staff; state.lastStaffMin = Math.floor(from / 60000) - 1; g.minutes(to); return staff; };
  const [night, plain] = run([worker(1, 'chef', 3, { perk: 'night', shiftMorning: false, onDuty: false }), worker(2, 'chef', 3, { shiftMorning: false, onDuty: false })], ev, ev + 20 * 60000);
  assert(night.onDuty && plain.onDuty); assert.equal(night.stamina, 100, 'no stamina lost'); assert(plain.stamina < 100, 'the others tire');
  const [m] = run([worker(3, 'waiter', 3, { perk: 'night', shiftMorning: false, onDuty: true })], hour, hour + 10 * 60000);
  assert(!m.onDuty, 'never on duty in the morning');
  state.staff = [];
}

{ // 看店老憨: while away the diner runs at 40 % in place of 25 %.
  state.staff = []; assert.equal(g.awayRate(), D.AWAY.rate);
  state.staff = [worker(1, 'waiter', 3, { perk: 'away', shiftMorning: false, shiftEvening: false })]; assert.equal(g.awayRate(), D.AWAY.rate, 'with no shift he minds nothing');
  state.staff[0].shiftEvening = true; assert.equal(g.awayRate(), .4); assert(D.AWAY.keen > D.AWAY.rate);
  state.staff = [worker(1, 'waiter', 3, { perk: 'away' }), worker(2, 'waiter', 3, { perk: 'away' })]; assert.equal(g.awayRate(), .4, 'never above 40 %');
  state.staff = [];
}

{ // 暗厨阿毒: what he cooks is marked safe; another cook's dish is not.
  state.layout = [{ uid: 1, id: 'f_counter', x: 3, y: 0 }, { uid: 2, id: 'f_barrel_stove', x: 0, y: 0 }, { uid: 3, id: 'f_barrel_stove', x: 1, y: 0 },
    { uid: 4, id: 'f_scrap_table', x: 0, y: 2 }, { uid: 5, id: 'f_scrap_table', x: 2, y: 2 }];
  state.staff = [worker('c1', 'chef', 4, { perk: 'safe' }), worker('c2', 'chef', 4), worker('w1', 'waiter', 3)];
  state.queue = []; state.checkoutQueue = []; state.dirtyTables = [];
  const order = t => ({ uid: 900 + t, ticket: t, phase: 'cooking', arrived: true, methods: ['flame'], stages: [{ id: 'f_barrel_stove', end: 6 }], cookDuration: 6, elapsed: 0,
    patienceSeconds: 9999, patienceMax: 100, patienceLeft: 100, custName: 'g' + t, dishName: 'soup', price: 10, deliverDuration: 2, eatDuration: 50 });
  state.seats = [order(1), order(2)]; g.plan();
  for (const s of state.seats) assert.equal(s.safeDark, s.cook === 'c1', 'safe only from his pan');
  assert(state.seats.some(s => s.cook === 'c1') && state.seats.some(s => s.cook === 'c2'));
  assert(/front\.darkStars \* D\.DARK\.poisonRate \* \(front\.safeDark \? D\.DARK\.aduKeep : 1\)/.test(fs.readFileSync('app.js', 'utf8')), 'the poison roll cuts safe dishes by aduKeep');
  state.seats = []; state.staff = [];
}

{ // The next-level line and the card name them; the staff to come are on the list of what is still to come.
  state.open.all = false; state.staff = [];
  level(3); assert(g.nextOpens().includes('采买老赵') && g.nextOpens().includes('迎宾小飞'), 'the line names them');
  level(4); assert(!g.nextOpens().includes('采买老赵') && g.nextOpens().includes('省料大妈'));
  const group = lv => g.openGroups.map(f => f(lv, [])).filter(Boolean).find(x => x.title === '新人才');
  assert.equal(group(4).count, 2); assert(group(4).html.includes('采买老赵') && group(4).html.includes('staff-sprite-thumb') && group(4).html.includes('当值时，买食材便宜 10%'));
  assert(!group(2), 'no group where nothing opens');
  level(1); const fold = g.comingFold(); assert(D.SPECIAL_STAFF.every(k => fold.includes(k.name)));
  level(7); const later = g.comingFold(); assert(later.includes('暗厨阿毒') && !later.includes('看店老憨') && !later.includes('采买老赵'));
  state.staff = [worker(1, 'chef', 3, { perk: 'safe' })]; assert(!g.comingFold().includes('暗厨阿毒'), 'not once he works here');
  state.staff = []; state.open.all = true; level(1); assert(!g.nextOpens().includes('采买老赵') && !g.comingFold());
  state.open.all = false;
}

{ // A save from before the levels locks nothing: its market is not limited and every special kind may come.
  const old = g.load(fs.readFileSync('tests/saves/v13.100.json', 'utf8'));
  assert.equal(old.open.all, true);
  state.open.all = old.open.all; state.floor = old.floor || 0; state.staff = [];
  assert.equal(g.talentTop(), 10); same(g.specialsOpen().map(k => k.id), ids);
  state.open.all = false;
}
console.log('Special staff passed: market limits, one special an hour, six skills measured, next-level line, old saves');
