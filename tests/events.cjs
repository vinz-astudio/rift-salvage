// Run from the game root: node tests/events.cjs
// The weekly event: weeks, every boss with every rule, tries, marks, a new week, sending, places engraved.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = Date.UTC(2026, 11, 23, 9), synced = true; const els = {}, db = {}, uid = 'uid-me';
const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, confirm: () => true, document: { getElementById: get, createElement: get, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
  localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
vm.runInContext('Date.now = () => wall()', c);
const weeks = {}, blocked = [], sorted = w => Object.values(weeks[w] || {}).sort((a, b) => a.score - b.score);
c.window.RiftCloud = { user: { uid }, social: { shop: async () => null, inbox: async () => [], notices: async () => [] }, ranks: { put: async () => {}, top: async () => [], of: async () => [], blocked: async () => blocked,
  eventPut: async (w, row) => { weeks[w] ??= {}; if (row) weeks[w][uid] = { ...row, scoreAt: now }; else delete weeks[w][uid]; }, eventTop: async (w, n) => sorted(w).slice(0, n), eventOf: async (w, ids) => sorted(w).filter(r => ids.includes(r.uid)) } };
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'events', 'app']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
let fight = null; const G = c.window.RIFT_GAME; c.window.RIFT_GAME = Object.create(G, { synced: { get: () => synced }, frenzy: { value: (spec, done) => { fight = { spec, done }; return true; } } });
vm.runInContext(fs.readFileSync('social.js', 'utf8'), c, { filename: 'social.js' });
const { RIFT_EVENTS: E, RIFT_HONORS: H, RIFT_ADVENTURE: A, RIFT_SOCIAL } = c.window, s = G.state, T = RIFT_SOCIAL._test.events._test, page = () => get('socialBody').innerHTML;
const mails = () => (s.social?.mail || []).map(m => m.title), rest = async () => { RIFT_SOCIAL._test.events.rest(); for (let i = 0; i < 8; i++) await null; await new Promise(setImmediate); };

(async () => {
  // Weeks turn on Monday 00:00 UTC+8. The rules count the same way.
  const monday = Date.UTC(2026, 11, 27, 16); assert.equal(E.weekOf(monday - 1), E.FIRST); assert.equal(E.weekOf(monday), E.FIRST + 1); assert.equal(E.endOf(E.FIRST), monday);
  const rules = fs.readFileSync('firestore.rules', 'utf8'); assert(rules.includes('(ms - 316800000) / 604800000.0')); assert.equal(4 * 86400000 - 8 * 3600000, 316800000); assert(rules.includes(`score >= ${c.window.RIFT_BOARDS.LEAST.score} `));

  // Every week can be played: life, kit and rule are there, and a kit really wins.
  const seen = new Set();
  for (let w = E.FIRST; w < E.FIRST + 60; w++) {
    const ev = E.eventOf(w), { boss, battle: b } = E.setUp(ev); seen.add(ev.title); assert(ev.life > 1000 && ev.no === w - E.FIRST + 1);
    for (const k of ev.kit.skills) { assert(A.SKILLS[k.ids[0].id] && A.TRIGGERS[k.on]); } assert.equal(E.CAST.find(x => x.key === boss.key).arc, ev.boss.arc, 'the boss of the cast stays as it is'); assert(!boss.play && boss.name && boss.icon, 'the plain ring');
    if (ev.rule.hearts) assert(b.lives === 1 && !b.guard); let n = 0; while (b.hp > 0 && n++ < 900) b.press(true, n % 3 === 0, n % 2 === 0, 'purple'); assert.equal(b.hp, 0, ev.title);
    assert(ev.title !== E.eventOf(w + 1).title);
  }
  assert.equal(seen.size, 15);
  const plain = A.battle(1000, [], {}, {}), glass = E.setUp({ ...E.eventOf(E.FIRST), rule: E.RULES.find(r => r.id === 'glass') }).battle; plain.hurt(100); const was = glass.hp; glass.hurt(100); assert.equal(was - glass.hp, Math.round(1.6 * 28 * glass.might())); assert.equal(28 * glass.might(), 34.3, 'lent gear only: the player\'s level gives nothing here');

  // Closed before the last floor.
  get('socialTabs').dataset.page = 'event'; T.draw(); assert(page().includes('再扩建') && !page().includes('eventGo') && !page().includes('data-eclaim'), 'a look at the event, without keys'); assert(!s.honors?.event?.week, 'nothing is counted while closed');
  assert.equal(E.waiting(s).length, 0); s.floor = G.D.FLOORS.length - 1; G.save(); assert(H.isOpen(s));

  // Three tries a day, counted from the start. Practice is free and never counts.
  get('socialTabs').dataset.page = 'event'; T.play(false); fight.done(true, 30, 1); assert.equal(E.record(s).best, 0); assert.equal(E.left(s), 3);
  T.play(true); assert.equal(E.left(s), 2); assert(fight.spec.boss && fight.spec.battle); fight.done(false, 50, .4); assert.equal(E.record(s).best, 0); get('socialTabs').dataset.page = 'event'; T.draw(); assert(page().includes('40%')); assert.equal(page().match(/class="event-goal /g).length, 3); assert.equal(E.met(s).length, 0);
  T.play(true); fight.done(true, 86.04, 1); assert.equal(E.record(s).best, 86); assert.equal(JSON.stringify(E.waiting(s)), '["rave1","rave2"]'); assert.equal(E.met(s).join(), 'rave1,rave2');
  T.play(true); fight.done(true, 99, 1); assert.equal(E.record(s).best, 86); assert.equal(E.left(s), 0); fight = null; T.play(true); assert.equal(fight, null); now += 86400000; assert.equal(E.left(s), 3);
  assert(c.window.__RIFT_TEST__.todoList().some(x => x[0] === '[data-eclaim="rave2"]' && x[1] === '#raidEvent' && x[2] === `[data-raid="${E.raidOf()}"]`));

  // A fight that ends in another week does not count for it.
  assert.equal(E.finish(s, E.FIRST - 1, 20), false);

  // Claimed once a week; the next week settles what was left and counts again.
  assert(E.claim(s, 'rave1')); assert(!E.claim(s, 'rave1')); assert.equal(s.honors.times.rave1, 1); assert(s.honors.got.rave1);
  await T.send(); assert.equal(weeks[E.FIRST][uid].score, 86); weeks[E.FIRST].x = { uid: 'x', code: 'ABCD2345', name: 'x', look: 1, frame: '', medals: [], score: 70, scoreAt: 1 };
  now = monday + 5; await rest(); assert.equal(E.record(s).week, E.FIRST + 1); assert.equal(E.record(s).best, 0); assert.equal(s.honors.times.rave2, 1, 'given without a claim'); assert(!s.honors.times.rave3); assert(mails().some(t => t.includes('上周活动的勋章')));
  assert.equal(JSON.stringify(s.honors.engraved), JSON.stringify([{ week: E.FIRST, place: 2 }])); await rest(); assert.equal(s.honors.engraved.length, 1);
  T.play(true); fight.done(true, 60, 1); for (const id of ['rave1', 'rave2', 'rave3']) assert(E.claim(s, id)); assert.equal(s.honors.times.rave1, 2); assert.equal(s.honors.times.rave3, 1);
  assert.equal(JSON.stringify(H.normalize(JSON.parse(JSON.stringify(s.honors)))), JSON.stringify(s.honors), 'survives a reload');
  RIFT_SOCIAL._test.renderMarks(); assert(page().includes('狂想·铜 ×2') && page().includes('第 1 周 第 2 名'));

  // Off the boards, and GM saves: nothing is sent, the rewards stay.
  await rest(); delete weeks[E.FIRST + 1]; s.honors.off = true; await T.send(); assert(!weeks[E.FIRST + 1]); s.honors.off = false; await T.send(); assert.equal(weeks[E.FIRST + 1][uid].score, 60);
  get('socialTabs').dataset.page = 'event'; await T.load(); assert(page().includes('60.0 秒')); T.draw();

  // A clock set back opens no old week again.
  now -= 8 * 86400000; assert.equal(E.record(s).week, E.FIRST + 1);
  console.log('Events passed: weeks, rules, tries, marks, settling, engraving, sending');
})().catch(e => { console.error(e); process.exit(1); });
