// Run from the game root: node tests/daily.cjs
// Daily tasks can always be done again, a leftover upgrade task is exchanged, and gold is written short or in full.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, KEY = 'rift_bistro_v7';
function boot(db = {}) {
  const els = {};
  const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
  return { s: c.window.__RIFT_TEST__.getState(), D: c.window.RIFT_DATA, get, db };
}
const { s, D, db } = boot();

// Nothing on offer ends at a top level.
assert(!D.DAILY_QUEST_TEMPLATES.some(t => t.type === 'upgrade_any'));
assert.equal(s.daily.quests.length, 4);

// An old save with the upgrade task in hand: exchanged when unfinished, left alone when finished or claimed.
const old = { id: 'dq_upg', type: 'upgrade_any', title: '店面设施升级', desc: '', target: 1, rewardGold: 180, rewardXp: 50, rewardEnergy: 2 };
const pick = type => ({ ...D.DAILY_QUEST_TEMPLATES.find(t => t.type === type), prog: 1, claimed: false });
const load = q => { const save = JSON.parse(JSON.stringify(s)); save.daily = { date: s.daily.date, quests: [pick('explore_scan'), q, pick('capture'), pick('serve_customer')] }; return boot({ ...db, [KEY]: JSON.stringify(save) }).s.daily.quests; };
for (let n = 0; n < 30; n++) {
  const now = load({ ...old, prog: 0, claimed: false });
  assert.equal(now.length, 4); assert.equal(new Set(now.map(q => q.type)).size, 4); assert.equal(now[1].prog, 0);
  assert(now.every(q => D.DAILY_QUEST_TEMPLATES.some(t => t.type === q.type)));
  assert.deepEqual([0, 2, 3].map(i => now[i].prog), [1, 1, 1], 'the other tasks keep their progress');
}
assert.equal(load({ ...old, prog: 1, claimed: false })[1].type, 'upgrade_any', 'a finished one can still be claimed');
assert.equal(load({ ...old, prog: 1, claimed: true })[1].claimed, true);

// The duel task: only for a player who has a door of their own.
for (const auto of [0, 5]) { let seen = 0; for (let n = 0; n < 40; n++) { const save = JSON.parse(JSON.stringify(s)); save.duel = { auto }; save.daily = { date: '', quests: [] }; const q = boot({ ...db, [KEY]: JSON.stringify(save) }).s.daily.quests; assert.equal(q.length, 4); seen += q.some(x => x.type === 'duel_play'); } assert.equal(seen > 0, !!auto); }

// Gold: in full below 100,000, then short and never rounded up.
for (const [n, text] of [[0, '0'], [950, '950'], [1234, '1,234'], [99999, '99,999'], [100000, '100k'], [123456, '123k'], [999999, '999k'], [1000000, '1m'], [1239999, '1.23m'], [12345678, '12.3m'], [999999999, '999m'], [1050000000, '1.05b'], [2.5e12, '2,500b']]) assert.equal(D.shortMoney(n), text);
assert.equal(D.money(1234567), '1,234,567'); assert.equal(D.money(undefined), '0');
console.log('Daily passed: repeatable tasks, exchanged leftovers, short and full gold');
