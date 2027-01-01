// Run from the game root: node tests/events.cjs
// The weekly event: weeks, rings and rules of every week, tries, marks, kit, materials, a new week, sending, places engraved.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = Date.UTC(2026, 11, 23, 9), synced = true; const els = {}, db = {}, uid = 'uid-me';
const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, confirm: () => true, document: { getElementById: get, createElement: get, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
  localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
vm.runInContext('Date.now = () => wall()', c);
const weeks = {}, blocked = [], sorted = w => Object.values(weeks[w] || {}).sort((a, b) => b.score - a.score);
c.window.RiftCloud = { user: { uid }, social: { shop: async () => null, inbox: async () => [], notices: async () => [] }, ranks: { put: async () => {}, top: async () => [], of: async () => [], blocked: async () => blocked,
  eventPut: async (w, row) => { weeks[w] ??= {}; if (row) weeks[w][uid] = { ...row, scoreAt: now }; else delete weeks[w][uid]; }, eventTop: async (w, n) => sorted(w).slice(0, n), eventOf: async (w, ids) => sorted(w).filter(r => ids.includes(r.uid)) } };
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
let fight = null; const G = c.window.RIFT_GAME; c.window.RIFT_GAME = Object.create(G, { synced: { get: () => synced }, frenzy: { value: (spec, done) => { fight = { spec, done }; return true; } } });
vm.runInContext(fs.readFileSync('social.js', 'utf8'), c, { filename: 'social.js' });
const { RIFT_EVENTS: E, RIFT_HONORS: H, RIFT_ADVENTURE: A, RIFT_SOCIAL } = c.window, s = require('./saves/older.cjs')(G.state, c.window.RIFT_DATA), T = RIFT_SOCIAL._test.events._test, page = () => get('socialBody').innerHTML + get('socialFoot').innerHTML;
const mails = () => (s.social?.mail || []).map(m => m.title), rest = async () => { RIFT_SOCIAL._test.events.rest(); for (let i = 0; i < 8; i++) await null; await new Promise(setImmediate); };

(async () => {
  // Weeks turn on Saturday 12:00 UTC+8, first after the one that is under way since 2026-12-28. The rules count the same way.
  const noon = Date.UTC(2026, 11, 26, 4); assert.equal(E.weekOf(noon - 1), E.FIRST); assert.equal(E.weekOf(noon), E.FIRST + 1); assert.equal(E.endOf(E.FIRST), noon);
  const rules = fs.readFileSync('firestore.rules', 'utf8'); assert(rules.includes('(ms - 187200000) / 604800000.0')); assert.equal(E.endOf(-1), 187200000);
  // Up to v14.15 the week turned on Monday 00:00. From that Monday to Saturday noon both counts give the same number: a week under way goes on, only its end is nearer.
  { const before = ms => Math.floor((ms - 316800000) / 604800000), mon = Date.UTC(2026, 11, 27, 16), sat = Date.UTC(2027, 0, 2, 4);
    for (let t = mon; t < sat; t += 1800000) assert.equal(E.weekOf(t), before(t)); assert.equal(E.weekOf(sat - 1), before(sat - 1)); assert.equal(E.weekOf(sat), before(sat) + 1); assert.equal(E.weekOf(mon + 604800000), before(mon + 604800000)); }

  assert(rules.includes('/weeks/{week}/damage/{uid}') && rules.includes('request.resource.data.score > resource.data.score') && fs.readFileSync('cloud-sync.js', 'utf8').includes("orderBy('score', 'desc')"));

  // Every week can be played: three rings, all different, two rules, and a kit without a useless skill.
  const seen = new Set();
  for (let w = E.FIRST; w < E.FIRST + 80; w++) {
    const ev = E.eventOf(w); seen.add(ev.rings.map(r => r.id).join()); assert(ev.no === w - E.FIRST + 1 && ev.boss !== E.eventOf(w + 1).boss);
    assert.equal(new Set([...ev.rings, ...ev.picks]).size, 5); assert.equal(ev.icon.join(), 'undying,' + A.BOSSES.indexOf(ev.boss));
    const kit = E.advise(ev); assert.equal(kit.length, 4); assert(kit.every(k => !E.useless(ev, k.id))); assert.equal(new Set(kit.map(k => k.on)).size, 4);
    ev.goals.forEach((g, i) => assert(g.need > (i ? ev.goals[i - 1].need : 5000)));
    for (const third of ev.picks) {
      const { boss, battle: b } = E.setUp(ev, third, kit), plays = g => A.plays(boss, g);
      assert(plays(ev.rings[0].id) && !plays(ev.rings[1].id) && !plays(third.id)); assert(!boss.grow(19.9)); assert(boss.grow(20)); assert(plays(ev.rings[1].id) && !plays(third.id));
      const slow = boss.pace; assert(boss.grow(40)); assert(plays(third.id) && boss.games.length === 3 && b.phase === 3 && boss.pace > slow && boss.shrink > 0); assert(!boss.grow(80));
      if (plays('armor')) assert.equal(b.plates, 3);
      // Nothing beats it, and all damage is counted.
      for (let i = 0; i < 900; i++) { const was = b.total; A.foePress(b, boss, { hit: true, sharp: i % 3 === 0, right: i % 2 === 0, zone: 'purple' }); assert(b.total > was); } assert(b.hp > 1e6 && Number.isInteger(b.total));
      assert.equal(E.RINGS.find(r => r.id === third.id).boss.grades.length, 4, 'the bosses themselves stay as they are');
    }
  }
  assert.equal(seen.size, 20);
  // The pointer starts as fast as at hard. The first week keeps the speed and the marks its scores were made with.
  { const at = w => { const ev = E.eventOf(w), b = E.setUp(ev, ev.picks[0], E.advise(ev)).boss, start = b.speed * b.pace; b.grow(120); return [start, b.speed * b.pace]; }, hard = A.BOSSES.map(b => b.grades[2].speed);
    assert.deepEqual(at(E.FIRST), [1.9, 3.8]); assert.deepEqual(Array.from(E.eventOf(E.FIRST).goals, g => g.need), [10500, 21500, 42500, 58500]);
    for (const w of [1, 7, 40]) { const [start, end] = at(E.FIRST + w); assert(start >= Math.min(...hard) && start <= Math.max(...hard)); assert(end > start && end < 3.4, 'slower in the end than the first week'); } }
  // The rules of the week, the saves, and the poison of a wrong colour.
  {
    const ev = E.eventOf(E.FIRST), find = (l, id) => l.find(x => x.id === id), third = find(E.RINGS, 'colour'), kit = [{ on: 'combo3', id: 'torch' }, { on: 'sharp2', id: 'counter_parry' }, { on: 'alt3', id: 'hands' }, { on: 'crit2', id: 'jar' }];
    const make = (immune, damp, ring = find(E.RINGS, 'armor')) => { const b = E.setUp({ ...ev, immune: find(E.IMMUNE, immune), damp: find(E.DAMP, damp) }, ring, kit).battle; b.rng = () => .99; return b; }, does = f => { const was = f.b.total; f.go(f.b); return f.b.total - was; };
    const key = b => does({ b, go: b => b.press(true, false, false, 'purple') }), skill = (b, id) => does({ b, go: b => b.cast(id, 1) });
    assert.equal(key(make('cold', 'hide')), 18); assert.equal(key(make('cold', 'hush')), 36); assert.equal(key(make('cold', 'hush', third)), 40, 'the bonus of the ring'); assert.equal(skill(make('cold', 'hide'), 'torch'), 63); assert.equal(skill(make('cold', 'hush'), 'torch'), 31);
    const b = make('heat', 'hide'); assert.equal(skill(b, 'torch'), 0); assert.equal(b.mark, null, 'no taste either'); assert(skill(b, 'quantum') > 0);
    for (let i = 0; i < 9; i++) { b.guard = 1; b.press(false, false); if (b.lives <= 0) break; } assert.equal(b.misses, 5, 'two saves and three hearts'); assert.equal(b.saves, 0);
    const h = make('heat', 'hide'); h.lives = 1; h.heal(3); assert.equal(h.lives, 3); assert.equal(h.saves, 0); h.lives = 1; h.heal(1); assert.equal(h.lives, 1);
    const f = E.setUp({ ...ev, rings: [third, ev.rings[0]] }, ev.picks[1], kit); f.battle.saves = 0; f.battle.press(true, false); A.foePress(f.battle, f.boss, { hit: true, right: true, zone: 'left' }); assert(f.battle.lives === 3 && f.battle.venom > 0 && f.battle.guard === 0);
  }
  // From week 2 on there is no cap: shields, parries, hearts back and the last bite do what their texts say, as often as they go off.
  {
    const one = E.eventOf(E.FIRST), ev = E.eventOf(E.FIRST + 1), kit = [{ on: 'combo3', id: 'torch' }, { on: 'sharp2', id: 'counter_parry' }, { on: 'alt3', id: 'hands' }, { on: 'crit2', id: 'jar' }];
    assert(E.capped(one) && E.savesOf(one) === 2 && E.setUp(one, one.picks[0], kit).battle.saves === 2, 'week 1 keeps its cap');
    for (const w of [1, 2, 39, 80]) assert(!E.capped(E.eventOf(E.FIRST + w)), 'no cap in week ' + (w + 1));
    const make = () => { const b = E.setUp(ev, ev.picks[0], kit).battle; b.rng = () => .99; return b; };
    const b = make(); for (let i = 0; i < 9; i++) { b.guard = 1; b.press(false, false); } assert.equal(b.misses, 9); assert.equal(b.lives, 3, 'every shield holds');
    const h = make(); for (let i = 0; i < 4; i++) { h.lives = 1; h.heal(3); assert.equal(h.lives, 3, 'every heart comes back'); }
    // Every skill goes with every trigger, and hammering without aim does no damage by its misses.
    { const st = { honors: { kit: kit.map(k => ({ ...k })) } }; assert.deepEqual(JSON.stringify(E.kitOf(st, ev)), JSON.stringify(kit)); E.put(st, ev, 3, 'on', 'miss1'); assert.equal(st.honors.kit[3].on, 'miss1');
      for (const id of ['feast', 'jar', 'counter_parry', 'freezer']) { const x = E.setUp(ev, ev.picks[0], [{ on: 'miss1', id }, { on: 'sharp2', id: 'torch' }, { on: 'alt3', id: 'quantum' }, { on: 'crit2', id: 'fry_drum' }]).battle; for (let i = 0; i < 30; i++) { x.lives = 3; x.press(false, false); } assert.equal(x.total, 0, id); } }
    const p = make(); for (let i = 0; i < 6; i++) { p.parry = 1; assert(p.press(false, false).parried); } assert.equal(p.lives, 3); assert.equal(p.total, 0, 'a parry only protects');
    const l = make(); for (let i = 0; i < 3; i++) { l.lives = 1; l.last = 100; l.press(false, false); assert.equal(l.lives, 2, 'the last bite saves'); }
    const c1 = E.setUp({ ...ev, rings: [E.RINGS.find(r => r.id === 'colour'), ev.rings[0]] }, ev.picks[1], kit); c1.battle.press(true, false); A.foePress(c1.battle, c1.boss, { hit: true, right: true, zone: 'left' });
    assert(c1.battle.lives === 3 && c1.battle.venom > 0 && c1.battle.guard === 0, 'the wrong colour still poisons and leaves no shield');
  }

  // The event opens when three different bosses are beaten (any difficulty); the permanent boards wait for level 4 and stay closed here.
  assert(!H.isOpen(s) && s.floor < G.D.FLOORS.length - 1); assert(!G.featureOpen('event'), 'closed for a new game');
  s.bestTimes = { [A.bossKey(A.BOSSES[0].key, 0)]: 60, [A.bossKey(A.BOSSES[1].key, 3)]: 60 }; assert(!G.featureOpen('event'), 'two bosses are not enough');
  RIFT_SOCIAL._test.openView('event'); assert.notEqual(get('socialTabs').dataset.page, 'event', 'a closed event does not open');
  s.bestTimes[A.bossKey(A.BOSSES[2].key, 1)] = 60; assert(G.featureOpen('event'), 'three different bosses'); assert(!H.isOpen(s));
  get('socialTabs').dataset.page = 'event'; T.draw(); assert(page().includes('eventGo') && page().includes('data-eslot') && !page().includes('再扩建') && !page().includes('data-eclaim'), 'a new player can enter');

  // The kit has its four slots on top. The close key goes back to the event first and leaves only from there.
  RIFT_SOCIAL._test.openView('event'); T.slot = 2; T.draw(); assert.equal([...get('socialTabs').innerHTML.matchAll(/class="kit-tab/g)].filter(m => m).length - 1, 4); assert(page().includes('data-eskill') && !page().includes('data-eon') && !page().includes('eventGo'));
  get('closeSocial').onclick(); assert.equal(T.slot, -1); assert(page().includes('eventGo')); assert.equal(get('socialTabs').innerHTML, ''); assert.equal(get('socialTabs').dataset.page, 'event');
  // The three keys stand at the foot of the window, not on the page that scrolls. The kit names both rules of the week and opens at a skill without effect.
  { const ev = E.eventOf(E.FIRST), foot = () => get('socialFoot').innerHTML, body = () => get('socialBody').innerHTML, tabs = () => get('socialTabs').innerHTML, dead = Object.keys(A.SKILLS).find(id => E.useless(ev, id)), old = s.honors.kit;
    for (const id of ['eventGo', 'eventTry', 'eventKit']) assert(foot().includes(`id="${id}"`) && !body().includes(`id="${id}"`));
    assert(foot().includes('看限制')); E.put(s, ev, 2, 'id', dead); T.draw(); assert(foot().includes('1 个无效') && !foot().includes('看限制'));
    get('eventKit').onclick(); assert.equal(T.slot, 2); assert.equal(foot(), ''); for (const r of [ev.immune, ev.damp]) assert(tabs().includes(r.name) && tabs().includes(r.text));
    get('closeSocial').onclick(); assert.equal(T.slot, -1); assert(foot().includes('eventGo')); s.honors.kit = old; T.draw(); get('eventKit').onclick(); assert.equal(T.slot, 0);
    RIFT_SOCIAL._test.openView('marks'); assert.equal(foot(), '', 'no other page has these keys'); }
  T.slot = 1; RIFT_SOCIAL._test.openView('event'); assert(page().includes('eventGo'), 'opened again, it starts at the event');

  // Three tries a day, counted from the start. Practice is free and never counts.
  const need = E.eventOf(E.FIRST).goals.map(g => g.need), run = damage => fight.done({ damage, seconds: 71.4, rings: 3 });
  get('socialTabs').dataset.page = 'event'; T.play(false); run(99999); assert.equal(E.record(s).best, 0); assert.equal(E.left(s), 3);
  T.play(true); run(0);
  assert(get('advCard').innerHTML.includes('本场没有造成伤害。') && !get('advCard').innerHTML.includes('endRank'));
  E.record(s).used = 0;
  T.play(true); assert.equal(E.left(s), 2); assert(fight.spec.boss.endless && fight.spec.battle.total === 0); run(need[0] - 1); assert.equal(E.record(s).best, need[0] - 1); get('socialTabs').dataset.page = 'event'; T.draw(); assert(page().includes('撑了 71 秒，到第 3 环')); assert.equal(page().match(/class="event-goal /g).length, 4); assert.equal(E.met(s).length, 0);
  // Start over from the pause menu: the run given up is not kept, and no further try is used.
  { const e = E.record(s), was = [e.used, e.best], over = () => fight.spec.again();
    T.play(true); const left = E.left(s), first = fight.spec.battle; assert(fight.spec.note.includes('这一场不算成绩'));
    first.total = 999999; over(); assert.equal(e.best, was[1]); assert(fight.spec.battle !== first && fight.spec.battle.total === 0); assert.equal(E.left(s), left);
    run(was[1] + 10); assert.equal(e.best, was[1] + 10, 'the run that ends counts');
    e.used = E.TRIES - 1; T.play(true); const last = fight.spec.battle; over(); assert(fight.spec.battle !== last && E.left(s) === 0, 'the last try of the day can start over'); run(0);
    T.play(false); assert.equal(fight.spec.note, ''); const drill = fight.spec.battle; over(); assert(fight.spec.battle !== drill); assert.equal(e.best, was[1] + 10); run(0);
    e.used = was[0]; e.best = was[1]; }
  assert(page().includes('护盾、弹反和回心每场合计只能救 2 次') && !page().includes('弹反架势在活动里禁用'), 'week 1 tells its cap');
  T.play(true); run(need[1] + 7); assert.equal(E.record(s).best, need[1] + 7); assert.equal(JSON.stringify(E.waiting(s)), '["rave1","rave2"]'); assert.equal(E.met(s).join(), 'rave1,rave2');
  T.play(true); run(need[1]); assert.equal(E.record(s).best, need[1] + 7); assert.equal(E.left(s), 0); fight = null; T.play(true); assert.equal(fight, null); now += 86400000; assert.equal(E.left(s), 3);
  assert(c.window.__RIFT_TEST__.todoList().some(x => x[0] === '[data-eclaim="rave2"]' && x[1] === '#raidEvent' && x[2] === '#btnModeMap'));

  // Every run ends on the result card: letter, advice, the way to the next medal. Practice says that nothing is kept.
  { const ev = E.eventOf(E.FIRST), kit = E.advise(ev), card = () => get('advCard').innerHTML, b = o => ({ total: 1000, skill: 900, phase: 3, misses: 0, ...o });
    assert.equal([0, need[0] / 2, ...need].map(n => E.gradeOf(ev, n)).join(), 'C,B,A,S,SS,SSS');
    assert(E.tipOf(ev, kit, ev.picks[0], b({ phase: 1 }), 'down').includes(ev.rings[0].name)); assert(E.tipOf(ev, [{ on: 'miss1', id: Object.keys(A.SKILLS).find(id => E.useless(ev, id)) }], ev.picks[0], b(), 'full').includes('无效'));
    assert.equal(new Set([['left', {}], ['full', { misses: 9 }], ['full', {}], ['full', { skill: 10 }]].map(([end, o]) => E.tipOf(ev, kit, ev.picks[0], b(o), end))).size >= 3, true);
    const best = E.record(s).best; T.play(false); run(need[2]); assert(card().includes('练习不记录成绩') && card().includes('再练一次') && card().includes('>SS<')); assert.equal(E.record(s).best, best); assert(!card().includes('endRank'));
    T.play(true); run(best); assert(card().includes('追平了本周最高成绩！'));
    E.record(s).used--;
    T.play(true); run(best - 5); assert(card().includes('还差 5') && card().includes('领取奖励 ×2') && card().includes('endRank')); now += 86400000 * 0; }

  // The kit and the third ring: taking what another slot has swaps the two, and both stay in the save.
  { const ev = E.eventOf(E.FIRST), was = E.kitOf(s, ev); E.put(s, ev, 0, 'id', was[1].id); assert.equal(E.kitOf(s, ev)[1].id, was[0].id); E.put(s, ev, 2, 'on', 'miss1'); assert.equal(E.kitOf(s, ev)[2].on, 'miss1');
    s.honors.ring = ev.picks[2].id; assert.equal(E.thirdOf(s, ev), ev.picks[2]); s.honors.ring = ev.rings[0].id; assert.equal(E.thirdOf(s, ev), ev.picks[0], 'never a ring twice'); s.honors.ring = ev.picks[2].id;
    const back = H.normalize(JSON.parse(JSON.stringify(s.honors))); assert.equal(JSON.stringify(back.kit), JSON.stringify(s.honors.kit)); assert.equal(back.ring, s.honors.ring); assert.equal(H.normalize({ kit: [{ on: 'x', id: 'torch' }] }).kit, null); }

  // A fight that ends in another week does not count for it.
  assert.equal(E.finish(s, E.FIRST - 1, 1e5), false);

  // Claimed once a week, with a few materials and never gear; the next week settles what was left and counts again.
  const stock = () => Object.values(s.vault).reduce((n, x) => n + x, 0), had = stock();
  assert(E.claim(s, 'rave1')); assert(!E.claim(s, 'rave1')); assert.equal(s.honors.times.rave1, 1); assert(s.honors.got.rave1);
  { const gifts = E.giftsOf(s.honors, 'junk'); assert.equal(Object.values(gifts).reduce((n, x) => n + x, 0), 10); assert(Object.keys(gifts).every(id => [1, 2].includes(G.D.ITEMS[id].tier) && G.D.ITEMS[id].cat === 'junk')); assert.equal(s.honors.owed.length, 0); }
  await rest(); await T.send(); assert.equal(weeks[E.FIRST][uid].score, need[1] + 7); weeks[E.FIRST].x = { uid: 'x', code: 'ABCD2345', name: 'x', look: 1, frame: '', medals: [], score: need[1] + 90, scoreAt: 1 };
  now = noon + 5; await rest(); assert.equal(E.record(s).week, E.FIRST + 1); assert.equal(E.record(s).best, 0); assert.equal(s.honors.times.rave2, 1, 'given without a claim'); assert(!s.honors.times.rave3); assert(mails().some(t => t.includes('活动勋章')));
  assert.equal(stock(), had + 10, 'the materials come with the medal');
  assert.equal(JSON.stringify(s.honors.engraved), JSON.stringify([{ week: E.FIRST, place: 2 }])); await rest(); assert.equal(s.honors.engraved.length, 1);
  T.play(true); run(80000.7); for (const id of ['rave1', 'rave2', 'rave3', 'rave4']) assert(E.claim(s, id)); assert.equal(s.honors.times.rave1, 2); assert.equal(s.honors.times.rave4, 1);
  assert.equal(JSON.stringify(H.normalize(JSON.parse(JSON.stringify(s.honors)))), JSON.stringify(s.honors), 'survives a reload');
  RIFT_SOCIAL._test.renderMarks(); assert(page().includes('狂想·铜 ×2') && page().includes('第 1 周 第 2 名'));

  // Times in seconds from v13.45 and older: their medals are given, the week starts again, the tries of the day stay used.
  { const st = { floor: 99, rep: 0, honors: H.normalize({ open: true, event: { week: E.weekOf(now), best: 80, sent: 80, day: E.dayOf(now), used: 2, got: ['rave1'] } }) }, e = E.record(st);
    assert.equal(e.best, 0); assert.equal(e.used, 2); assert.equal(e.scale, E.SCALE); assert.equal(JSON.stringify(st.honors.given), '["rave2"]'); assert(!st.honors.past && !st.honors.owed.length); E.record(st); assert.equal(st.honors.times.rave2, 1); }

  // Off the boards, and GM saves: nothing is sent, the rewards stay.
  await rest(); delete weeks[E.FIRST + 1]; s.honors.off = true; await T.send(); assert(!weeks[E.FIRST + 1]); s.honors.off = false; await T.send(); assert.equal(weeks[E.FIRST + 1][uid].score, 80000);
  get('socialTabs').dataset.page = 'event'; await T.load(); assert(page().includes('80,000')); T.draw();
  assert(page().includes('护盾、弹反和回心不限次数。失误时不会造成伤害') && !page().includes('只能救'), 'week 2 tells there is no cap');
  assert(page().includes('每周结算奖励'));                 // looked at here: the week after this one is a fun week, which has a page of its own

  // From week 2 on: no materials with the medals; the finished week pays for its best mark alone, and again for a place among the first ten.
  { const h = s.honors, wk = E.record(s).week; assert.equal(wk, E.FIRST + 1); assert(E.eventOf(wk).goals.every(g => !g.gift) && E.eventOf(E.FIRST).goals[0].gift === 10); assert.equal(h.prizes?.length || 0, 0, 'week 1 stays as it was');
    h.event.pay = 5000; await T.send(); for (let i = 0; i < 9; i++) weeks[wk]['p' + i] = { uid: 'p' + i, code: 'ABCD2345', name: 'p', look: 1, frame: '', medals: [], score: i ? 100 + i : 90000, scoreAt: 1 };
    H.wear(s, ''); now = E.endOf(wk) + 5; await rest(); assert.equal(JSON.stringify(h.prizes), JSON.stringify([{ week: wk, mark: 3, pay: 5000 }, { week: wk, place: 2 }])); assert.equal(h.frame, ''); assert(mails().some(t => t.includes('第 2 名'))); await rest(); assert.equal(h.prizes.length, 2, 'once');
    assert.equal(JSON.stringify(H.normalize(JSON.parse(JSON.stringify(h))).prizes), JSON.stringify(h.prizes)); assert.equal(H.normalize({ prizes: [{ week: 3, mark: 9 }, { week: 3, place: 11 }, null, { place: 1 }] }).prizes.length, 0);
    get('socialTabs').dataset.page = 'event'; T.draw(); assert(page().includes('data-eprize="1"') && page().includes('去挑选'));
    // Chosen things are ones the player has seen; vessels and evolved finds are never offered.
    const D = G.D, five = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier === 4 && !id.endsWith('__up')), six = Object.keys(D.ITEMS).filter(id => D.ITEMS[id].tier === 5 && !id.endsWith('__up'));
    s.discoveredItems = [five[0]]; const [mark, place] = h.prizes; assert.equal(E.offers(s, 4).join(), five[0]); assert.equal(E.offers(s, 5).length, 0);
    assert.equal(E.fetchPrize(s, mark, { pick: { item: five[1] }, either: { side: 'item' } }), null, 'not seen yet'); assert.equal(E.fetchPrize(s, mark, { pick: { item: five[0] } }), null, 'both choices'); assert.equal(E.fetchPrize(s, mark, { pick: { item: five[0] }, either: { side: 'gear' } }), null, 'which part of the body');
    const got = E.fetchPrize(s, mark, { pick: { item: five[0] }, either: { side: 'gear', slot: 'pet' } }), sum = o => Object.values(o).reduce((n, x) => n + x, 0);
    assert.equal(got.gold, 30000, 'six hours of the diner'); assert.equal(sum(got.things), 8200); assert(got.things[five[0]] >= 200); assert(Object.keys(got.things).every(id => [3, 4].includes(D.ITEMS[id].tier) && D.ITEMS[id].cat !== 'junk')); assert(got.gear.length === 1 && got.gear[0].tier === 5 && got.gear[0].slot === 'pet');
    assert.equal(h.prizes.length, 1); assert.equal(E.fetchPrize(s, mark, {}), null, 'gone');
    const drawn = E.fetchPrize(s, place, { either: { side: 'item' } }); assert.equal(sum(drawn.things), 200); assert(Object.keys(drawn.things).every(id => six.includes(id)), 'nothing seen: one by lot'); assert.equal(h.prizes.length, 0);
    // First place: the frame of the champion for a week, then the old one again. Below bronze a place pays nothing.
    now = E.endOf(E.record(s).week) + 5;                       // past the fun week, which has no damage and no marks (tests/fun.cjs)
    const week = E.record(s).week; E.finish(s, week, E.eventOf(week).goals[0].need + 1); await T.send(); H.wear(s, 'rave1'); const old = h.frame; now = E.endOf(week) + 5; await rest();
    assert.equal(JSON.stringify(h.prizes.map(p => p.place ?? p.mark)), '[0,1]'); assert.equal(h.frame, 'champ'); assert(H.look(s, G.codexBook(true)).find(m => m.id === 'champ').got); H.note(s); assert.equal(h.frame, 'champ'); now += 7 * 86400000; H.note(s); assert.equal(h.frame, old); assert(!h.got.champ);
    // The page: bronze is taken at one tap, the first place asks for a material and a part of the body.
    T.draw(); G.touch(); G.save(); const stock = sum(s.vault), purse = s.gold; T.open(h.prizes[0]); assert.equal(sum(s.vault), stock + 1500); assert(s.gold >= purse + 1000); s.discoveredItems.push(six[0]);
    T.open(h.prizes[0]); assert(page().includes('data-eitem="' + six[0]) && /id="prizeTake" disabled/.test(get('socialTabs').innerHTML)); T.picks = { best: { item: six[0] }, gear: { slot: 'head' } }; T.draw(); assert(!/id="prizeTake" disabled/.test(get('socialTabs').innerHTML)); const bag = s.adv.equipBag.length; get('prizeTake').onclick();
    assert.equal(s.adv.equipBag.length, bag + 1); assert.equal(h.prizes.length, 0); assert(page().includes('event-last'));
    const poor = E.record(s).week; E.finish(s, poor, 50); await T.send(); now = E.endOf(poor) + 5; await rest(); assert.equal(h.prizes.length, 0); assert(h.engraved.some(x => x.week === poor && x.place === 1)); }

  // A clock set back opens no old week again.
  { const week = E.record(s).week; now -= 8 * 86400000; assert.equal(E.record(s).week, week); }
  console.log('Events passed: weeks, rules, tries, marks, settling, engraving, sending');
})().catch(e => { console.error(e); process.exit(1); });
