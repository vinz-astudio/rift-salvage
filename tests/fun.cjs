// Run from the game root: node tests/fun.cjs
// The fun week: which weeks, the pointer, what counts as a play, the prize that is given once, the score on the board, the save, the weeks around it, the crown.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const same = (a, b, msg) => assert.equal(JSON.stringify(a), JSON.stringify(b), msg);   // values cross the vm boundary
let clock = Date.UTC(2026, 11, 30);
const ctx = vm.createContext({ console, Date: class extends Date { static now() { return clock; } }, window: {}, navigator: {}, setTimeout: noop, clearTimeout: noop, setInterval: noop,
  document: { getElementById: () => ({ hidden: false, innerHTML: '', dataset: {}, style: { setProperty: noop }, classList: { add: noop, remove: noop, toggle: noop, contains: () => false }, addEventListener: noop, querySelector: () => null, querySelectorAll: () => [] }), querySelector: () => null, querySelectorAll: () => [], hidden: false } });
ctx.globalThis = ctx;
for (const f of ['data', 'items-extra', 'recipes-ur', 'adventure', 'honors', 'boards', 'fun', 'events']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), ctx, { filename: f + '.js' });
const { RIFT_FUN: F, RIFT_EVENTS: E, RIFT_HONORS: H, RIFT_ADVENTURE: A } = ctx.window;
const EAST = 8 * 3600000, mk = () => ({ honors: H.normalize({}) });

(async () => {
  // ---- Which weeks: the Monday (UTC+8) is the first Monday of a month, from 2027-01-04. Never in 2026.
  const mondays = [[0, 4], [1, 1], [2, 1], [3, 5], [4, 3], [5, 7], [6, 5], [7, 2], [8, 6], [9, 4], [10, 1], [11, 6]];
  const fun = mondays.map(([m, d]) => F.weekOf(Date.UTC(2027, m, d) - EAST));
  assert.equal(F.SINCE, fun[0]); assert.equal(F.SINCE, E.FIRST + 2);
  for (const w of fun) assert(F.isFun(w), 'fun week ' + w);
  {
    const want = new Set(fun);
    for (let w = E.FIRST - 70; w < E.FIRST + 200; w++) {
      const d = new Date(F.startOf(w) + EAST), mon = d.getUTCDay() === 1 && d.getUTCHours() === 0;
      assert(mon, 'a week starts on Monday 00:00 UTC+8');
      if (w < F.SINCE) assert(!F.isFun(w) && !F.bossOf(w), 'none before 2027: ' + w);
      else if (d.getUTCFullYear() === 2027) assert.equal(F.isFun(w), want.has(w), d.toISOString());
      else assert.equal(F.isFun(w), d.getUTCDate() <= 7, d.toISOString());
    }
    for (const bad of [NaN, 1.5, -1, null, undefined, '2', Infinity]) assert(!F.isFun(bad));
    assert.equal(fun.length, 12); assert(fun.every((w, i) => !i || w > fun[i - 1]));
    assert.equal(F.bossOf(fun[0]).id, 'puffer'); assert.equal(F.bossOf(fun[5]).id, 'puffer'); assert(!F.bossOf(fun[0] + 1));
  }
  // ---- The boss is exactly the one of the order.
  {
    const b = F.BOSSES[0];
    same([b.id, b.need, b.limit, b.span, b.lock, b.top, b.ramp, b.slow, b.breath, b.rush, b.icon], ['puffer', 3, 15, 8, 1, 1800, .12, [60, 160], [.5, 1.1], [.5, 1.6], ['fun', 0]]);
    assert(b.name && b.line && b.rule && b.board);
    assert.equal(F.PLAYS, 20); assert.equal(F.PRESSES, 3);
  }
  // ---- Ordinary weeks keep their boss, rings and goals. A fun week only has its own view; eventOf stays what it was.
  {
    for (let w = E.FIRST; w < E.FIRST + 60; w++) {
      const ev = E.eventOf(w), view = E.viewOf(w);
      assert(!ev.fun && ev.rings.length === 2 && ev.goals.length === 4, 'eventOf is ordinary in every week');
      if (F.isFun(w)) { assert(view.fun && view.fun.id === 'puffer' && view.goals.length === 0 && view.week === w && view.icon.join() === 'fun,0'); }
      else same(view, ev);
    }
    same(Array.from(E.eventOf(E.FIRST).goals, g => g.need), [10500, 21500, 42500, 58500]);
  }
  // ---- The pointer: never over 1800, the slow part between 60 and 160, a rush of about 1440 to 1800.
  {
    const boss = F.BOSSES[0];
    let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    for (let round = 0; round < 20; round++) {
      const at = F.tide(boss, rnd); let top = 0, low = Infinity;
      for (let t = 0; t < 60; t += .0013) { const v = at(t); assert(v <= 1800 + 1e-9 && v >= 60 - 1e-9, `speed ${v} at ${t}`); top = Math.max(top, v); low = Math.min(low, v); }
      assert(top > 1790, 'the top is reached: ' + top); assert(low >= 60 && low <= 160 + 1e-9, 'the slow part is in range: ' + low);
    }
    const lo = F.tide(boss, () => 0), hi = F.tide(boss, () => 1);                            // rush .5, slow 60, hold .5 / rush 1.6, slow 160, hold 1.1
    assert.equal(lo(0), 1440); assert.equal(lo(.5), 1440); assert(Math.abs(lo(.56) - 750) < 1e-6); assert(Math.abs(lo(.62) - 60) < 1e-6); assert.equal(lo(1.1), 60); assert(Math.abs(lo(1.24) - 1440) < 1e-6);
    assert(Math.abs(hi(1.6 + .12 + .5) - 160) < 1e-9); assert(Math.abs(hi(1.6 + .12 + 1.1 + .12) - 1440) < 1e-6);
    assert(Math.abs(F.tide(boss, () => 0)(.1745) - 1800 * (.8 + .2 * Math.sin(9 * .1745))) < 1e-6);   // a fresh pointer: time only goes forward
    const f = F.foe(boss, () => 0); assert(f.fun && f.arc === 8 && f.key === 'fun' && typeof f.at === 'function' && f.goals.length === 0);
    const { boss: b2, battle } = E.setUpFun(boss, () => 0); assert(b2.fun && battle.funHits === 0 && battle.funPresses === 0 && battle.total === 0);
  }
  // ---- The score there and back, what is refused, and the order.
  {
    const n = F.score(3, 14980); assert.equal(n, 274980); same(F.readScore(n), { hits: 3, value: 14980 }); assert.equal(F.text(n), '3 下 · 第 14.98 秒');
    same(F.readScore(F.score(1, 0)), { hits: 1, value: 0 }); same(F.readScore(F.score(3, 15000), F.BOSSES[0]), { hits: 3, value: 15000 }); assert(F.score(3, 15000) <= F.MOST);
    for (const bad of [0, 199999, 200000, 219999, 150000, 1.5, NaN, '274980', null, undefined, -274980, F.score(4, 0), F.score(3, 15001), F.score(2, 15001) + 30000]) assert.equal(F.readScore(bad), null, 'refused ' + bad);
    assert.equal(F.text(5000), '');
    assert.equal(F.readScore(F.score(3, 15001), F.BOSSES[0]), null);
    const rows = [F.score(2, 15000), F.score(3, 100), F.score(3, 14000), F.score(1, 9000), F.score(3, 9000)].sort((a, b) => b - a);
    same(rows.map(n => F.readScore(n)), [{ hits: 3, value: 14000 }, { hits: 3, value: 9000 }, { hits: 3, value: 100 }, { hits: 2, value: 15000 }, { hits: 1, value: 9000 }]);
    assert.equal(F.chase(F.score(3, 14000), F.score(3, 9000), 1), '再慢 5.00 秒追上第 1 名'); assert.equal(F.chase(F.score(3, 14000), F.score(2, 9000), 1), '');
    // The excuse of the boss goes with a win only.
    clock = F.startOf(F.SINCE) + 1000;
    assert.equal(F.excuse(F.score(3, 9000)), F.BOSSES[0].line); assert.equal(F.excuse(F.score(2, 9000)), ''); assert.equal(F.excuse(1234), '');
    assert.equal(F.joke(3, F.BOSSES[0]), F.BOSSES[0].line); for (const h of [0, 1, 2]) assert(F.joke(h, F.BOSSES[0]) && F.joke(h, F.BOSSES[0]) !== F.BOSSES[0].line);
  }
  // ---- The save: rubbish, an old save, and a round trip.
  {
    const empty = { week: 0, plays: 0, best: 0, sent: 0, paid: 0, won: {}, say: '' };
    for (const junk of [null, undefined, 'x', 7, [], [1], { week: -3, plays: 'a', best: 5, sent: 1e9, paid: 1.5, won: 5 }, { won: { puffer: 'x', other: 5 } }, { say: 'puffer' }, { say: 7, won: 5 }]) same(F.normalize(junk), empty, 'rubbish ' + JSON.stringify(junk));
    same(F.normalize({ week: 3, plays: 1e9, best: 274980, sent: 274980, paid: 3, won: { puffer: 123, other: 9 } }), { week: 3, plays: 9999, best: 274980, sent: 274980, paid: 3, won: { puffer: 123 }, say: '' });
    same(H.normalize({}).fun, empty); same(H.normalize({ open: true, event: { week: 5, best: 80 } }).fun, empty); same(H.normalize({ fun: 'rubbish' }).fun, empty);
    const kept = H.normalize({ fun: { week: 9, plays: 4, best: 260000, sent: 0, paid: 0, won: { puffer: 55 } } }).fun; same(kept, { week: 9, plays: 4, best: 260000, sent: 0, paid: 0, won: { puffer: 55 }, say: '' });
    // say: the excuse on the lips must be one that is owned, else ''.
    assert.equal(F.normalize({ won: { puffer: 5 }, say: 'puffer' }).say, 'puffer'); assert.equal(F.normalize({ won: { puffer: 5 }, say: 'other' }).say, ''); assert.equal(F.normalize({ won: { puffer: 5 }, say: 3 }).say, '');
    assert.equal(F.normalize({ won: {}, say: 'puffer' }).say, ''); assert.equal(H.normalize({ fun: { won: { puffer: 5 }, say: 'puffer' } }).fun.say, 'puffer'); assert.equal(H.normalize({ fun: { say: 'puffer' } }).fun.say, '');
    same(H.normalize(JSON.parse(JSON.stringify({ ...H.normalize({}), fun: kept }))).fun, kept);
    // A save from before this version has no `fun` at all, and still plays.
    const old = H.normalize({}); delete old.fun; const st = { honors: old }, now = F.startOf(F.SINCE) + 5000;
    assert(E.funDone(st, { end: 'full', hits: 1, last: 9000, presses: 4 }, now).counted); assert.equal(st.honors.fun.plays, 1);
    same(F.linesOf({}), []); same(F.linesOf(null), []); same(F.linesOf({ honors: { fun: { won: { puffer: 0 } } } }), []);
    same(Array.from(F.linesOf({ honors: { fun: { won: { puffer: 77 } } } }), l => [l.id, l.line, l.when]), [['puffer', F.BOSSES[0].line, 77]]);
  }
  // ---- Counting plays, the prize once, a clock set back, a new week.
  {
    const W = F.SINCE, t0 = F.startOf(W) + 3600000, st = mk(), h = st.honors, run = (r, now = t0, pay = 123.4) => E.funDone(st, { end: 'full', hits: 0, last: 0, presses: 5, ...r }, now, pay);
    assert(!run({ end: 'quit' }).counted && !run({ end: 'left', hits: 3 }).counted); assert.equal(h.fun.plays, 0, 'a quit run never counts'); assert.equal(h.fun.best, 0);
    assert(!run({ presses: 0 }).counted && !run({ presses: 2 }).counted); assert.equal(h.fun.plays, 0, 'idle runs do not count');
    assert.equal(h.fun.week, W);
    let out = run({ presses: 3 }); assert(out.counted && !out.paid && out.plays === 1 && !out.best && !out.first); assert.equal(h.fun.best, 0, 'no hit, no score');
    out = run({ hits: 1, last: 9000 }); assert(out.best && !out.first); assert.equal(h.fun.best, F.score(1, 9000));
    out = run({ hits: 1, last: 5000 }); assert(!out.best); assert.equal(h.fun.best, F.score(1, 9000), 'the best only goes up');
    out = run({ end: 'won', hits: 3, last: 14980 }); assert(out.first && out.best); assert.equal(h.fun.won.puffer, t0); assert.equal(h.fun.best, 274980);
    const later = t0 + 1000; out = run({ end: 'won', hits: 3, last: 14990 }, later); assert(!out.first && out.best); assert.equal(h.fun.won.puffer, t0, 'only the first win is kept'); assert.equal(h.fun.best, 274990);
    out = run({ end: 'won', hits: 9, last: 99999 }, later); assert.equal(h.fun.best, F.score(3, 15000), 'hits and time are held to what a run can reach'); assert.equal(h.fun.plays, 6);
    for (let i = h.fun.plays; i < 19; i++) { out = run({ hits: i % 3 }); assert(out.counted && !out.paid); }
    assert.equal(h.fun.plays, 19); assert(!h.prizes?.length, '19 plays give nothing');
    out = run({ hits: 2, last: 1000 }); assert(out.counted && out.paid && out.plays === 20); same(h.prizes, [{ week: W, mark: 3, pay: 123 }]); assert.equal(h.fun.paid, W);
    out = run({}); assert(out.counted && !out.paid && out.plays === 21); assert.equal(h.prizes.length, 1, '21 plays: still one prize');
    h.prizes = []; for (let i = 0; i < 5; i++) run({}); assert.equal(h.prizes.length, 0, 'a prize that was claimed does not come back');
    const reload = JSON.parse(JSON.stringify(h)); st.honors = H.normalize(reload); for (let i = 0; i < 3; i++) E.funDone(st, { end: 'full', hits: 0, last: 0, presses: 3 }, t0, 1); assert.equal((st.honors.prizes || []).length, 0, 'not after a reload'); assert.equal(st.honors.fun.paid, W);
    // A clock set back changes nothing.
    const before = JSON.stringify(st.honors.fun), back = F.startOf(W - 1) + 1000;
    out = E.funDone(st, { end: 'won', hits: 3, last: 9000, presses: 9 }, back, 1); assert(!out.counted && !out.first); assert.equal(JSON.stringify(st.honors.fun), before); assert.equal((st.honors.prizes || []).length, 0);
    clock = t0; assert.equal(E.funPlays(st), st.honors.fun.plays);
    // Ordinary week after: nothing counts, the record starts again. The next fun week pays again, once.
    out = E.funDone(st, { end: 'full', hits: 3, last: 1, presses: 9 }, F.startOf(W + 1) + 1000, 1); assert(!out.counted && !out.paid); assert.equal(st.honors.fun.plays, 0); assert.equal(st.honors.fun.paid, W); assert.equal(st.honors.fun.week, W + 1);
    clock = F.startOf(W + 1) + 1000; assert.equal(E.funPlays(st), 0);
    const W2 = fun[1], t2 = F.startOf(W2) + 1000; assert.equal(E.funPlays(st), 0);
    for (let i = 0; i < 20; i++) E.funDone(st, { end: 'full', hits: 0, last: 0, presses: 3 }, t2, 77); same(st.honors.prizes, [{ week: W2, mark: 3, pay: 77 }]); assert.equal(st.honors.fun.paid, W2); assert(st.honors.fun.won.puffer, 'the first win stays for good');
    // The score belongs to the fun record in a fun week, to the ordinary one else.
    assert.equal(E.mineOf(st, t2), st.honors.fun); assert.equal(E.mineOf(st, F.startOf(W2 + 1) + 1000), st.honors.event);
  }
  // ---- The weeks before, during and after settle as they should.
  {
    const W = F.SINCE, t = w => F.startOf(w) + 1000, st = mk(), h = st.honors, before = E.eventOf(W - 1), after = E.eventOf(W + 1);
    Object.assign(h.event, { week: W - 1, scale: E.SCALE, best: before.goals[1].need, sent: 0, got: [], pay: 5 });
    E.record(st, t(W)); same(h.prizes, [{ week: W - 1, mark: 1, pay: 5 }]); assert.equal(h.times.rave1, 1); assert.equal(h.times.rave2, 1); assert(!h.times.rave3); assert.equal(h.past.week, W - 1); assert.equal(h.event.week, W);
    // In the fun week: marks and tries stay as they are, and a run of damage is not taken.
    clock = t(W); assert.equal(E.finish(st, W, 99999), false); assert.equal(h.event.best, 0);
    E.funDone(st, { end: 'full', hits: 2, last: 8000, presses: 5 }, t(W), 9); h.fun.sent = h.fun.best;
    E.record(st, t(W + 1));
    assert.equal(h.prizes.length, 1, 'no marks and no places for a fun week'); assert.equal(h.times.rave1, 1); assert.equal(h.past.week, W); assert.equal(h.past.low, true); assert.equal(h.past.asked, false);
    assert.equal(h.event.week, W + 1); assert.equal(h.fun.week, W + 1); assert.equal(h.fun.best, 0); assert.equal(h.fun.plays, 0);
    // The week after settles as today: a mark gives a prize.
    h.event.best = after.goals[0].need + 1; E.record(st, t(W + 2)); same(h.prizes.slice(1), [{ week: W + 1, mark: 0, pay: 0 }]); assert.equal(h.past.week, W + 1);
    // A fun week without a play leaves no ask for the board.
    const st3 = mk(); E.record(st3, t(W)); E.record(st3, t(W + 1)); assert(!st3.honors.past || st3.honors.past.week !== W);
    // Damage written in a fun week by an older version is dropped without marks or prizes.
    const st2 = mk(); Object.assign(st2.honors.event, { week: W, scale: E.SCALE, best: 99999, sent: 99999, got: [] });
    E.record(st2, t(W + 1)); assert(!(st2.honors.prizes || []).length); assert.equal(Object.keys(st2.honors.times).length, 0); assert(!st2.honors.given?.length); assert(!st2.honors.past); assert.equal(st2.honors.event.best, 0);
  }
  // ---- Only a first place with a win gets the crown.
  {
    const W = F.SINCE;
    let last = null;
    const play = async (mine, others, before) => {
      const st = mk(), mails = [], docs = [...others.map((s, i) => ({ uid: 'o' + i, score: s })), ...(mine ? [{ uid: 'me', score: mine }] : [])];
      st.honors.past = { week: W, asked: false, low: true }; before?.(st);
      const page = E.create({ G: { state: st, synced: true, save: noop, gift: noop }, user: () => ({ uid: 'me' }), friends: () => [], api: () => ({ eventTop: async () => docs }), boards: { hidden: () => false, banned: async () => new Set(), me: () => ({}) }, mail: (t, b) => mails.push([t, b]), open: noop, close: noop, signIn: noop });
      await page._test.engrave();
      last = { st, mails, page };
      return { crown: st.honors.frame === 'champ', mails: mails.length, prizes: (st.honors.prizes || []).length, engraved: (st.honors.engraved || []).length, asked: st.honors.past.asked };
    };
    // Everybody on the board (a hit at least) gets the one prize; places 1 to 3 are engraved; only the first place with a win wears the crown.
    same(await play(F.score(3, 14000), [F.score(3, 9000), F.score(2, 15000)]), { crown: true, mails: 1, prizes: 1, engraved: 1, asked: true });
    same(last.st.honors.prizes, [{ week: W, board: true }]); same(last.st.honors.engraved, [{ week: W, place: 1 }]);
    assert.equal(last.mails[0][0], '🏅 第 3 周娱乐周第 1 名'); assert(last.mails[0][1].includes('冠军头像框') && last.mails[0][1].includes('名次已经刻在') && last.mails[0][1].includes('奖励在「本周活动」里领取'));
    same(await play(F.score(3, 9000), [F.score(3, 14000)]), { crown: false, mails: 1, prizes: 1, engraved: 1, asked: true }, 'second place: the prize and the line, no crown');
    same(last.st.honors.engraved, [{ week: W, place: 2 }]); assert.equal(last.mails[0][0], '🏅 第 3 周娱乐周第 2 名'); assert(!last.mails[0][1].includes('冠军'));
    same(await play(F.score(2, 15000), [F.score(2, 9000), F.score(1, 9000)]), { crown: false, mails: 1, prizes: 1, engraved: 1, asked: true }, 'first place without a win: no crown, but the board prize and the line');
    same(await play(F.score(1, 100), [F.score(3, 9000), F.score(3, 8000), F.score(2, 15000)]), { crown: false, mails: 1, prizes: 1, engraved: 0, asked: true }, 'fourth place: the prize, no line');
    assert.equal(last.mails[0][0], '🏅 第 3 周娱乐周第 4 名'); assert(!last.mails[0][1].includes('名次已经刻在'));
    same(await play(0, [F.score(3, 1000)]), { crown: false, mails: 0, prizes: 0, engraved: 0, asked: true }, 'not on the board: nothing');
    same(await play(F.score(3, 14000), [150000, 12345]), { crown: true, mails: 1, prizes: 1, engraved: 1, asked: true }, 'lines of damage are dropped');
    same(await play(F.score(3, 14000), [], st => { st.honors.prizes = [{ week: W, board: true }]; }), { crown: true, mails: 1, prizes: 1, engraved: 1, asked: true }, 'one prize for a week, not two');
    // The prize is one and the same set for every place: 300 pieces of one material of the player's choice, as the places 4 to 10 of the ordinary week.
    same(E.prizeOf({ week: W, board: true }), { pick: 300 }); assert.equal(E.prizeOf({ week: W, board: true }).pick, E.prizeOf({ week: W, place: 7 }).pick); same(E.choicesOf(E.prizeOf({ board: true })).map(c => [c.key, c.n, c.tier]), [['pick', 300, 4]]);
    {
      const st = { honors: H.normalize({ prizes: [{ week: W, board: true }] }), discoveredItems: [] }, got = E.fetchPrize(st, st.honors.prizes[0], {}, () => 0);
      assert(got && got.gold === 0 && got.gear.length === 0 && Object.values(got.things).reduce((a, b) => a + b, 0) === 300 && st.honors.prizes.length === 0, 'the board prize is fetched like the others');
    }
    // honors.prizes keeps { week, board: true } and drops what is not one.
    same(H.normalize({ prizes: [{ week: 5, board: true }, { week: 5, board: 'yes' }, { week: 6, board: true, place: 2 }, { week: 7, place: 11 }, { week: 8, mark: 2, pay: 5 }, { week: 9, place: 3 }] }).prizes, [{ week: 5, board: true }, { week: 6, board: true }, { week: 8, mark: 2, pay: 5 }, { week: 9, place: 3 }]);
  }
  // ---- The book of excuses: the first one is put on by itself, the lips choose, the notebook is hidden without any.
  {
    const st = mk(), t0 = F.startOf(F.SINCE) + 3600000, run = r => E.funDone(st, { end: 'full', hits: 0, last: 0, presses: 5, ...r }, t0, 1);
    same(F.book(st), { lines: [], left: 1 }); assert.equal(F.saying(st), ''); assert.equal(F.saying({}), ''); assert.equal(F.saying(null), ''); assert(!F.choose(st, 'puffer'), 'nothing to choose without a win'); assert.equal(st.honors.fun.say, '');
    run({ hits: 2, last: 9000 }); assert.equal(st.honors.fun.say, '', 'a lost run puts nothing on the lips'); assert.equal(F.saying(st), '');
    const out = run({ end: 'won', hits: 3, last: 14000 }); assert(out.first && out.gift === 'w_puffer');
    assert.equal(st.honors.fun.say, 'puffer', 'the first excuse won is put on by itself'); assert.equal(F.saying(st), F.BOSSES[0].line);
    same(Array.from(F.book(st).lines, l => [l.id, l.line, l.name, l.when, l.on]), [['puffer', F.BOSSES[0].line, F.BOSSES[0].name, t0, true]]); assert.equal(F.book(st).left, 0);
    // Two more bosses, to choose between (they are taken out again).
    const fakes = [{ ...F.BOSSES[0], id: 'duck', name: '鸭', line: '嘎，风太大了！' }, { ...F.BOSSES[0], id: 'owl', name: '猫头鹰', line: '这不是我的时间！' }];
    F.BOSSES.push(...fakes);
    try {
      same(Array.from(F.book(st).lines, l => l.id), ['puffer']); assert.equal(F.book(st).left, 2); assert(!JSON.stringify(F.book(st)).includes('风太大'), 'a line that was not heard is never shown');
      st.honors.fun.won.duck = t0 + 5;
      assert(F.choose(st, 'duck')); assert.equal(st.honors.fun.say, 'duck'); assert.equal(F.saying(st), '嘎，风太大了！'); same(Array.from(F.book(st).lines, l => [l.id, l.on]), [['puffer', false], ['duck', true]]); assert.equal(F.book(st).left, 1);
      assert(!F.choose(st, 'owl'), 'not owned'); assert(!F.choose(st, 'nobody')); assert.equal(st.honors.fun.say, 'duck'); assert(F.choose(st, 'puffer')); assert.equal(F.saying(st), F.BOSSES[0].line);
      st.honors.fun.say = 'duck'; assert.equal(H.normalize(JSON.parse(JSON.stringify(st.honors))).fun.say, 'duck', 'what is on the lips survives a reload');
    } finally { F.BOSSES.length = 1; }
    assert.equal(H.normalize(JSON.parse(JSON.stringify(st.honors))).fun.say, '', 'an excuse of a boss that is no more is not on the lips');
    // The second win changes nothing on the lips.
    run({ end: 'won', hits: 3, last: 9000 }); st.honors.fun.say = 'puffer'; run({ end: 'won', hits: 3, last: 9500 }); assert.equal(st.honors.fun.say, 'puffer');
  }
  // ---- The decoration of the puffer: a prize piece in WALL_ITEMS, given once by the first win, never bought, found or opened by a level.
  {
    const D = ctx.window.RIFT_DATA, item = D.WALL_ITEMS[12], t0 = F.startOf(F.SINCE) + 3600000;
    assert.equal(D.WALL_ITEMS.length, 13); same([item.id, item.name, item.wide, item.cost, item.prize], ['w_puffer', '不需要换气的河豚', 1, 0, true]); assert(D.WALL_ITEMS.slice(0, 12).every(x => !x.prize));
    assert.equal(F.BOSSES[0].gift, 'w_puffer');
    assert(!D.OPEN_LOOKS.item.w_puffer, 'no level opens it'); assert(!Object.values(D.LEVEL_THINGS).some(k => k.includes('w_puffer')), 'no level gives it'); assert(!JSON.stringify(D.LEVEL_GIFTS).includes('w_puffer'));
    assert(!['patienceBonus', 'speedBonus', 'repBonus', 'lure', 'glow', 'desc'].some(k => item[k]), 'no bonus of any kind');
    const st = { honors: H.normalize({}), walls: { inv: {}, items: [] } }, win = (now, r) => E.funDone(st, { end: 'won', hits: 3, last: 9000, presses: 9, ...r }, now, 1);
    E.funDone(st, { end: 'full', hits: 2, last: 9000, presses: 9 }, t0, 1); assert.equal(st.walls.inv.w_puffer, undefined, 'a lost run gives nothing');
    let out = win(t0); assert(out.first && out.gift === 'w_puffer'); assert.equal(st.walls.inv.w_puffer, 1);
    out = win(t0 + 1000); assert(!out.first && !out.gift); assert.equal(st.walls.inv.w_puffer, 1, 'a second win gives no second one');
    st.honors = H.normalize(JSON.parse(JSON.stringify(st.honors))); out = win(t0 + 2000); assert(!out.gift); assert.equal(st.walls.inv.w_puffer, 1, 'a reload gives no second one');
    st.honors = H.normalize(JSON.parse(JSON.stringify(st.honors))); out = win(F.startOf(fun[1]) + 1000); assert(!out.gift); assert.equal(st.walls.inv.w_puffer, 1, 'nor does the next fun week');
    // The result card of the first win shows the picture and the name beside the excuse; a lost run says the excuse, a win does not (the card takes `excuse`).
    clock = t0;
    const cards = []; let done, st2 = { honors: H.normalize({}), walls: { inv: {}, items: [] } };
    const page = E.create({ G: { state: st2, synced: true, save: noop, touch: noop, gift: noop, settle: c => cards.push(c), frenzy: (spec, cb) => { done = cb; return true; }, wallPic: id => `<i class="pic-${id}"></i>` }, user: () => null, friends: () => [], api: () => null, boards: { hidden: () => true, banned: async () => new Set(), me: () => ({}) }, mail: noop, open: noop, close: noop, signIn: noop });
    page._test.playFun(); done({ fun: { won: false, hits: 1, last: 5000, presses: 5 } });
    assert.equal(cards.at(-1).excuse, true); assert(!cards.at(-1).text.includes('end-gift'));
    page._test.playFun(); done({ fun: { won: true, hits: 3, last: 14000, presses: 5 } });
    assert.equal(cards.at(-1).excuse, false); assert(cards.at(-1).text.includes('pic-w_puffer') && cards.at(-1).text.includes('不需要换气的河豚') && cards.at(-1).text.includes(F.BOSSES[0].line)); assert.equal(st2.walls.inv.w_puffer, 1);
    page._test.playFun(); done({ fun: { won: true, hits: 3, last: 14000, presses: 5 } });
    assert(!cards.at(-1).text.includes('end-gift')); assert.equal(st2.walls.inv.w_puffer, 1);
  }
  // ---- The files that carry it are all in place.
  {
    const html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8'), en = fs.readFileSync('lang-en.js', 'utf8');
    assert(/fun\.js\?v=[\d.]+/.test(html) && html.indexOf('fun.js?v=') < html.indexOf('events.js?v='), 'fun.js loads before events.js');
    assert(/'\.\/fun\.js\?v=[\d.]+'/.test(sw) && sw.includes("'./art/fun-bosses.webp'"));
    assert(en.includes('"憋气河豚"') && en.includes('"娱乐周"'));
    assert(fs.readFileSync('src/app/D0-looks-diner-view.js', 'utf8').includes('fun-bosses.webp'));
    // The notebook: the key hangs in the box of the face, the picture is listed like the bosses, the pause and the player's page open the same sheet, the walls have four rows.
    const read = f => fs.readFileSync(f, 'utf8'), css = read('styles.css'), app = read('app.js');
    assert(/<div class="me-box">[^]*?id="btnMe"[^]*?id="btnExcuse"[^]*?hidden><\/button><\/div>/.test(html), 'the notebook key is in the box of the face, hidden at first');
    assert(sw.includes("'./art/excuse-book.webp'") && read('src/app/D0-looks-diner-view.js').includes("'excuse-book.webp'") && css.includes("url('./art/excuse-book.webp')") && !/excuse-book\.webp\?v=/.test(css));
    assert(/\.key-wrap:has\(> \.excuse-key\) \{[^}]*width:40px; height:32px/.test(css) && /\.excuse-key\[hidden\]/.test(css));
    assert(read('src/app/40-ring-fight.js').includes('id="pauseBook"') && read('src/app/40-ring-fight.js').includes('still(openExcuses)') && read('src/app/A5-clock-hud.js').includes('function openExcuses'));
    assert(read('social.js').includes('data-book') && read('social.js').includes('借口录 ${said.length} 句') && read('social.js').includes('🦆 娱乐周'));
    assert(read('adventure.js').includes("card.outcome === 'lose' || card.excuse") && read('events.js').includes('excuse: !run.won'));
    assert(/background-size:400% 400%/.test(css.match(/\.game-sprite\.wallart[^}]*/)[0]) && read('src/app/55-kitchen-walls.js').includes('Math.floor(i / 4) * 100 / 3') && read('docs/art/attribution.json').includes('"wallart.png", "cols": 4, "rows": 4'));
    for (const k of ['借口录', '📒 借口录', '挂在嘴边', '还有 {0} 句没听到', '借口录 {0} 句', '不需要换气的河豚', '娱乐周上榜', '上榜就有，名次不影响', '🦆 娱乐周 {0} 月 第 {1} 名']) assert(en.includes(`"${k}":`), 'English for ' + k);
    assert(en.includes('"借口录": "Book of Excuses"') && en.includes('"可恶，要不是我需要换气……！": "Curses! If only I didn\'t need to breathe…!"'));
    assert(read('talk-diner.js').includes('w_puffer:'));
  }
  console.log('fun ok');
})().catch(e => { console.error(e); process.exit(1); });
