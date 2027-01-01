// Run from the game root: node tests/idle.cjs
// The diner is an idle game: it runs by the real clock while exploring, in the background and while closed.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = 1.8e12;
function boot(save) {
  const els = {}, db = save ? { rift_bistro_v7: JSON.stringify(save) } : {}; let clock = null, sounds = 0, writes = 0;
  const get = id => els[id] ??= { hidden: id === 'awayCard', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: {}, dataset: {}, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, confirm: () => true, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k], setItem: (k, v) => { db[k] = v; writes++; } }, setTimeout: noop, clearTimeout: noop, setInterval: (f, ms) => { if (ms === 1000) clock = f; }, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now, FileReader: class { readAsText(text) { this.result = text; this.onload(); } } });
  vm.runInContext('Date.now = () => wall()', c);
  vm.runInContext('{ let seed = 20261; Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647; }', c);   // the same luck in every run
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback','adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, D, importSave, mode: setMainMode };})();');
    if (f === 'feedback') s += ';window.BistroAudio.cue = () => heard();';
    c.heard = () => { sounds++; };
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  require('./saves/older.cjs')(c.game.state, c.game.D);
  return { ...c.game, get state() { return c.game.state; }, get, tick: n => { for (let i = 0; i < n; i++) { now += 1000; clock(); } }, jump: s => { now += s * 1000; clock(); }, saved: () => JSON.parse(db.rift_bistro_v7), get sounds() { return sounds; }, get writes() { return writes; } };
}
const stock = s => { s.upgrades.decor=6; // Keep stock profitable across a week of queueing and delivery.
  s.vault = { cracked_bowl: 6, rotten_beef: 1e6 }; s.dishes = [{ id: 1, name: 'd', steps: 2, reqLevel: 1, edibleStars: 1, darkStars: 0, materials: { rotten_beef: 1 } }]; s.menu = { 1: { active: true, price: 25 } }; s.rep = 60; };
const g = boot(); stock(g.state); g.tick(2);
let gold = g.state.gold; g.tick(600); const full = g.state.gold - gold; assert(full > 300, 'runs in the diner'); assert(g.sounds > 0, 'the coins ring in the diner');
g.mode('ar'); const quiet = g.sounds; gold = g.state.gold; g.tick(600); const exploring = g.state.gold - gold;
assert.equal(g.sounds, quiet, 'the diner works without a sound while the player is elsewhere');
assert(exploring > full * .5 && exploring < full * 2, 'exploring earns the same: ' + exploring + ' / ' + full); assert(g.get('awayCard').hidden);
// Short switch to another app: full pace, no report.
gold = g.state.gold; g.jump(50); assert(g.state.gold >= gold); assert(g.get('awayCard').hidden);
// Locked for ten minutes: a quarter of the pace, one save, silent, reported.
gold = g.state.gold; const heard = g.sounds, writes = g.writes; g.jump(600); const part = g.state.gold - gold;
assert(part > full * .08 && part < full * .45, 'a quarter of the pace: ' + part + ' / ' + full); assert.equal(g.sounds, heard); assert.equal(g.writes, writes + 1);
assert.equal(g.get('awayCard').hidden, false); assert(g.get('awayText').innerHTML.includes('10 分钟')); g.get('awayClose').onclick(); assert(g.get('awayCard').hidden);
// Closed and opened again.
g.tick(1); const file = g.saved(); now += 3600e3; const again = boot(file);
assert(again.state.gold > file.gold + full, 'closed for an hour: ' + (again.state.gold - file.gold)); assert(again.get('awayText').innerHTML.includes('1 小时 0 分')); assert.equal(again.state.energy, 12);
assert.equal(boot(again.saved()).state.gold, again.state.gold, 'opening twice pays once');
// The report is a card, not mail: nothing is stored, and copies from older saves go. Other mail stays.
assert(!again.saved().social?.mail?.length, 'no mail about the time away');
const mailed = { ...again.saved(), social: { mail: [{ tab: 'game', title: '🌙 离店营业结算' }, { tab: 'game', title: '🌙 Offline Diner Summary' }, { tab: 'game', title: '💡 领悟了菜谱' }, { tab: 'official', title: '🌙 夜间维护' }] } };
assert.equal(boot(mailed).state.social.mail.map(m => m.title).join(), '💡 领悟了菜谱,🌙 夜间维护');
// Never more than the limit, and quick even then.
const base = again.saved(), earn = h => { now = base.seenAt + h * 3600e3; const t = performance.now(), x = boot(base); return [x.state.gold - base.gold, performance.now() - t]; };
const [four] = earn(4), [night] = earn(8), [week, ms] = earn(168); assert(night > four * 1.5, 'a night counts in full: ' + four + ' / ' + night); assert(Math.abs(week / night - 1) < .15, 'limit: ' + night + ' / ' + week); assert(ms < 4000, 'catch-up took ' + ms);
// A slow night away wears staff on both shifts no more than four open hours: nobody quits over it.
now = base.seenAt + 8 * 3600e3; const crew = boot({ ...base, menu: {}, gold: 1e6, lastStaffMin: Math.floor(base.seenAt / 60000), staff: [{ uid: 'w', id: 'w', role: 'waiter', name: 'w', skill: 1, greetBonus: .1, wage: 40, shiftMorning: true, shiftEvening: true, onDuty: true, stamina: 100, mood: 100, loyalty: 100, restStartMin: null }] });
assert.equal(crew.state.staff.length, 1, 'stays through the night'); assert(crew.state.staff[0].stamina < 100, 'but tires');
now = base.seenAt - 5000e3; assert.equal(boot(base).state.gold, base.gold, 'a clock set back pays nothing');
assert.equal(boot({ ...base, seenAt: undefined }).state.gold, base.gold, 'older saves start counting now');
assert(/state\.seenAt = Date\.now\(\);\s+\/\/ an old file/.test(fs.readFileSync('app.js', 'utf8')), 'imported files earn nothing for their age');
// Levels bought for the old seat cap become thrift levels, once.
const ups = u => boot({ ...base, seenAt: now, upgrades: u }).state.upgrades;
assert.equal(ups({ chef: 3, seats: 4 }).thrift, 4); assert.equal(ups({ chef: 3, seats: 4 }).seats, undefined); assert.equal(ups({ chef: 3, seats: 4 }).chef, 3);
assert.equal(ups({ seats: 6 }).thrift, 6); assert.equal(ups({}).thrift, 1); assert.equal(ups({ seats: 2, thrift: 5 }).thrift, 5);
// Progress brought over from before the change is converted at once too, not only after a reload.
const guest = boot(); guest.importSave(JSON.stringify({ state: { ...base, boxes: [[]], upgrades: { chef: 3, seats: 4 } } }));
assert.equal(guest.state.upgrades.thrift, 4); assert.equal(guest.state.upgrades.chef, 3); assert.equal(guest.state.upgrades.seats, undefined);
// Quick items of saves up to v13.50 are bought back once, with a letter; readied ones count too.
{ const adv = { seed: 3, combatInv: { medkit: 2, stim: 1, emp_trap: 'x', smoke_warp: 1 }, primed: { emp_trap: true } }, plain = boot({ ...base, seenAt: now, adv: { seed: 3 } }).state, paid = boot({ ...base, seenAt: now, adv }).state;
  assert.equal(paid.gold - plain.gold, 2 * 60 + 90 + 95 + 80); assert.equal(paid.adv.combatInv, undefined); assert.equal(paid.adv.primed, undefined);
  assert.equal(paid.social.mail.filter(m => m.id === 'belt-repaid').length, 1); assert(!plain.social?.mail?.some(m => m.id === 'belt-repaid'));
  const again = boot({ ...JSON.parse(JSON.stringify(paid)), seenAt: now }).state; assert.equal(again.gold, paid.gold); assert.equal(again.social.mail.filter(m => m.id === 'belt-repaid').length, 1); }
console.log('Idle passed: 10 min open', full, 'exploring', exploring, 'locked', part, '| 4 h', four, '| 8 h', night, 'in', Math.round(ms), 'ms');
