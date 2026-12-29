// Run from the game root: node tests/duel.cjs
// Knife duels: the geometry, the draw, and two players on one fake server. The database rules have their own test: tests/rules/duel.mjs.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const same = (a, b, msg) => assert.equal(JSON.stringify(a), JSON.stringify(b), msg), copy = x => JSON.parse(JSON.stringify(x));
let clock = 1.8e12;
function game() {
  const store = {}, els = {}, el = id => els[id] ??= { id, innerHTML: '', textContent: '', dataset: {}, scrollTop: 0, classList: { add() {}, remove() {} } };
  const c = vm.createContext({ console, Math, Date: class extends Date { static now() { return clock; } }, setTimeout: f => { f(); return 0; }, localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, document: { getElementById: el, querySelectorAll: () => [] } });
  c.window = c; for (const f of ['data', 'items-extra', 'recipes-ur', 'adventure', 'honors', 'duel']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
  return { c, el, store };
}
const { RIFT_DUEL: U, RIFT_DATA: D } = game().c;

// ---- The board. The tofu is a square whose diagonal is the radius, so no cut hits every place.
const mid = [0, 1800], off = U.fit([0, 900, 0]), side = t => { const [a, b] = U.corners(t); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
assert(Math.abs(side([0, 0, 0]) * Math.SQRT2 - 1000) < 1); { const q = U.corners([100, 50, 333]), d = (i, j) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]); assert(Math.abs(d(0, 1) - d(1, 2)) < 1e-6 && Math.abs(d(0, 2) - d(1, 3)) < 1e-6, 'a square'); }
assert.equal(U.points(mid, [0, 0, 0]), 100, 'through the middle: two equal halves'); assert.equal(U.points(mid, [0, 0, 270]), 100); assert.equal(U.points(mid, off), 0, 'at the rim the cut through the middle misses');
assert.equal(U.points([1800, 0], off), 0, 'either way round'); assert(U.points(mid, [0, 150, 0]) > U.points(mid, [0, 250, 0]) && U.points(mid, [0, 250, 0]) > 0, 'nearer to half scores more');
for (let i = 0; i < 500; i++) { const t = U.chance('t'), c = U.chance('c'); assert(U.corners(t).every(p => Math.hypot(...p) <= 1003)); same(U.fit(t), t, 'a place on the board stays'); assert.notEqual(U.arcOf(c[0]), U.arcOf(c[1])); const p = U.points(c, t); assert(Number.isInteger(p) && p >= 0 && p <= 100); }
assert.equal(U.readCut([10, 400]), null, 'both ends on one arc'); assert.equal(U.readCut([10, 1e9]), null); assert.equal(U.readCut('x'), null); assert.equal(U.readTofu([1, 2]), null); assert.equal(U.readTofu([0, NaN, 0]), null);
assert(U.corners(U.readTofu([3000, 3000, 0])).every(p => Math.hypot(...p) <= 1003), 'a place outside is pulled onto the board');
assert.equal(U.points(null, [0, 0, 0]), 0); assert.equal(U.points(mid, null), 100, 'whoever hides a broken place bears it');
// No single cut is best against everything, and none is worthless.
{ const rim = Array.from({ length: 72 }, (_, i) => U.fit([Math.round(1000 * Math.cos(i * Math.PI / 36)), Math.round(1000 * Math.sin(i * Math.PI / 36)), i * 50 % 900])), mean = c => rim.reduce((s, t) => s + U.points(c, t), 0) / rim.length;
  assert(mean([350, 1450]) > mean(mid), 'against tofu at the rim a cut beside the middle is better'); assert(U.points([350, 1450], [0, 0, 0]) < 20, 'against tofu in the middle it is not'); }
// A swipe becomes the cut between the two places where it crosses the ring.
{ const near = (a, b) => assert(a && a.every((v, i) => Math.abs(v - b[i]) <= 2), JSON.stringify([a, b])), at = l => U.crossed(l);
  near(at([[-1200, 0], [-300, 0], [1200, 0]]), [1800, 0]); near(at([[1200, 0], [-1200, 0]]), [0, 1800]);
  near(at([[-400, 0], [400, 0]]), [1800, 0]); near(at([[-1200, 0], [300, 0]]), [1800, 0]);                       // begun or ended inside: it goes on straight
  { const [a, b] = at([[0, -1200], [500, 0], [0, 1200]]); assert(a > 2700 && a < 2900 && Math.abs(3600 - a - b) <= 2, 'a bent swipe counts where it crosses'); }
  assert.equal(at([[0, 0], [100, 0]]), null, 'too short'); assert.equal(at([[-1200, 1100], [1200, 1100]]), null, 'past the ring'); assert.equal(at([[5, 5]]), null);
  for (let i = 0; i < 300; i++) { const p = () => { const a = Math.random() * 7, r = 1000 + Math.random() * 200; return [r * Math.cos(a), r * Math.sin(a)]; }, r = at([p(), p()]); assert(!r || r.every(v => Number.isInteger(v) && v >= 0 && v < 3600)); } }
// ---- Totals, a tie, the draw and the stakes.
const S = (c, t) => ({ c: [c, c, c], t: [t, t, t] });
same(U.judge(S(mid, off), S(mid, [0, 0, 0])), { steps: [[100, 0], [100, 0], [100, 0]], a: 300, b: 0, won: 'challenger', even: false });
{ const tie = U.judge(S(mid, [0, 0, 0]), S(mid, [0, 0, 0])); assert(tie.even && tie.won === 'keeper'); }
{ const seen = {}; for (let ms = 1.8e12; ms < 1.8e12 + 729; ms++) { const d = U.drawn(ms); d.forEach((id, k) => assert(id[0] === (k < 3 ? 'c' : 't') && Math.floor(id[1] / 3) === k % 3)); seen[d] = (seen[d] || 0) + 1; } assert.equal(Object.keys(seen).length, 729, 'every mix comes up, each as often'); }
same(U.stakes(2500, 320), [10, 50, 100, 200]); same(U.stakes(1e6, 1e6), [10, 50, 100, 200, 500]); same(U.stakes(29, 5000), []);
{ const rules = fs.readFileSync('firestore.rules', 'utf8'), R = D.DUEL; assert.equal(Math.max(...R.stakes), R.most);
  for (const t of [`stake >= ${R.stakes[0]}`, `stake <= ${R.most}`, `stake + ${D.FAME.floor}`, `list.size() <= ${R.perDay}`, `data.n <= ${R.atKeeper}`, `base(diner) / ${R.part}.0`, `<= ${R.stakes[0]} ||`]) assert(rules.includes(t), 'the rules say the same: ' + t);
  assert(R.perDiner === 2 && R.perDay === 3, 'the rules refuse three at one diner'); assert(R.atKeeper === 6 && R.part === 10 && !('sumAtKeeper' in R)); }
// ---- The save.
same(U.normalize(null), { auto: 0, set: null, past: [], draft: null, sent: '', day: 0, net: 0, done: 0, owe: 0, last: 0, seen: [] }); assert.equal(U.normalize({ set: { v: 5, c: [], t: [] } }).set, null, 'half a set is none');

// ---- Two players on one fake server, which hides what the real rules hide.
// A gate as in firestore.rules: { day, n, base, lost, at }. One from before the cap has { day, n, sum, at }. deaf: a win cannot be told.
const server = { signs: {}, parts: {}, matches: {}, passes: {}, gates: {}, asked: [] }, denied = () => Object.assign(new Error('Missing or insufficient permissions'), { code: 'permission-denied' });
function player(uid, rep) {
  const { c, el, store } = game(), log = { mail: [], left: 0 }, state = { rep, duel: undefined }, own = c.RIFT_DUEL, H = c.RIFT_HONORS; el('socialTabs').dataset.page = 'duel';
  const api = {
    sign: async id => copy(server.signs[id] || null), signs: async () => [], some: async () => Object.values(server.signs).map(copy), gate: async id => server.gates[id] || null, pass: async () => copy(server.passes[uid] || null),
    put: async (sign, set) => { if (server.down) throw new Error('offline'); server.signs[uid] = copy(sign); if (set) server.parts[uid] = { v: sign.v, ...copy(set) }; },
    part: async (to, id) => { const p = server.passes[uid]; server.asked.push(id); if (p?.to !== to || p.v !== server.parts[to].v || !own.drawn(p.at).includes(id)) throw denied(); const x = server.parts[to][id[0]][+id[1]]; if (!x) throw denied(); return copy(x); },
    match: async (to, id) => copy(server.matches[to]?.find(m => m.id === id) || null), incoming: async (id, since) => (server.matches[id] || []).filter(m => m.at > since).map(copy),
    challenge: async (to, m, day) => { if (server.down) throw new Error('offline'); if (m.v !== server.signs[to].v) throw denied(); clock += 5; const p = server.passes[uid], list = [...(p?.day === day ? p.list : []), to]; const g = server.gates[to]?.day === day ? server.gates[to] : { n: 0 }, id = m.auto ? `${uid}_${day}_${list.length}` : `${uid}_v${m.v}`; if (m.auto !== server.signs[to].auto) throw denied();
      const base = 'base' in g ? g.base : players[to].state.rep, cap = Math.floor(base / 10), lost = g.lost || 0;
      if (list.length > 3 || list.filter(x => x === to).length > 2 || server.matches[to]?.some(x => x.id === id) || g.n >= 6 || lost >= cap || m.stake > 10 && m.stake > cap - lost) throw denied(); server.gates[to] = { day, n: g.n + 1, base, lost, at: clock };
      server.passes[uid] = { day, list, to, v: m.v, auto: m.auto, at: clock }; (server.matches[to] ??= []).push({ ...copy(m), at: clock, id }); if (server.lost) throw new Error('no answer'); },
    tell: async (to, stake, at) => { if (server.down || server.deaf) throw new Error('offline'); const p = server.passes[uid], g = server.gates[to]; if (!p || p.told || p.to !== to || p.at !== at || g?.day !== p.day) return;
      const m = server.matches[to].find(x => x.id === (p.auto ? `${uid}_${p.day}_${p.list.length}` : `${uid}_v${p.v}`)); if (m?.stake !== stake || p.day !== U.dayOf(clock)) throw denied();
      p.told = true; server.gates[to] = { day: g.day, n: g.n, base: 'base' in g ? g.base : players[to].state.rep, lost: (g.lost || 0) + stake, at: g.at }; }
  };
  const G = { state, synced: true, touch() {}, save() {}, hud() {}, cue() {}, toast() {}, stake(n) { const moved = Math.max(n, Math.min(0, 20 - state.rep)); state.rep += moved; return moved; } };
  const page = own.create({ G, H, user: () => ({ uid }), raw: x => x, esc: x => x, api: () => api, friends: () => [], who: () => ({ uid, code: 'ABCD2345', name: uid, look: 8, frame: '' }),
    shop: async id => ({ uid: id, name: id, rep: players[id].state.rep, bossSprite: 8 }), mail: (title, text) => log.mail.push(title + ' ' + text), show() {}, leave() { log.left++; } });
  return players[uid] = { uid, state, page, G, store, T: page._test, el, log, api, html: () => el('socialTabs').innerHTML + el('socialBody').innerHTML + el('socialFoot').innerHTML };
}
const players = {}, nine = (c, t) => ({ c: Array(9).fill(c), t: Array(9).fill(t) }), settle = () => new Promise(r => setImmediate(() => setImmediate(() => setImmediate(r))));
const arm = async (p, set) => { p.T.edit('keep'); p.T.kit = copy(set); p.T.pick(0); p.T.place(); await settle(); };
const duel = async (p, to, stake, moves, origin = '') => { await p.page.choose(to, origin); p.T.stake = stake; p.T.edit('fight'); p.T.kit = copy(moves); p.T.pick(0); p.T.place(); for (let i = 0; i < 40; i++) await settle(); };
(async () => {
  const a = player('ann', 1000), b = player('bob', 2300);
  await a.page.choose('bob', ''); assert(a.html().includes('现在不接受踢馆'), 'a diner without a set cannot be challenged');
  await arm(b, nine(mid, [0, 0, 0])); assert(server.signs.bob && b.state.duel.set && !b.state.duel.draft); same(Object.keys(server.signs.bob).sort(), ['auto', 'code', 'frame', 'look', 'name', 'uid', 'v'], 'the sign tells nothing about the set');
  await a.page.choose('bob', ''); assert(/id="duelGo" (?!disabled)/.test(a.html()), 'no own set is needed to challenge'); await arm(a, nine(mid, off));

  // The challenger wins; the keeper pays when the game is opened again, once.
  await duel(a, 'bob', 200, S(mid, off), 'visit');
  assert.equal(a.state.rep, 1200); assert(a.html().includes('踢馆成功') && a.html().includes('300')); assert.equal(server.asked.length, 6, 'only the six drawn pieces are read');
  assert(!/duel-tofu|duel-cut/.test(a.html()), 'the card shows no moves'); for (const word of ['theirs', '"c":[[0,1800]']) assert(!JSON.stringify({ ...a.state.duel, set: 0 }).includes(word), 'the save keeps nothing of the keeper');
  same(server.gates.bob, { day: U.dayOf(clock), n: 1, base: 2300, lost: 200, at: server.passes.ann.at }, 'the win is told: a tenth of 2300, less 200, is left'); assert(server.passes.ann.told && a.state.duel.owe === 0);
  { const z = player('zoe', 9000), rep = b.state.rep; await arm(z, nine(mid, off)); b.state.rep = 5000; await z.page.choose('bob', ''); assert(/data-dstake="50"[^>]*disabled/.test(z.html()) && !/data-dstake="10"[^>]*disabled/.test(z.html()) && z.html().includes('还能被赢走 30 名声'), 'a tenth of the fame at the first challenge of the day, not of the fame now'); b.state.rep = rep; }
  a.page.back(); assert.equal(a.log.left, 1, 'back to the diner it was opened from');
  assert.equal(b.state.rep, 2300); await b.page.rest(); assert.equal(b.state.rep, 2100); assert(b.log.mail[0].includes('ann') && b.log.mail[0].includes('−200') && !/刀 |丢 /.test(b.log.mail[0])); await b.page.rest(); assert.equal(b.state.rep, 2100); await a.page.rest(); assert.equal(a.state.rep, 1200, 'nobody is paid twice'); assert.equal(U.netToday(a.state), 200); assert.equal(U.netToday(b.state), -200);

  // The keeper wins, and that is not counted against it. A stake above what is left today is not offered. An answer that gets lost does not lose the duel.
  await arm(b, nine(mid, off)); clock += 1000; assert.equal(b.state.duel.past.length, 1);
  await a.page.choose('bob', ''); assert(/data-dstake="50"[^>]*disabled/.test(a.html()) && !/data-dstake="10"[^>]*disabled/.test(a.html()));
  await assert.rejects(a.api.challenge('bob', { from: 'ann', stake: 50, v: server.signs.bob.v, auto: false, set: '[]' }, U.dayOf(clock)), /permission/, 'more than is left today');
  server.lost = true; await duel(a, 'bob', 10, S([350, 1450], [0, 0, 0])); server.lost = false; assert(a.html().includes('踢馆失败'), a.html()); assert.equal(a.state.rep, 1190); await b.page.rest(); assert.equal(b.state.rep, 2110);
  assert(server.gates.bob.n === 2 && server.gates.bob.lost === 200 && !server.passes.ann.told && a.state.duel.owe === 0, 'a hold is not told');
  a.page.back(); await a.page.choose('bob', ''); assert(a.html().includes('这套守馆你已经踢过了') && /id="duelGo" disabled/.test(a.html()), 'what was seen cannot be used again');
  await arm(b, nine(mid, [0, 0, 10])); await a.page.choose('bob', ''); assert(a.html().includes('今天已经踢过这家店 2 次')); await arm(b, nine(mid, off)); assert(/id="duelGo" disabled/.test(a.html()));

  // A tie moves nothing. A keeper who changed the set after a match still settles it with the old one.
  const c = player('cat', 500); await arm(c, nine(mid, [0, 0, 0])); await duel(a, 'cat', 50, S(mid, [0, 0, 0])); assert(a.html().includes('平分')); assert.equal(a.state.rep, 1190); assert(server.gates.cat.lost === 0 && !server.passes.ann.told, 'a tie is not told');
  await arm(c, nine(mid, off)); await c.page.rest(); assert.equal(c.state.rep, 500); assert(c.log.mail[0].includes('守住')); a.page.back(); await a.page.choose('cat', ''); assert(a.html().includes('今天的 3 次用完了'));
  // Another day. The game was closed after the challenge was sent: the end comes by mail.
  clock += 86400000; const day = U.dayOf(clock); server.passes.cat = { day, list: ['bob'], to: 'bob', v: server.signs.bob.v, at: ++clock }; server.matches.bob.push({ id: `cat_${day}_1`, from: 'cat', fromName: 'cat', stake: 100, v: server.signs.bob.v, set: JSON.stringify([mid, mid, mid, [0, 0, 0], [0, 0, 0], [0, 0, 0]]), at: clock });
  await c.page.rest(); assert.equal(c.state.rep, 400); assert(c.log.mail.some(x => x.includes('上次踢馆失败'))); await b.page.rest(); assert.equal(b.state.rep, 2210);
  // A false match cannot take more than the most, nor fame below the floor; one for a set this save never had does nothing.
  server.matches.bob.push({ id: 'x1', from: 'x', stake: 1e9, v: server.signs.bob.v, set: JSON.stringify([[350, 1450], [350, 1450], [350, 1450], off, off, off]), at: ++clock }, { id: 'x2', from: 'x', stake: 100, v: 1, set: '[]', at: ++clock });
  const was = b.state.rep; await b.page.rest(); assert(b.state.rep >= 20 && b.state.rep <= was + 500);
  // Practice: for everybody, without a stake, a try or the server. It counts for the lessons and the daily task; a match against the GM's test diner does not.
  { const q = player('pia', 25), done = {}; Object.assign(q.G, { note: t => { done[t] = (done[t] || 0) + 1; }, advanceDailyQuest: t => { done[t] = (done[t] || 0) + 1; }, noteBest: (t, v) => { done[t] = Math.max(done[t] || 0, v); } });
    q.state.lessons = { n: {} }; await q.page.open(); await settle(); const before = JSON.stringify(server); assert(q.html().includes('第一次来')); q.el('duelDrill').onclick(); assert.equal(q.T.page, 'fight'); assert(q.html().includes('duel-coach') && q.html().includes('开始练习') === false);
    q.T.kit = S(mid, off); q.T.pick(0); q.T.place(); for (let i = 0; i < 20; i++) await settle(); assert(q.html().includes('练习') && !/[+−]10</.test(q.html()), 'no fame on the card'); assert.equal(q.state.rep, 25); assert.equal(JSON.stringify(server), before);
    assert(done.duel_try === 1 && done.duel_play === 1 && 'duel_cut' in done && !done.duel_go); q.page.back(); assert.equal(q.T.page, 'home'); q.el('duelDrill').onclick(); q.page.back(); assert.equal(q.T.page, 'home', 'back leads home, not to a page of stakes');
    const w = player('wes', 900); Object.assign(w.G, q.G, { state: w.state }); await duel(w, 'cat', 10, S(mid, [0, 0, 0])); assert(done.duel_go === 1 && done.duel_play === 2 && (done.duel_win || 0) === (w.state.rep > 900 ? 1 : 0), JSON.stringify(done)); }
  // The test diner of a GM: nobody else sees it, and a match against it leaves the server, the save and the fame alone.
  { const g = player('gm', 25), before0 = await g.page.open(), before = (await settle(), JSON.stringify(server)); assert(!g.html().includes('duelTestSet'), 'an ordinary player sees nothing of it'); assert(g.state.duel.auto && server.signs.gm.auto === true && !server.parts.gm, 'the first visit puts the door on automatic, without any piece on the server');
    g.G.gm = true; g.page.draw(); assert(g.html().includes('id="duelTestSet"') && g.html().includes('id="duelTest"'), 'ready on automatic'); g.el('duelTestSet').onclick(); g.T.kit = nine(mid, [0, 0, 0]); g.T.pick(0); g.T.place(); assert(g.html().includes('测试店已经设好')); assert.equal(g.store.rift_gm_duel && JSON.parse(g.store.rift_gm_duel).set.c.length, 9);
    const save = JSON.stringify(g.state);
    for (let i = 0; i < 5; i++) { g.el('duelTest').onclick(); assert(/id="duelGo" (?!disabled)/.test(g.html()), 'no own set, little fame and no limit stand in the way'); g.T.stake = 500; g.T.edit('fight'); g.T.kit = S(mid, off); g.T.pick(0); g.T.place(); for (let k = 0; k < 40; k++) await settle();
      assert(g.html().includes('踢馆成功') && g.html().includes('名声没有真的变') && g.html().includes('正式对局的名声</span><strong>+500'), g.html()); g.page.back(); await settle(); }
    assert.equal(JSON.stringify(g.state), save); assert.equal(JSON.stringify(server), before); assert.equal(g.log.mail.length, 0); }
  // Doors on automatic: every match draws anew, both sides see the same moves, and one may come back; the own set can be put up again, under a new version.
  { const k = player('kim', 5000), z = players.zoe; clock += 86400000; await k.page.open(); await settle(); assert(k.html().includes('id="duelAuto" aria-pressed="true"'));
    const seen = new Set(), sum = z.state.rep + k.state.rep; let won = 0;
    for (const stake of [100, 200]) { server.asked.length = 0; const was = z.state.rep; await duel(z, 'kim', stake, S([350, 1450], off)); assert(z.html().includes('duel-end'), z.html()); z.page.back(); await settle(); assert.equal(server.asked.length, 0, 'nothing of the keeper is read'); seen.add(JSON.stringify(U.autoOf(server.passes.zoe.at))); await k.page.rest(); assert.equal(z.state.rep + k.state.rep, sum, 'both sides settle it the same way'); if (z.state.rep > was) won += stake; }
    assert.equal(seen.size, 2); assert.equal(k.log.mail.length, 2); assert.equal(server.gates.kim.lost, won, 'only wins are told, automatic doors too');
    await z.page.choose('kim', ''); assert(z.html().includes('今天已经踢过这家店 2 次') && z.html().includes(`还能被赢走 ${500 - won} 名声`));
    await arm(k, nine(mid, off)); assert(server.signs.kim.auto === false && k.state.duel.auto === 0 && server.parts.kim.v === server.signs.kim.v); const v = server.signs.kim.v; k.T.goAuto(); await k.T.hang(); assert(server.signs.kim.auto && server.signs.kim.v > v);
    await arm(k, nine(mid, off)); assert(!server.signs.kim.auto && server.signs.kim.v > v && k.state.duel.past.some(x => x.v === v), 'the same moves again get a new version'); }
  { const n = 3000, made = Array.from({ length: n }, (_, i) => U.autoOf(1.8e12 + i)); assert(made.every(x => x.c.every(c => U.readCut(c)) && x.t.every(t => String(U.fit(t)) === String(t)))); same(U.autoOf(1.8e12), made[0]); assert.equal(new Set(made.map(x => JSON.stringify(x))).size, n);
    const lefts = made.flatMap(x => x.t).filter(t => t[0] < 0).length / n / 3; assert(lefts > .45 && lefts < .55); }
  // A diner that has not opened duels hangs no sign (the rules want duels/{uid} to exist before anybody can challenge), by any road; once open, it does.
  { const q = player('shy', 5000); let open = false; q.G.featureOpen = () => open; const before = JSON.stringify(server);
    await q.page.open(); await settle(); await q.page.rest(); await q.T.hang(); await settle();
    assert.equal(JSON.stringify(server), before, 'nothing published while closed'); assert(!server.signs.shy && !server.parts.shy && !server.passes.shy);
    open = true; await q.page.open(); await settle(); assert(server.signs.shy, 'open: the sign is hung'); }
  // A keeper's day: at most 6 challenges, and at most a tenth of its fame at the first of them can be won. Holds and ties do not count.
  { clock += 86400000; const today = () => U.dayOf(clock), hub = player('hub', 100000); await hub.page.open(); await settle();      // automatic: each may come twice
    let won = 0; for (const p of ['h1', 'h2', 'h3'].map(id => player(id, 1000))) for (let i = 0; i < 2; i++) { const was = p.state.rep; await duel(p, 'hub', 10, S([350, 1450], off)); assert(p.html().includes('duel-end'), p.html()); p.page.back(); await settle(); if (p.state.rep > was) won += 10; }
    assert(server.gates.hub.n === 6 && server.gates.hub.lost === won); const h4 = player('h4', 1000); await h4.page.choose('hub', '');
    assert(h4.html().includes('这家店今天被踢满 6 次了，明天再来。') && /id="duelGo" disabled/.test(h4.html()), 'no seventh'); await assert.rejects(h4.api.challenge('hub', { from: 'h4', stake: 10, v: server.signs.hub.v, auto: true, set: '[]' }, today()), /permission/);
    // ivy has 1000: 100 can be won today. A hold first, which leaves the room as it is although ivy has more fame then.
    const ivy = player('ivy', 1000), j0 = player('j0', 1000), j1 = player('j1', 1000), j2 = player('j2', 1000); await arm(ivy, nine(mid, [0, 0, 0]));
    await duel(j0, 'ivy', 100, S([350, 1450], [0, 0, 0])); assert(j0.html().includes('踢馆失败')); await ivy.page.rest(); assert.equal(ivy.state.rep, 1100); same(server.gates.ivy, { day: today(), n: 1, base: 1000, lost: 0, at: server.passes.j0.at });
    await j1.page.choose('ivy', ''); assert(j1.html().includes('还能被赢走 100 名声') && !/data-dstake="100"[^>]*disabled/.test(j1.html()) && /data-dstake="200"[^>]*disabled/.test(j1.html()));
    // A win that cannot be told: the card comes all the same, and the save remembers it.
    server.deaf = true; await duel(j1, 'ivy', 100, S(mid, off)); server.deaf = false; const at = server.passes.j1.at;
    assert(j1.html().includes('踢馆成功')); assert.equal(j1.state.rep, 1100); assert(j1.state.duel.owe === at && j1.state.duel.done === at && server.gates.ivy.lost === 0 && !server.passes.j1.told); j1.page.back(); await settle();
    // olga's gate is of the old kind, 5 challenges and a sum: they go on, with lost 0 and her fame now as base. Before the next challenge of j1 its win is told.
    const olga = player('olga', 2000); await olga.page.open(); await settle(); server.gates.olga = { day: today(), n: 5, sum: 500, at: clock - 1 };
    await j1.page.choose('olga', ''); assert(j1.html().includes('还能被赢走 200 名声') && /id="duelGo" (?!disabled)/.test(j1.html()), 'an old gate');
    const mail = j1.log.mail.length; await duel(j1, 'olga', 200, S([350, 1450], off)); assert(j1.html().includes('duel-end')); j1.page.back(); await settle();
    assert(server.gates.ivy.lost === 100, 'told before the pass moved on'); assert.equal(j1.log.mail.length, mail, 'no second result'); same(Object.keys(server.gates.olga).sort(), ['at', 'base', 'day', 'lost', 'n']); assert(server.gates.olga.n === 6 && server.gates.olga.base === 2000);
    { const rep = j1.state.rep, lost = server.gates.olga.lost; await j1.page.rest(); await j1.page.rest(); assert(j1.state.rep === rep && server.gates.olga.lost === lost && server.gates.ivy.lost === 100 && j1.state.duel.owe === 0, 'told once, settled once'); }
    { const p = server.passes.j1, told = p.told; p.told = false; const was = JSON.stringify(server.gates); await j2.api.tell('olga', 200, p.at); assert.equal(JSON.stringify(server.gates), was, 'nobody tells for the match of another'); p.told = told; }
    // ivy has lost her tenth: nothing more today, whatever the stake.
    await j2.page.choose('ivy', ''); assert(j2.html().includes('这家店今天输掉的名声到上限了，明天再来。') && j2.html().includes('还能被赢走 0 名声') && /id="duelGo" disabled/.test(j2.html()), 'the cap');
    await assert.rejects(j2.api.challenge('ivy', { from: 'j2', stake: 10, v: server.signs.ivy.v, auto: false, set: '[]' }, today()), /permission/, 'not even 10');
    await j2.page.choose('olga', ''); assert(j2.html().includes('这家店今天被踢满 6 次了'));
    clock += 86400000; await j2.page.choose('ivy', ''); assert(j2.html().includes('还能被赢走 110 名声'), 'a new day, a new base'); }
  // Offline: the set waits in the save and goes out later.
  server.down = true; await arm(b, nine([400, 2200], off)); assert(b.html().includes('网络不太顺')); const v = b.state.duel.set.v; assert.notEqual(server.signs.bob.v, v); server.down = false; await b.page.rest(); assert.equal(server.signs.bob.v, v);
  console.log('Duel passed');
})().catch(e => { console.error(e); process.exit(1); });
