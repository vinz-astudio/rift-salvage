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
  // ---- Which weeks: they start on the first Saturday (12:00 UTC+8) of a month, from 2027-01-02. Never in 2026.
  const starts = [[0, 2], [1, 6], [2, 6], [3, 3], [4, 1], [5, 5], [6, 3], [7, 7], [8, 4], [9, 2], [10, 6], [11, 4]];
  const fun = starts.map(([m, d]) => F.weekOf(Date.UTC(2027, m, d, 12) - EAST));
  assert(!F.isFun(F.weekOf(Date.UTC(2027, 0, 2, 12) - EAST - 1)) && F.isFun(F.weekOf(Date.UTC(2027, 0, 9, 12) - EAST - 1)) && !F.isFun(F.weekOf(Date.UTC(2027, 0, 9, 12) - EAST)), 'the first fun week: Saturday noon to Saturday noon');
  assert.equal(ctx.window.RIFT_DATA.SOCIAL.learnSlowFrom, F.startOf(F.SINCE), 'learning by stars starts at the same moment');
  assert.equal(F.SINCE, fun[0]); assert.equal(F.SINCE, E.FIRST + 2);
  for (const w of fun) assert(F.isFun(w), 'fun week ' + w);
  {
    const want = new Set(fun);
    for (let w = E.FIRST - 70; w < E.FIRST + 200; w++) {
      const d = new Date(F.startOf(w) + EAST), sat = d.getUTCDay() === 6 && d.getUTCHours() === 12;
      assert(sat, 'a week starts on Saturday 12:00 UTC+8');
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
    same([b.id, b.need, b.limit, b.span, b.lock, b.top, b.ramp, b.slow, b.breath, b.rush, b.icon], ['puffer', 3, 15, 20, 1, 1800, .12, [60, 160], [.5, 1.1], [.5, 1.6], ['fun', 0]]);
    assert(b.name && b.line && b.rule && b.board);
    assert.equal(F.BOSSES[0].plays, 7); assert(F.BOSSES.every(b => b.plays > 0)); assert.equal(F.PRESSES, 3);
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
    const f = F.foe(boss, () => 0); assert(f.fun && f.arc === 20 && f.key === 'fun' && typeof f.at === 'function' && f.goals.length === 0);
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
    for (let i = h.fun.plays; i < 6; i++) { out = run({ hits: i % 3 }); assert(out.counted && !out.paid); }
    assert.equal(h.fun.plays, 6); assert(!h.prizes?.length, '6 plays give nothing');
    out = run({ hits: 2, last: 1000 }); assert(out.counted && out.paid && out.plays === 7); same(h.prizes, [{ week: W, mark: 3, pay: 123 }]); assert.equal(h.fun.paid, W);
    out = run({}); assert(out.counted && !out.paid && out.plays === 8); assert.equal(h.prizes.length, 1, '8 plays: still one prize');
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
    for (let i = 0; i < 7; i++) E.funDone(st, { end: 'full', hits: 0, last: 0, presses: 3 }, t2, 77); same(st.honors.prizes, [{ week: W2, mark: 3, pay: 77 }]); assert.equal(st.honors.fun.paid, W2); assert(st.honors.fun.won.puffer, 'the first win stays for good');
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
    // The first turn at Saturday noon: the week under way since Monday 2026-12-28 ends 36 hours sooner. Its marks are paid once, and a claimed one is not given again.
    { const st = mk(), h = st.honors, noon = Date.UTC(2027, 0, 2, 4), goals = E.eventOf(W - 1).goals; Object.assign(h.event, { week: W - 1, scale: E.SCALE, best: goals[2].need, sent: goals[2].need, got: ['rave1'], pay: 7, day: E.dayOf(noon - 1), used: 3 }); h.times.rave1 = 1;
      E.record(st, noon - 1); assert.equal(h.event.week, W - 1); assert.equal(h.event.used, 3); assert(!h.prizes?.length);
      for (const now of [noon, noon + 1000, Date.UTC(2027, 0, 3, 16), F.startOf(W + 1) - 1]) { E.record(st, now); assert.equal(h.event.week, W); same(h.prizes, [{ week: W - 1, mark: 2, pay: 7 }]); same([h.times.rave1, h.times.rave2, h.times.rave3], [1, 1, 1]); } }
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
    assert.equal(last.mails[0][0], '第 3 周娱乐周第 1 名'); assert(last.mails[0][1].includes('冠军头像框') && last.mails[0][1].includes('名次已经刻在') && last.mails[0][1].includes('奖励在「本周活动」里领取'));
    same(await play(F.score(3, 9000), [F.score(3, 14000)]), { crown: false, mails: 1, prizes: 1, engraved: 1, asked: true }, 'second place: the prize and the line, no crown');
    same(last.st.honors.engraved, [{ week: W, place: 2 }]); assert.equal(last.mails[0][0], '第 3 周娱乐周第 2 名'); assert(!last.mails[0][1].includes('冠军'));
    same(await play(F.score(2, 15000), [F.score(2, 9000), F.score(1, 9000)]), { crown: false, mails: 1, prizes: 1, engraved: 1, asked: true }, 'first place without a win: no crown, but the board prize and the line');
    same(await play(F.score(1, 100), [F.score(3, 9000), F.score(3, 8000), F.score(2, 15000)]), { crown: false, mails: 1, prizes: 1, engraved: 0, asked: true }, 'fourth place: the prize, no line');
    assert.equal(last.mails[0][0], '第 3 周娱乐周第 4 名'); assert(!last.mails[0][1].includes('名次已经刻在'));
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
      // The id on the lips, for the public card: the chosen one, else the first won, '' without any. A boss "came" from the first month of his turn on.
      assert.equal(F.lips(st), 'duck'); st.honors.fun.say = ''; assert.equal(F.lips(st), 'puffer', 'none chosen: the first one won'); st.honors.fun.say = 'owl'; assert.equal(F.lips(st), 'puffer', 'one that is not owned is not on the lips'); st.honors.fun.say = 'duck';
      const jan = F.startOf(F.SINCE) + 3600000, feb = Date.UTC(2027, 1, 8), mar = Date.UTC(2027, 2, 8);
      assert(F.came('puffer', jan) && !F.came('duck', jan) && F.came('duck', feb) && !F.came('owl', feb) && F.came('owl', mar) && F.came('puffer', mar), 'one boss for each month of the turn');
    } finally { F.BOSSES.length = 1; }
    assert.equal(F.lips(st), 'puffer', 'a boss that is no more is not on the lips'); assert.equal(F.lips({}), ''); assert.equal(F.lips(null), ''); assert.equal(F.lips(mk()), '');
    same(F.lineOf('puffer'), { id: 'puffer', line: F.BOSSES[0].line, name: F.BOSSES[0].name, card: F.BOSSES[0].card }); assert(F.excuseCard(F.lineOf('puffer'), { small: true, attr: '' }).includes('--cell:1'), 'the line object is what excuseCard needs');
    for (const bad of ['duck', 'nobody', '', 'constructor', '__proto__', null, undefined, 7, {}, ['puffer']]) assert.equal(F.lineOf(bad), null, 'unknown: ' + String(bad));
    assert(F.came('puffer', F.startOf(F.SINCE)) && !F.came('puffer', F.startOf(F.SINCE) - 2 * 86400000), 'not before the first fun week'); for (const bad of ['nobody', 'constructor', null, 7]) assert(!F.came(bad, Date.UTC(2030, 0, 1)));
    assert.equal(H.normalize(JSON.parse(JSON.stringify(st.honors))).fun.say, '', 'an excuse of a boss that is no more is not on the lips');
    // The second win changes nothing on the lips.
    run({ end: 'won', hits: 3, last: 9000 }); st.honors.fun.say = 'puffer'; run({ end: 'won', hits: 3, last: 9500 }); assert.equal(st.honors.fun.say, 'puffer');
  }
  // ---- A version before v14.16 opens the save and drops the record: the copy beside it brings everything back, once, and only then.
  {
    const st = { ...mk(), walls: { inv: {}, items: [{ id: 'w_puffer', side: 'L', slot: 1 }] } }, W = F.SINCE; st.honors.fun = { week: W, plays: 7, best: 274980, sent: 0, paid: W, won: { puffer: 5 }, say: 'puffer' };
    st.honors.prizes = [{ week: W - 1, mark: 2, pay: 9 }, { week: W, board: true }]; const want = JSON.stringify(st.honors); F.keep(st); assert(!F.back(st)); assert.equal(JSON.stringify(st.honors), want, 'nothing is taken while the record is there');
    const old = JSON.parse(JSON.stringify(st)); delete old.honors.fun; old.honors.prizes.length = 1; old.walls.items = [];
    assert(F.back(old)); same(old.honors.fun, st.honors.fun); same(old.honors.prizes, st.honors.prizes); assert.equal(old.walls.inv.w_puffer, 1); assert(!F.back(old)); assert.equal(old.honors.prizes.length, 2); assert.equal(old.walls.inv.w_puffer, 1);
    for (const bad of [{}, { honors: null }, { honors: {} }, { honors: {}, funKept: 5 }, { honors: {}, funKept: { fun: null } }]) assert(!F.back(bad)); assert(fs.readFileSync('src/app/05-defaults-migration.js', 'utf8').includes('RIFT_FUN?.back(save)') && fs.readFileSync('src/app/15-save-sync-marks.js', 'utf8').includes('RIFT_FUN?.keep(state)'));
  }
  // ---- The decoration of the puffer: a prize piece in WALL_ITEMS, given once by the first win, never bought, found or opened by a level.
  {
    const D = ctx.window.RIFT_DATA, item = D.WALL_ITEMS[12], t0 = F.startOf(F.SINCE) + 3600000;
    assert.equal(D.WALL_ITEMS.length, 16); same([item.id, item.name, item.wide, item.cost, item.prize], ['w_puffer', '不需要换气的河豚', 1, 0, true]); assert(D.WALL_ITEMS.slice(0, 12).every(x => !x.prize));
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
    assert.equal(cards.at(-1).excuse, true); assert(!cards.at(-1).text.includes('fun-gift'));
    // A lost run with a hit: one lit duck, the time as the one big number, no dark bar. With no hit: the joke alone, all ducks dark.
    assert(cards.at(-1).text.includes('fun-end-time') && cards.at(-1).text.includes('5.00') && (cards.at(-1).text.match(/fun-duck lit/g) || []).length === 1 && !cards.at(-1).text.includes('end-score'));
    page._test.playFun(); done({ fun: { won: false, hits: 0, last: 0, presses: 5 } });
    assert(cards.at(-1).text.includes('fun-end-joke') && !cards.at(-1).text.includes('fun-end-time') && !cards.at(-1).text.includes('fun-duck lit'));
    page._test.playFun(); done({ fun: { won: true, hits: 3, last: 14000, presses: 5 } });
    assert(cards.at(-1).text.includes('还剩 1.00 秒'), 'a win says how much time was left'); assert(cards.at(-2).text.includes('还剩 0.00 秒'), 'a run out of time has none left, and says so');
    assert.equal(cards.at(-1).excuse, false); assert(cards.at(-1).text.includes('pic-w_puffer') && cards.at(-1).text.includes('不需要换气的河豚') && cards.at(-1).text.includes(F.BOSSES[0].line)); assert.equal(st2.walls.inv.w_puffer, 1);
    assert(cards.at(-1).text.includes('fun-gifts') && /<button[^>]*excuse-card small[^>]*data-tag="puffer"/.test(cards.at(-1).text), 'the first win shows the bookmark beside the decoration, and a tap shows it large');
    page._test.playFun(); done({ fun: { won: true, hits: 3, last: 14000, presses: 5 } });
    assert(!cards.at(-1).text.includes('fun-gift')); assert.equal(st2.walls.inv.w_puffer, 1);
  }
  // ---- The files that carry it are all in place.
  {
    const html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8'), en = fs.readFileSync('lang-en.js', 'utf8');
    assert(/fun\.js\?v=[\d.]+/.test(html) && html.indexOf('fun.js?v=') < html.indexOf('events.js?v='), 'fun.js loads before events.js');
    assert(/'\.\/fun\.js\?v=[\d.]+'/.test(sw) && sw.includes("'./art/fun-bosses.webp'"));
    assert(en.includes('"憋气河豚"') && en.includes('"娱乐周"'));
    assert(fs.readFileSync('src/app/D0-looks-diner-view.js', 'utf8').includes('fun-bosses.webp'));
    // The bookmark: no notebook key any more (the face has a ribbon behind it), the new pictures are listed like the bosses and never carry ?v=, the old one is gone everywhere,
    // the pause and the player's page open the same sheet, the walls have four rows.
    const read = f => fs.readFileSync(f, 'utf8'), css = read('styles.css'), app = read('app.js'), gone = ['btnExcuse', 'paintExcuseKey', 'excuse-key', 'excuse-book'];
    assert(/<div class="me-box"><button[^>]*id="btnMe"[^>]*><\/button><\/div>/.test(html), 'the box of the face holds the face alone');
    for (const f of ['index.html', 'sw.js', 'styles.css', 'app.js', 'social.js', 'events.js', 'fun.js', 'docs/art/attribution.json', ...fs.readdirSync('src/app').map(n => 'src/app/' + n)]) for (const w of gone) assert(!read(f).includes(w), `${w} is gone from ${f}`);
    for (const pic of ['fun-dial', 'fun-tubes', 'excuse-cards', 'excuse-ribbon']) {
      assert(sw.includes(`'./art/${pic}.webp'`) && read('src/app/D0-looks-diner-view.js').includes(`'${pic}.webp'`) && app.includes(`'${pic}.webp'`) && css.includes(`url('./art/${pic}.webp')`) && !new RegExp(pic + '\\.webp\\?v=').test(css + sw), pic);
      assert(read('docs/art/attribution.json').includes(`"${pic}.webp"`), 'attribution of ' + pic);
    }
    assert(sw.indexOf('fun-bosses.webp') < sw.indexOf('fun-dial.webp') && sw.indexOf('fun-dial.webp') < sw.indexOf('fun-tubes.webp'), 'the new pictures stand beside the bosses');
    // The wall puffer: a picture of its own for each wall (2 cells of 400), listed with the scene pictures, in both lists, and drawn by the code of the wall fixtures, never mirrored.
    assert(sw.includes("'./art/puffer-wall.webp'") && read('src/app/D0-looks-diner-view.js').includes("'puffer-wall.webp'") && app.includes("'puffer-wall.webp'") && read('docs/art/attribution.json').includes('"puffer-wall.webp"') && read('docs/art/attribution.json').includes('"fun-tubes.webp"'));
    {
      const iso = read('iso-scene.js');
      assert(iso.includes("load('pufferWall', 'puffer-wall.webp')") && /FIXTURES_3D = new Set\(\[[^\]]*'w_puffer'/.test(iso) && /const PUFFER_PX = 72;/.test(iso));
      assert(iso.includes("if (wf.id === 'w_puffer') { drawPuffer(g, wf.right, q.x, q.y - 104); continue; }") && iso.includes("if (id === 'w_puffer') drawPuffer(c, side === 'R', air.x, air.y);"), 'the wall and the held piece use the same picture');
      assert(/drawPuffer = \(g, right, x, y\) => g\.drawImage\(images\.pufferWall, right \? 400 : 0, 0, 400, 400,/.test(iso) && !/pufferWall[^;]*scale\(-1/.test(iso), 'cell 0 the left wall, cell 1 the right wall');
    }
    assert(read('src/app/40-ring-fight.js').includes('id="pauseBook"') && read('src/app/40-ring-fight.js').includes('still(openExcuses)') && read('src/app/A5-clock-hud.js').includes('function openExcuses'));
    assert(read('src/app/A5-clock-hud.js').includes("class=\"me-ribbon\" aria-hidden=\"true\"") && read('src/app/A5-clock-hud.js').includes("'|' + marked"), 'the ribbon is part of what paintMe compares, so it appears when the first excuse is won');
    assert(/\.me-ribbon \{[^}]*pointer-events:none/.test(css) && /\.me-ribbon \{[^}]*width:13px/.test(css) && /\.me-key > \.face \{[^}]*z-index:1/.test(css));
    assert(read('social.js').includes('data-book') && read('social.js').includes('me-pass-wrap') && !read('social.js').includes('me-excuse') && read('social.js').includes('🦆 娱乐周'));
    // The fight: one porthole, picked by class (no layout), three ducks that replace the words, the bubble at his mouth, the line under the ring never without its height; and the same in app.js.
    for (const f of ['src/app/40-ring-fight.js', 'app.js']) assert(read(f).includes('id="funDial"') && read(f).includes('id="foeSay"') && read(f).includes("funSay(t, 'miss')") && read(f).includes("b.funHits === 1 ? 'hit' : 'hit2'"), f);
    for (const f of ['src/app/35-ring-effects.js', 'app.js']) assert(read(f).includes("$('funDial')?.classList.toggle('breath', breath)") && read(f).includes("$('funDial')?.classList.toggle('choke', shut)") && read(f).includes("press.classList.toggle('rush', !breath)") && read(f).includes("$('funPress')?.classList.toggle('choke', shut)"), f);
    assert(/\.fun-dial \{[^}]*width:52%[^}]*animation:ring-bob/.test(css) && /\.fun-duck \{[^}]*filter:brightness\(0\) invert\(\.8\) sepia\(\.5\)/.test(css) && !/\.fun-duck \{[^}]*grayscale\(1\) brightness\(\.22\)/.test(css) && /\.foe-say \{[^}]*bottom:calc\(var\(--giant\)\*\.215\)[^}]*font-size:18px/.test(css) && /\.arena \.cap-pace:empty::before \{ content:/.test(css));
    // The two tubes stand in the place of the vitals (which stay in the markup, hidden, and are untouched for the other fights); the ducks left the porthole for the left tube.
    for (const f of ['src/app/40-ring-fight.js', 'app.js']) {
      const s = read(f);
      assert(s.includes('class="fun-tube left" id="funDucks"') && s.includes('class="fun-tube right" id="funPress" aria-hidden="true"') && s.includes("${target.boss?.fun ? funTubes(target.boss) : ''}") && !s.includes('dial-ducks') && s.includes("tube.style.setProperty('--n', hits)"), f);
      assert((s.match(/<i class="fun-duck"><\/i>/g) || []).length === 1 && s.includes("'<i class=\"fun-duck\"></i>'.repeat(boss.need)"), 'the ducks are made once, for the tube');
    }
    {
      const tubeRule = sel => (css.match(new RegExp('\\n' + sel.replace(/[.\[\]]/g, '\\$&') + ' \\{[^}]*\\}')) || [''])[0];
      assert(/top:calc\(8% \+ 12px\); bottom:calc\(4% \+ 12px\)[^}]*width:min\(44px,11cqw\)/.test(tubeRule('.fun-tube')) && /aspect-ratio:1 \/ 6/.test(tubeRule('.ft-body')) && /\.vital \{ position:absolute; top:calc\(8% \+ 12px\); bottom:calc\(4% \+ 12px\)/.test(css), 'the same place and height as the vital');
      assert(/#2d7d9a/.test(tubeRule('.ft-water')) && /transform:translateY\(/.test(tubeRule('.ft-water')) && /#b8463f/.test(tubeRule('.ft-column')) && /transform:scaleY\(0\)/.test(tubeRule('.ft-column')));
      assert(/\.fun-tube\.right\.rush \.ft-column \{[^}]*scaleY\(1\)[^}]*transition:transform 1\.6s linear/.test(css) && /\.fun-tube\.right\.rush \.ft-head \{[^}]*translateY\(-30\.667%\)[^}]*transition:transform 1\.6s linear/.test(css) && /\.ft-column \{[^}]*transition:transform \.3s/.test(css), 'up over 1.6 s linear, down over .3 s');
      assert(/\.ft-head > i \{[^}]*background-position-x:100%/.test(css) && /:not\(\.rush\) \.ft-head > i \{[^}]*calc\(100% \* 2 \/ 3\)/.test(css), 'cell 3 while he rushes, cell 2 while he breathes');
      const still = css.match(/@media \(prefers-reduced-motion:reduce\) \{ \.ft-water[^\n]*/)[0];
      assert(still.includes('.ft-column') && still.includes('.ft-head') && still.includes('transition:none') && still.includes('animation:none'), 'nothing moves for whoever asked for less');
      assert(!/\.ft-[a-z]+ \{[^}]*(top|left|width|height|margin):[^}]*transition/.test(css.split('\n').filter(l => /^\.ft-(water|column|head)/.test(l)).join('\n')), 'only transform moves');
      assert(/\.capture-wrap\.fun :is\(\.vital,/.test(css), 'the vitals stay hidden in the fun fight');
    }
    // The pictures of the feature are smooth, never the pixelated look.
    for (const sel of ['.excuse-card', '.me-ribbon', '.fun-dial', '.fun-duck']) assert(new RegExp('(^|\\n|\\} )' + sel.replace('.', '\\.') + ' \\{[^}]*image-rendering:auto').test(css), sel + ' is smooth');
    assert(/\.ft-art, \.ft-head, \.ft-head > i \{[^}]*image-rendering:auto/.test(css), 'tubes and heads are smooth');
    assert(/\.game-sprite\.wallart\.soft \{ image-rendering:auto/.test(css) && read('src/app/55-kitchen-walls.js').includes("f.id === 'w_puffer' ? ' soft'"));
    // The player's page: the bookmark is as high as from 26 px over the top of the pass down to the foot of the frame; the page makes that room by a margin of 28 px (26 and the 2 px glow), only while a tag hangs there; the name keeps clear of it (the rules that win by the id), and a tap on it opens the book.
    assert(/\.me-mark \{[^}]*top:-26px[^}]*width:calc[^}]*pointer-events:auto/.test(css) && /\.me-pass-wrap\.marked \{ margin-top:28px; \}/.test(css) && !/(^|\n)\.me-pass-wrap \{[^}]*margin-top/.test(css) && /#socialBody \.me-pass-wrap\.marked \.me-face \{ padding-right:86px/.test(css));
    // The tags on the public pages: in the visit bar from over its top edge down to the foot of the name row, in the friends list from the name down to the foot of the medals, 110 px on the page of another player; the keys of the bar and list have their key-wrap rules; the new rules stand before "No page is dragged sideways".
    assert(/\.visit-bar \.bar-tag \{[^}]*top:-40px; bottom:24px;[^}]*aspect-ratio:300 \/ 510/.test(css) && /\.friend-who \.friend-tag \{[^}]*top:0; bottom:0;[^}]*aspect-ratio:300 \/ 510/.test(css) && /\.excuse-item\.pass-tag \{ width:110px; \}/.test(css), 'the sizes of the tags');
    assert(css.includes('.key-wrap:has(> .visit-open)') && css.includes('.key-wrap:has(> .friend-face)'), 'the touch layer wraps these keys');
    for (const sel of ['.visit-bar .bar-tag', '.pass-from', '.friend-face']) assert(css.indexOf(sel) > 0 && css.indexOf(sel) < css.indexOf('/* No page is dragged sideways'), sel + ' stands before the block at the end');
    assert(/\.fun-gifts \{[^}]*align-items:stretch/.test(css));
    assert(/\.excuse-card \{[^}]*aspect-ratio:300 \/ 510/.test(css) && /\.excuse-rows > span \{[^}]*text-align-last:justify/.test(css) && css.includes('.q-open {') && css.includes('.q-close {') && /\.excuse-words \{[^}]*cqw/.test(css) && /\.excuse-card\.back \.excuse-words \{[^}]*text-wrap:balance/.test(css));
    // The bookmark itself, and the lines of the fight.
    {
      const l = F.book({ honors: H.normalize({ fun: { won: { puffer: 5 } } }) }).lines[0], card = F.excuseCard(l, { on: true }), small = F.excuseCard(l, { small: true, attr: '' }), back = F.excuseCard(null, { back: true, text: '下一句，等下一只怪家伙' });
      assert.equal(l.card, 1); assert(/<button type="button" class="excuse-card on" data-excuse="puffer" aria-pressed="true" style="--cell:1;--cells:2">/.test(card) && card.includes('q-open') && card.includes('q-close') && F.BOSSES[0].rows.split('|').every(r => card.includes(`>${r}</span>`)) && F.BOSSES[0].rows.replace('|', '') === F.BOSSES[0].line && card.includes(F.BOSSES[0].name) && card.includes('挂在嘴边'));
      assert(small.startsWith('<span class="excuse-item"><span class="excuse-card small"') && !small.includes('<button') && !small.includes('excuse-by'), 'the small one is a plain card: no press, no print under it');
      assert(back.includes('excuse-card back') && back.includes('--cell:0') && back.includes('下一句，等下一只怪家伙') && !back.includes('<button'));
      for (const kind of ['start', 'breath', 'miss', 'hit', 'hit2']) { assert(F.BOSSES[0].says[kind].length >= 2 && F.BOSSES[0].says[kind].length <= 3, kind); const seen = new Set([F.say(F.BOSSES[0], kind, () => 0)]); assert(F.BOSSES[0].says[kind].includes([...seen][0])); assert.notEqual(F.say(F.BOSSES[0], kind, () => 0), [...seen][0], 'never the same line twice in a row'); }
      assert.equal(F.say(F.BOSSES[0], 'nothing'), ''); assert.equal(F.say(null, 'hit'), '');
      for (const k of Object.values(F.BOSSES[0].says).flat()) assert(en.includes(`"${k}":`), 'English for ' + k);
    }
    assert(read('adventure.js').includes("card.outcome === 'lose' || card.excuse") && read('events.js').includes('excuse: !run.won'));
    assert(/background-size:400% 400%/.test(css.match(/\.game-sprite\.wallart[^}]*/)[0]) && read('src/app/55-kitchen-walls.js').includes('Math.floor(i / 4) * 100 / 3') && read('docs/art/attribution.json').includes('"wallart.png", "cols": 4, "rows": 4'));
    for (const k of ['借口录', '📒 借口录', '挂在嘴边', '下一句，等下一只怪家伙', '命中 {0} / {1}', '最后一下', '新借口', '新挂饰', '已拿到', '第一次打赢：', '第 {0} / {1} 场', '不需要换气的河豚', '娱乐周上榜', '上榜就有，名次不影响', '🦆 娱乐周 {0} 月 第 {1} 名']) assert(en.includes(`"${k}":`), 'English for ' + k);
    assert(en.includes('"借口录": "Book of Excuses"') && en.includes('"可恶，要不是我需要换气…！": "Curses! If only I didn\'t need to breathe…!"'));
    assert(read('talk-diner.js').includes('w_puffer:'));
  }
  console.log('fun ok');
})().catch(e => { console.error(e); process.exit(1); });
