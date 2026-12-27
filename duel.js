var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Knife duels: one diner challenges another. Three steps; in each, both cut the tofu of the other. The nearer a cut comes to the middle, the more it scores.
// The keeper prepares three cuts and three places for every step, and the server's clock draws one of each. The challenger sets one of each on the spot.
// The stake is a fixed amount of fame, chosen by the challenger (DUEL in data.js). The winner takes it from the loser.
// The server only keeps the moves (firestore.rules: duels, passes, gates). Both games work out the result by themselves, from the same whole numbers.
// What the keeper set is shown in the duel and nowhere else, on purpose: no record, no replay, not in the mail either. Whoever wants to know it has to watch.
// The first half is numbers only. The second half, create(), is the page inside the window of social.js.
(function (global) {
  'use strict';
  const D = global.RIFT_DATA, R = D.DUEL, STEPS = 3, EACH = 3, DAY = 86400000;
  // ---- The board: a circle of radius 1000 in whole numbers. A cut is [a, b], its two ends in tenths of a degree. The tofu is [x, y, turn]: its middle, and tenths of a degree.
  const ROUND = 1000, HALF = ROUND / (2 * Math.SQRT2), ARC = 450, FULL = 3600;     // the tofu is a square whose diagonal is the radius: any larger and a cut through the middle would never miss
  const rad = t => t * Math.PI / 1800, turn = (t, by) => ((Math.round(t) % by) + by) % by, arcOf = a => Math.floor(turn(a, FULL) / ARC);
  const rim = a => [ROUND * Math.cos(rad(a)), ROUND * Math.sin(rad(a))];
  const corners = ([x, y, t]) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const c = Math.cos(rad(t)) * HALF, s = Math.sin(rad(t)) * HALF; return [x + i * c - j * s, y + i * s + j * c]; });
  const inside = tofu => corners(tofu).every(p => Math.hypot(p[0], p[1]) <= ROUND + 2);
  // The nearest place towards the middle where the whole square lies on the board.
  function fit([x, y, t]) {
    t = turn(t, 900);
    const at = k => [Math.trunc(x * k / 1000), Math.trunc(y * k / 1000), t];
    if (inside(at(1000))) return at(1000);
    let low = 0, high = 1000;
    while (high - low > 1) { const mid = (low + high) >> 1; if (inside(at(mid))) low = mid; else high = mid; }
    return at(low);
  }
  // Moves from the server are somebody else's data. What is not a proper cut or place is null: that cut misses, that tofu is halved.
  const whole = (l, n) => Array.isArray(l) && l.length === n && l.every(v => Number.isInteger(v) && Math.abs(v) <= FULL);
  const readCut = c => whole(c, 2) && arcOf(c[0]) !== arcOf(c[1]) ? c.map(a => turn(a, FULL)) : null;
  const readTofu = t => whole(t, 3) ? fit(t) : null;
  const readSet = (cuts, tofu, n) => ({ c: Array.from({ length: n }, (_, i) => readCut(cuts?.[i])), t: Array.from({ length: n }, (_, i) => readTofu(tofu?.[i])) });
  const ready = (set, n) => set?.c?.length === n && set.t?.length === n && set.c.every(Boolean) && set.t.every(Boolean);
  // Both parts of the tofu, the direction from the second to the first, and the points: 100 for two equal halves, 0 for a miss.
  function slice(cut, tofu) {
    const [p, q] = cut.map(rim), len = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / len, (q[0] - p[0]) / len], far = v => (v[0] - p[0]) * n[0] + (v[1] - p[1]) * n[1], square = corners(tofu);
    const side = s => square.flatMap((v, i) => { const w = square[(i + 1) % 4], a = far(v) * s, b = far(w) * s, out = a >= 0 ? [v] : []; if (a * b < 0) { const k = a / (a - b); out.push([v[0] + (w[0] - v[0]) * k, v[1] + (w[1] - v[1]) * k]); } return out; });
    const size = l => Math.abs(l.reduce((s, v, i) => { const w = l[(i + 1) % l.length]; return s + v[0] * w[1] - w[0] * v[1]; }, 0)) / 2;
    const parts = [side(1), side(-1)], [a, b] = parts.map(size);
    return { parts, n, points: Math.round(200 * Math.min(a, b) / (a + b)) };
  }
  const points = (cut, tofu) => !cut ? 0 : !tofu ? 100 : slice(cut, tofu).points;
  // mine, theirs: three cuts and three places each. The same total means that the keeper holds the door, and no fame moves.
  function judge(challenger, keeper) {
    const steps = Array.from({ length: STEPS }, (_, i) => [points(challenger.c[i], keeper.t[i]), points(keeper.c[i], challenger.t[i])]), sum = k => steps.reduce((s, x) => s + x[k], 0);
    const a = sum(0), b = sum(1);
    return { steps, a, b, won: a > b ? 'challenger' : 'keeper', even: a === b };
  }
  // The six pieces of the keeper that a match draws, by the server's time in milliseconds. firestore.rules opens exactly these (drawn).
  const drawn = ms => Array.from({ length: 6 }, (_, k) => 'ct'[k < 3 ? 0 : 1] + (k % 3 * EACH + Math.floor(ms / 3 ** k) % 3));
  const drawnOf = (set, ms) => { const ids = drawn(ms); return { c: ids.slice(0, 3).map(id => set.c[+id[1]]), t: ids.slice(3).map(id => set.t[+id[1]]) }; };
  // Where a swipe crosses the ring: its first way in and its last way out, in tenths of a degree. A swipe that starts or ends inside goes on straight. null: too short to be a cut.
  function crossed(l) {
    const p = l[0], q = l.at(-1), out = v => Math.hypot(v[0], v[1]) >= ROUND, deg = v => turn(Math.atan2(v[1], v[0]) * 1800 / Math.PI, FULL), hits = [];
    // Both places where the line through a and b meets the ring, as parts of the way from a to b.
    const meet = (a, b) => { const d = [b[0] - a[0], b[1] - a[1]], k = d[0] * d[0] + d[1] * d[1], m = (a[0] * d[0] + a[1] * d[1]) / k, c = (a[0] * a[0] + a[1] * a[1] - ROUND * ROUND) / k, s = m * m - c; return k && s > 0 ? [-m - Math.sqrt(s), -m + Math.sqrt(s)].map(t => [t, [a[0] + d[0] * t, a[1] + d[1] * t]]) : []; };
    for (let i = 1; i < l.length; i++) for (const [t, v] of meet(l[i - 1], l[i])) if (t >= 0 && t < 1) hits.push(v);
    if (!hits.length && (out(p) || out(q)) || Math.hypot(q[0] - p[0], q[1] - p[1]) < ROUND * .5) return null;
    const line = meet(p, q); if (!line.length) return null;
    return [out(p) ? hits[0] : line[0][1], out(q) ? hits.at(-1) : line[1][1]].map(deg);
  }
  const dayOf = ms => Math.floor((ms + D.SOCIAL.dayShift) / DAY);
  // What may be staked: never fame that either side does not have above the floor.
  const mostStake = (mine, theirs) => Math.max(0, Math.min(R.most, Math.floor(mine) - D.FAME.floor, Math.floor(theirs) - D.FAME.floor));
  const stakes = (mine, theirs) => R.stakes.filter(n => n <= mostStake(mine, theirs));
  // ---- In the save. set: what stands behind the door, v names it. past: the sets before it, for matches fought while the game was closed.
  // draft: a set that is being changed. sent: the server has it. day, net: fame moved by duels on that day. done: the server's time of the last own challenge that was settled. last, seen: the same for those of others.
  const plain = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, time = v => Number.isFinite(v) && v > 0 ? v : 0, KEPT = 10;
  const setIn = s => { s = plain(s); const x = { v: time(s.v), ...readSet(s.c, s.t, STEPS * EACH) }; return x.v && ready(x, STEPS * EACH) ? x : null; };
  function normalize(d) {
    d = plain(d);
    return { set: setIn(d.set), past: (Array.isArray(d.past) ? d.past : []).map(setIn).filter(Boolean).slice(-KEPT), draft: d.draft ? readSet(d.draft.c, d.draft.t, STEPS * EACH) : null, sent: typeof d.sent === 'string' ? d.sent : '',
      day: time(d.day), net: Number.isFinite(d.net) ? d.net : 0, done: time(d.done), last: time(d.last), seen: (Array.isArray(d.seen) ? d.seen : []).filter(x => typeof x === 'string').slice(-60) };
  }
  const of = st => st.duel && 'past' in st.duel ? st.duel : (st.duel = normalize(st.duel));
  // Fame won and lost in duels today, for the diner's books. note: adds to it.
  const netToday = st => of(st).day === dayOf(Date.now()) ? of(st).net : 0;
  function note(st, moved) { const d = of(st); d.net = netToday(st) + moved; d.day = dayOf(Date.now()); return moved; }
  // A set for those who do not want to place all of it: most tofu near the rim, cuts at all distances.
  function chance(kind, rnd = Math.random) {
    const at = rnd() * FULL;
    if (kind === 't') { const far = rnd() < .75 ? 900 : rnd() * 400; return fit([Math.round(far * Math.cos(rad(at))), Math.round(far * Math.sin(rad(at))), Math.round(rnd() * 899)]); }
    for (;;) { const w = Math.acos(rnd() < .35 ? rnd() * .15 : .2 + rnd() * .35) * 1800 / Math.PI, c = readCut([Math.round(at - w), Math.round(at + w)].map(a => turn(a, FULL))); if (c) return c; }
  }

  // ---- The page. G: what app.js offers. send: a line for the mailbox. visit: opens a diner. leave: closes the window.
  function create({ G, H, user, raw, esc, api, who, friends, shop, mail, show, leave }) {
    const el = id => document.getElementById(id), S = () => of(G.state), all = (sel, f) => document.querySelectorAll(sel).forEach(b => { b.onclick = () => f(b.dataset); });
    const FAMOUS = '<i class="coin rep"></i>', shut = e => /permission|insufficient/i.test((e?.code || '') + (e?.message || ''));
    let page = 'home', from = '', list = null, test = null, tries = null, target = null, stake = 0, kit = null, at = 0, hold = null, busy = false, news = '', film = null;
    const slots = n => Array.from({ length: STEPS }, (_, s) => ['c', 't'].flatMap(k => Array.from({ length: n }, (_, j) => ({ k, s, i: s * n + j, tag: n > 1 ? (k === 'c' ? 'ABCDEFGHI'[s * n + j] : String(s * n + j + 1)) : k === 'c' ? _t`刀 ${s + 1}` : _t`躲 ${s + 1}` })))).flat();
    const left = () => tries && tries.day === dayOf(Date.now()) ? Math.max(0, R.perDay - tries.list.length) : R.perDay;
    const leftAt = uid => tries && tries.day === dayOf(Date.now()) ? Math.max(0, R.perDiner - tries.list.filter(x => x === uid).length) : R.perDiner;
    const full = g => g?.day === dayOf(Date.now()) && g.n >= R.atKeeper;
    const keep = () => { G.touch(); G.save(); };
    // The test diner of a GM: a keeper that only this device knows. A match against it never reaches the server and moves no fame, no limit and no save.
    const TEST = 'rift_gm_duel';
    const testDoor = () => { if (!test) { let x; try { x = JSON.parse(localStorage.getItem(TEST)); } catch {} test = normalize(x); } return test; };
    // The door that is being set: the own one, or that of the test diner.
    const door = () => page === 'test' ? testDoor() : S();
    const stow = () => { if (page !== 'test') return keep(); try { localStorage.setItem(TEST, JSON.stringify({ set: test.set, draft: test.draft })); } catch {} };

    // ---- Settling. Each side does it once, for itself.
    const fame = n => note(G.state, G.stake(n));
    async function pieces(to, pass) {
      const got = await Promise.all(drawn(pass.at).map(id => api().part(to, id).catch(e => { if (shut(e)) return null; throw e; })));
      // A piece that cannot be read: either the keeper has a new set by now, or the piece is missing, and then the keeper bears it.
      if (got.some(x => !x) && (await api().sign(to))?.v !== pass.v) return null;
      return { c: got.slice(0, 3).map(readCut), t: got.slice(3).map(readTofu) };
    }
    // The last challenge of this player, when the save does not know its end yet. Returns what the film needs.
    async function settleOwn() {
      const st = G.state, pass = await api().pass(); tries = pass;
      if (!pass || pass.at === S().done) return null;
      const m = S().set && await api().match(pass.to, `${user().uid}_${pass.day}_${pass.list.length}`), theirs = m && await pieces(pass.to, pass);
      if (G.state !== st || S().done === pass.at) return null;
      S().done = pass.at;
      if (!theirs) { keep(); return null; }
      const mine = readMoves(m.set), end = judge(mine, theirs), moved = end.even ? 0 : fame(end.won === 'challenger' ? m.stake : -m.stake);
      keep(); G.hud(); return { mine, theirs, end, moved, to: pass.to };
    }
    const readMoves = text => { let x; try { x = JSON.parse(text); } catch {} return readSet(Array.isArray(x) ? x.slice(0, 3) : [], Array.isArray(x) ? x.slice(3, 6) : [], STEPS); };
    // Challenges others made while we were away.
    async function settleTheirs() {
      const st = G.state, d = S(); if (!d.set || !d.sent) return;
      const fresh = await api().incoming(user().uid, Math.max(0, d.last - 60000));
      if (G.state !== st) return;
      let any = false;
      for (const m of fresh) {
        if (d.seen.includes(m.id)) continue;
        d.seen.push(m.id); d.last = Math.max(d.last, m.at); any = true;
        const set = [d.set, ...d.past].find(s => s.v === m.v); if (!set || !Number.isInteger(m.stake)) continue;      // a set this save never had
        const end = judge(readMoves(m.set), drawnOf(set, m.at)), n = Math.max(0, Math.min(R.most, m.stake)), moved = end.even ? 0 : fame(end.won === 'keeper' ? n : -n), name = String(m.fromName || '').trim().slice(0, 20) || _t('路过的店长');
        mail(end.won === 'keeper' ? _t`🔪 ${name} 来踢馆，你守住了` : _t`🔪 ${name} 踢馆成功`, _t`比分：你 ${end.b}，对方 ${end.a}。` + (moved ? _t`名声 ${(moved > 0 ? '+' : '−') + Math.abs(moved)}。` : _t('平分算守住，名声不变。')), { at: m.at, names: [name] });
      }
      if (any) { d.seen = d.seen.slice(-60); keep(); G.hud(); }
    }
    // The sign on the server: again when the set, the name or the look changed.
    const signOf = () => { const w = who(); return { uid: w.uid, code: w.code, name: w.name, look: w.look, frame: w.frame, v: S().set.v }; };
    async function hang() {
      const d = S(); if (!d.set) return true;
      const sign = signOf(), text = JSON.stringify(sign); if (d.sent === text) return true;
      const old = d.sent && JSON.parse(d.sent);
      await api().put(sign, old && old.v === sign.v && old.uid === sign.uid ? null : d.set);
      if (G.state.duel === d) { d.sent = text; keep(); }
      return true;
    }
    let resting = false;
    // Now and then, once the save is known to be the right one.
    async function rest() {
      if (resting || busy || film || !user() || !api() || !G.synced) return;
      resting = true;
      try {
        await hang();
        const end = await settleOwn();
        if (end) mail(end.end.won === 'challenger' ? _t('🔪 上次踢馆成功') : _t('🔪 上次踢馆失败'), _t`比分：你 ${end.end.a}，对方 ${end.end.b}。` + (end.moved ? _t`名声 ${(end.moved > 0 ? '+' : '−') + Math.abs(end.moved)}。` : _t('平分算对方守住，名声不变。')), {});
        await settleTheirs();
      } catch {} finally { resting = false; }
    }

    // ---- Drawing the board. Numbers for one SVG, the rest is in styles.css (.duel-).
    const CELL = Math.round(HALF * 2 / .8);       // the painted tofu fills 80% of its cell (tools/pack-duel.py)
    const ARCS = Array.from({ length: 8 }, (_, i) => { const p = t => rim(t).map(v => Math.round(v * 1.08)).join(' '); return `M${p(i * ARC + 45)}A1080 1080 0 0 1 ${p((i + 1) * ARC - 45)}`; });
    const board = (inner, hot = [], more = '') => `<svg viewBox="-1230 -1230 2460 2460" ${more}><circle class="duel-wood" r="1040"/><image href="./art/duel-ring.webp" x="-1230" y="-1230" width="2460" height="2460"/>${ARCS.map((d, i) => `<path class="duel-arc ${hot.includes(i) ? 'on' : ''}" d="${d}"/>`).join('')}${inner}</svg>`;
    const line = (c, cls = '') => { const [p, q] = c.map(rim); return `<line class="duel-cut ${cls}" pathLength="1" x1="${Math.round(p[0])}" y1="${Math.round(p[1])}" x2="${Math.round(q[0])}" y2="${Math.round(q[1])}"/>`; };
    const block = (t, cls = '') => `<g class="duel-tofu ${cls}" transform="translate(${t[0]} ${t[1]}) rotate(${t[2] / 10})"><svg x="${-CELL / 2}" y="${-CELL / 2}" width="${CELL}" height="${CELL}" viewBox="0 0 360 360"><image href="./art/duel-tofu.webp" x="-1080" width="1440" height="720"/></svg></g>`;
    const grip = t => [t[0] + Math.cos(rad(t[2])) * (HALF + 210), t[1] + Math.sin(rad(t[2])) * (HALF + 210)];
    const hots = c => c ? c.map(arcOf) : [];

    // ---- Setting the moves: 6 for a challenge, 18 for the door. One board, one key for each move on top.
    const n = () => page === 'fight' ? 1 : EACH, now = () => slots(n())[at], done = x => !!kit[x.k][x.i];
    const START = { c: null, t: [0, 0, 0] };
    function pick(i) { at = i; const x = now(); hold = kit[x.k][x.i] ? [...kit[x.k][x.i]] : START[x.k] && [...START[x.k]]; grab = null; }
    function edit(kind) {
      page = kind; const d = door();
      kit = kind !== 'fight' ? structuredCopy(d.draft || d.set || { c: Array(9).fill(null), t: Array(9).fill(null) }) : { c: [null, null, null], t: [null, null, null] };
      const open = slots(n()).findIndex(x => !done(x)); pick(Math.max(0, open)); draw(); el('socialBody').scrollTop = 0;
    }
    const structuredCopy = s => ({ c: s.c.map(x => x && [...x]), t: s.t.map(x => x && [...x]) });
    // On top: the moves as small boards that show what was set. A move still to come is a faint knife or tofu.
    const digit = s => `<i class="duel-digit" style="--n:${s}"></i>`;
    const mini = (q, i) => { const m = kit[q.k][q.i]; return `<button class="${q.k} ${m ? 'set' : ''}" data-dslot="${i}" aria-pressed="${i === at}" aria-label="${_t`第 ${q.s + 1} 回合`} ${q.tag}${m ? ' ✓' : ''}">${m ? board(q.k === 'c' ? line(m) : block(m)) : '<i></i>'}</button>`; };
    function steps(list, one) {
      const row = s => list.map((q, i) => q.s === s ? mini(q, i) : '').join(''), of = s => list.filter(q => q.s === s);
      if (one) return `<div class="duel-steps">${Array.from({ length: STEPS }, (_, s) => `<div class="${of(s).every(done) ? 'full' : ''}">${digit(s)}${row(s)}</div>`).join('')}</div>`;
      return `<div class="duel-rounds">${Array.from({ length: STEPS }, (_, s) => `<button data-dround="${s}" aria-pressed="${s === now().s}" aria-label="${_t`第 ${s + 1} 回合`}">${digit(s)}<span style="--w:${of(s).filter(done).length / of(s).length}"></span></button>`).join('')}</div><div class="duel-steps wide"><div>${row(now().s)}</div></div>`;
    }
    let grab = null, swipe = null;
    function drawEdit() {
      const list = slots(n()), x = now(), one = n() === 1;
      el('socialTitle').textContent = one ? _t('🔪 踢馆') : page === 'test' ? _t('🧪 设置测试店') : _t('🔪 设置守门');
      el('socialTabs').innerHTML = steps(list, one);
      el('socialBody').innerHTML = `<div class="duel-say"><b>${x.k === 'c' ? _t`切割 ${one ? x.s + 1 : x.i % EACH + 1}` : _t`躲避 ${one ? x.s + 1 : x.i % EACH + 1}`}</b><span id="duelTip"></span></div><div class="duel-pad" id="duelPad"><div class="duel-board" id="duelBoard"></div></div>`;
      paintBoard(); keys();
      const box = el('duelPad');       // larger than the board: a swipe may start and end beside it
      box.onpointerdown = e => { if (e.isPrimary === false) return; e.preventDefault(); box.setPointerCapture?.(e.pointerId); const p = spot(e); if (now().k === 'c') { swipe = [p]; trail(); } else take(p); };
      box.onpointermove = e => { if (swipe) { const all = e.getCoalescedEvents?.() || []; for (const m of all.length ? all : [e]) swipe.push(spot(m)); trail(); } else if (grab) pull(spot(e)); };
      box.onpointerup = () => { const l = swipe; grab = swipe = null; if (l) cutBy(l); }; box.onpointercancel = () => { grab = swipe = null; trail(); };
      all('[data-dslot]', d => { G.cue('tap'); pick(+d.dslot); draw(); });
      all('[data-dround]', d => { G.cue('tap'); const mine = list.map((q, i) => i).filter(i => list[i].s === +d.dround); pick(mine.find(i => !done(list[i])) ?? mine[0]); draw(); });
    }
    function keys() {
      const list = slots(n()), one = n() === 1, last = list.every((q, i) => i === at || done(q)), bad = now().k === 'c' && !(hold && readCut(hold));
      el('duelTip').textContent = now().k === 't' ? _t('拖动豆腐；拖圆点旋转') : bad ? _t('用手指划过圆环，切一刀') : _t('不满意就再划一刀');
      el('socialFoot').innerHTML = `<div class="duel-keys"><button class="pill-btn" id="duelLeave">${_t('返回')}</button>${one ? '' : `<button class="pill-btn" id="duelFill">${_t('随机补完')}</button>`}<button class="pill-btn ok" id="duelOk" ${bad || busy ? 'disabled' : ''}>${busy ? _t('请稍等…') : !last ? _t('确定') : one ? _t`开始踢馆 · ${stake}` : _t('确定并保存')}</button></div>`;
      el('duelLeave').onclick = back; el('duelOk').onclick = place;
      if (!one) el('duelFill').onclick = () => { G.cue('tap'); const x = now(); if (!done(x) && !bad) kit[x.k][x.i] = hold; for (const q of list) if (!done(q)) kit[q.k][q.i] = chance(q.k); door().draft = structuredCopy(kit); stow(); pick(at); draw(); };
    }
    function paintBoard() {
      const x = now(), others = slots(n()).filter((q, i) => i !== at && q.k === x.k && q.s === x.s && done(q)).map(q => kit[q.k][q.i]), dot = (p, cls = '') => `<circle class="duel-dot ${cls}" cx="${Math.round(p[0])}" cy="${Math.round(p[1])}" r="120"/>`;
      el('duelBoard').innerHTML = x.k === 'c' ? board(others.map(c => line(c, 'old')).join('') + (hold ? line(hold, fresh ? 'go' : '') + hold.map(a => dot(rim(a).map(v => v * 1.08))).join('') : '') + '<path class="duel-trail" id="duelTrail"/>', hots(hold))
        : board(others.map(t => block(t, 'old')).join('') + `<line class="duel-stem" x1="${hold[0]}" y1="${hold[1]}" x2="${Math.round(grip(hold)[0])}" y2="${Math.round(grip(hold)[1])}"/>` + block(hold) + dot(grip(hold), 'turn'));
    }
    const spot = e => { const r = el('duelBoard').getBoundingClientRect(); return [((e.clientX - r.left) / r.width - .5) * 2460, ((e.clientY - r.top) / r.height - .5) * 2460]; };
    // The streak behind the finger: thin at its old end.
    let fresh = false;
    function trail() {
      const path = el('duelTrail'), l = (swipe || []).slice(-14); if (!path?.setAttribute) return;
      const edge = s => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = 44 * i / l.length * s; return [p[0] - (b[1] - a[1]) / d * w, p[1] + (b[0] - a[0]) / d * w].map(Math.round).join(' '); });
      path.setAttribute('d', l.length > 1 ? 'M' + [...edge(1), ...edge(-1).reverse()].join('L') + 'Z' : '');
    }
    // A swipe over the board sets the cut: the two places where it crosses the ring.
    function cutBy(l) {
      const ends = crossed(l), cut = ends && readCut(ends), box = el('duelBoard'); trail();
      if (!cut) {
        el('duelTip').textContent = ends ? _t('太靠边了，要穿过不同的两段') : _t('划长一点，从圆环一边切到另一边');
        G.cue('miss'); box.animate?.([0, -7, 6, -4, 0].map(x => ({ transform: `translateX(${x}px)` })), 260); return;
      }
      hold = cut; fresh = true; paintBoard(); fresh = false; keys(); G.cue('hit'); G.feel?.(20);
    }
    function take(p) {
      const near = q => Math.hypot(q[0] - p[0], q[1] - p[1]);
      grab = near(grip(hold)) < 230 ? 'turn' : [hold[0] - p[0], hold[1] - p[1]];
    }
    function pull(p) {
      const deg = (y, x) => Math.round(Math.atan2(y, x) * 1800 / Math.PI);
      // The grip follows the finger, so the turn is kept over the whole circle here; place() brings it into a quarter.
      if (grab === 'turn') { const t = turn(deg(p[1] - hold[1], p[0] - hold[0]), FULL), f = fit([hold[0], hold[1], t]); hold = [f[0], f[1], t]; }
      else { const f = fit([p[0] + grab[0], p[1] + grab[1], hold[2]]); hold = [f[0], f[1], hold[2]]; }
      paintBoard(); keys();
    }
    function place() {
      const x = now(); if (busy) return;
      const move = x.k === 't' ? fit(hold) : hold && readCut(hold); if (!move) return;
      kit[x.k][x.i] = move; G.cue('tap');
      const list = slots(n()), next = list.findIndex((q, i) => i > at && !done(q)), any = next < 0 ? list.findIndex(q => !done(q)) : next;
      if (page !== 'fight') { door().draft = structuredCopy(kit); stow(); }
      if (any >= 0) { pick(any); draw(); } else if (page !== 'fight') store(); else fight();
    }
    async function store() {
      if (page === 'test') { test.set = { v: 1, ...structuredCopy(kit) }; test.draft = null; stow(); page = 'home'; news = _t('✓ 测试店已经设好，可以去踢了。'); G.cue('loot'); return draw(); }
      const d = S(), same = d.set && JSON.stringify([d.set.c, d.set.t]) === JSON.stringify([kit.c, kit.t]);
      if (!same) { if (d.set) d.past = [...d.past, d.set].slice(-KEPT); d.set = { v: Math.max(Date.now(), (d.set?.v || 0) + 1), ...structuredCopy(kit) }; }
      d.draft = null; keep(); busy = true; keys();
      try { await hang(); news = _t('✓ 守门已经设好，其他店长可以来踢馆了。'); G.cue('loot'); } catch (e) { news = trouble(e); }
      busy = false; if (page === 'keep') { page = 'home'; draw(); }
    }
    const trouble = e => shut(e) ? _t('踢馆暂时没有开放，请稍后再试。') : _t('网络不太顺，请稍后再试。');

    // ---- The challenge
    async function choose(uid, origin) {
      from = origin; target = null; news = ''; page = 'target'; show(); draw(); global.RIFT_DUEL_STAGE?.load();
      try {
        const [card, sign, gate, pass] = await Promise.all([shop(uid), api().sign(uid), api().gate(uid), api().pass()]);
        if (page !== 'target') return;
        tries = pass;
        if (!card || !sign) { news = _t('这家店现在不接受踢馆。'); page = 'home'; from = ''; if (!list) load(); return draw(); }
        target = { uid, name: card.name, rep: card.rep, look: card.bossSprite, frame: card.badge?.frame, v: sign.v, full: full(gate) };
        const can = stakes(G.state.rep, target.rep); stake = can.includes(stake) ? stake : can[Math.min(1, can.length - 1)] || 0;
      } catch (e) { news = trouble(e); page = 'home'; from = ''; }
      draw();
    }
    function chooseTest() { from = ''; news = ''; target = { uid: '', name: _t('GM 测试店'), rep: G.state.rep, look: (who().look + 1 + Math.floor(Math.random() * 15)) % 16, test: true }; stake = R.stakes[1]; page = 'target'; draw(); global.RIFT_DUEL_STAGE?.load(); }
    const offer = () => target.test ? R.stakes : stakes(G.state.rep, target.rep);
    function drawTarget() {
      el('socialTitle').textContent = _t('🔪 踢馆'); el('socialTabs').innerHTML = '';
      if (!target) { el('socialBody').innerHTML = `<div class="social-empty">${_t('正在打听这家店…')}</div>`; el('socialFoot').innerHTML = ''; return; }
      const can = offer(), why = target.test ? '' : !S().set ? _t('先设好自己的守门，才能去踢馆。') : !left() ? _t`今天的 ${R.perDay} 次用完了，明天再来。` : !leftAt(target.uid) ? _t`今天已经踢过这家店 ${R.perDiner} 次了。` : target.full ? _t('这家店今天被踢够了，明天再来。') : !can.length ? _t`双方的名声都要在 ${R.stakes[0] + D.FAME.floor} 以上。` : '';
      el('socialBody').innerHTML = `<div class="friend-card">${H.face(target.look, target.frame, 54)}<div class="friend-who"><b>${raw(target.name)}</b><small>${FAMOUS}${D.money(target.rep)}</small></div></div>
        <div class="social-sub">${_t('押多少名声？')}</div><div class="duel-stakes">${R.stakes.map(v => `<button data-dstake="${v}" aria-pressed="${v === stake}" ${can.includes(v) ? '' : 'disabled'}>${FAMOUS}<b>${v}</b></button>`).join('')}</div>
        <div class="social-note">${_t('输的一方把押的名声送给对方，平分算对方守住。')}</div>
        <div class="social-note">${target.test ? _t('测试赛：不限次数，名声不会真的变。') : _t`今天还能踢 ${left()} / ${R.perDay} 次，这家店还能踢 ${Math.min(left(), leftAt(target.uid))} 次。`}</div>${why ? `<div class="duel-note">${why}</div>` : ''}`;
      el('socialFoot').innerHTML = `<div class="duel-keys"><button class="pill-btn" id="duelLeave">${_t('返回')}</button>${S().set || target.test ? `<button class="pill-btn ok" id="duelGo" ${why ? 'disabled' : ''}>${_t('去设 3 刀 3 躲')}</button>` : `<button class="pill-btn ok" id="duelKeep">${_t('去设守门')}</button>`}</div>`;
      el('duelLeave').onclick = back;
      if (el('duelGo')) el('duelGo').onclick = () => { G.cue('tap'); edit('fight'); };
      if (el('duelKeep')) el('duelKeep').onclick = () => { G.cue('tap'); from = ''; edit('keep'); };
      all('[data-dstake]', d => { stake = +d.dstake; G.cue('tap'); draw(); });
    }
    async function fight() {
      if (busy || !offer().includes(stake)) return;
      if (target.test) {
        const mine = readMoves(JSON.stringify([...kit.c, ...kit.t])), theirs = drawnOf(testDoor().set, Date.now());
        film = { mine, theirs, end: judge(mine, theirs), moved: 0, foe: target, stake }; page = 'film'; show(); play(); return;
      }
      if (!G.synced) { G.toast(_t('进度还在同步，请等一下再开始')); return; }
      busy = true; keys(); const st = G.state, foe = target;
      let end = null, wrong = '';
      try {
        await hang(); await settleOwn();
        const w = who();
        await api().challenge(foe.uid, { from: w.uid, fromName: w.name, fromCode: w.code, look: w.look, frame: w.frame, stake, v: foe.v, set: JSON.stringify([...kit.c, ...kit.t]) }, dayOf(Date.now()));
      } catch (e) { wrong = shut(e) ? _t('没有踢成：对方刚换了守门，或今天的次数用完了。') : trouble(e); }
      // The server may have taken it even when its answer got lost, so its own note decides.
      try { end = await settleOwn(); } catch (e) { wrong ||= _t('踢馆已经送出，结果会放进信箱。'); }
      busy = false; if (G.state !== st) return;
      if (end) { film = { ...end, foe, stake: Math.abs(end.moved) }; page = 'film'; show(); play(); return; }
      news = wrong || _t('对方刚换了守门，这一场不算。'); page = 'home'; from = ''; load(); draw();
    }

    // ---- The show (duel-stage.js), then the card. It is shown once, and the only time the keeper's moves can be seen.
    async function play() {
      const f = film, w = who(); draw();
      const whole = !global.RIFT_DUEL_STAGE || await global.RIFT_DUEL_STAGE.play({ film: f, me: { name: w.name, look: w.look }, G, H, raw, ending: G.ending, card: cardHtml(), calm: G.still });
      if (film !== f || !whole) return;
      f.over = true; f.mine = f.theirs = null; if (global.RIFT_DUEL_STAGE) { G.cue('tap'); back(); } else card();
    }
    // The card of a fight (adventure.js), for two: who, the totals, the three rounds, the fame. The stage shows it; without a stage it stands in the window.
    function cardHtml() {
      const { end, moved, foe, stake } = film, won = end.won === 'challenger', me = who(), top = Math.max(1, ...end.steps.flat()), gain = foe.test ? end.even ? 0 : won ? stake : -stake : moved, sign = n => (n > 0 ? '+' : '−') + Math.abs(n);
      const side = (cls, look, frame, name, n) => `<div class="${cls}">${H.face(look, frame, 58)}<small>${name}</small><strong>${n}</strong></div>`;
      const row = ([x, y], i) => `<div class="duel-line"><em class="${x > y ? 'on' : ''}">${x}</em><i style="--w:${x / top}"></i><span>${_t`第 ${i + 1} 回合`}</span><i class="foe" style="--w:${y / top}"></i><em class="${y > x ? 'on' : ''}">${y}</em></div>`;
      return `<div class="adv-card settle event-card-end duel-end ${won ? 'win-card' : 'lose-card'}"><div class="outcome-banner ${won ? 'win' : 'lose'}">${won ? _t('🏆 踢馆成功') : _t('💀 踢馆失败')}</div><b>${end.even ? _t('平分，对方守住了') : won ? _t('这家店服了你的刀工') : _t('对方的刀更准')}</b>
        <div class="adv-text"><div class="duel-vs">${side('me', me.look, me.frame, _t('你'), end.a)}<span>VS</span>${side('foe', foe.look, foe.frame, raw(foe.name), end.b)}</div><div class="duel-lines">${end.steps.map(row).join('')}</div>
        <div class="duel-fame ${gain > 0 ? 'up' : gain ? 'down' : ''}">${FAMOUS}<span>${foe.test ? _t('正式对局的名声') : _t('名声')}</span><strong>${gain ? sign(gain) : _t('不变')}</strong></div>${foe.test ? `<div class="duel-test">${_t('这是测试赛，名声没有真的变。')}</div>` : ''}</div>
        <div class="exp-actions"><button class="pill-btn amber" id="duelLeave">${_t('完成')}</button></div></div>`;
    }
    function card() {
      el('socialTitle').textContent = _t('🔪 踢馆结果'); el('socialTabs').innerHTML = el('socialFoot').innerHTML = '';
      el('socialBody').innerHTML = cardHtml(); el('duelLeave').onclick = back;
    }
    // ---- The first page: own door, own tries, and diners that take challenges.
    async function load() {
      if (!user() || !api()) return;
      try {
        const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', start = Array.from({ length: 8 }, () => letters[Math.floor(Math.random() * 32)]).join('');
        const near = friends().map(f => f.uid).slice(0, 30), [pass, some, known] = await Promise.all([api().pass(), api().some(start, R.shown + 1), near.length ? api().signs(near) : []]), seen = new Set([user().uid]);
        tries = pass; list = [...known.map(x => ({ ...x, friend: true })), ...some].filter(x => x?.uid && !seen.has(x.uid) && seen.add(x.uid)).slice(0, R.shown + known.length);
        list.forEach(x => _t.own?.(String(x.name || '').slice(0, 20)));
      } catch (e) { list = []; news = trouble(e); }
      if (page === 'home') draw();
    }
    function drawHome() {
      const d = S(), t = G.gm ? testDoor() : null;
      el('socialTitle').textContent = _t('🔪 踢馆'); el('socialTabs').innerHTML = ''; el('socialFoot').innerHTML = '';
      const line = x => `<div class="friend-card">${H.face(x.look, H.readBadge({ frame: x.frame }).frame, 46)}<div class="friend-who"><b>${raw(String(x.name || '').slice(0, 20) || _t('无名店长'))}</b><small>${x.friend ? _t('好友') : 'ID ' + raw(String(x.code || '').slice(0, 8))}</small></div><button class="pill-btn ok" data-dfoe="${esc(x.uid)}">${_t('踢馆')}</button></div>`;
      el('socialBody').innerHTML = `${news ? `<div class="duel-note">${news}</div>` : ''}<div class="social-note">${_t('比刀工：互切三次豆腐，切得越接近对半分越高。总分高的赢走押上的名声。')}</div>
        <div class="friend-card"><div class="friend-who"><b>${_t('我的守门')}</b><small>${d.draft ? _t('还没设完') : d.set ? _t('已设好 9 刀 9 躲，每步随机出一个') : _t('还没设。设好 9 刀 9 躲，才能去踢馆，也才会被踢。')}</small></div><button class="pill-btn ${d.set ? '' : 'ok'}" id="duelSet">${d.set && !d.draft ? _t('修改') : _t('去设置')}</button></div>
        ${t ? `<div class="friend-card"><div class="friend-who"><b>${_t('🧪 GM 测试店')}</b><small>${t.draft ? _t('还没设完') : t.set ? _t('只在这台设备，不限次数，名声不变') : _t('先替它摆好 9 刀 9 躲，再去踢它')}</small></div><button class="pill-btn ${t.set ? '' : 'ok'}" id="duelTestSet">${t.set && !t.draft ? _t('修改') : _t('去设置')}</button>${t.set ? `<button class="pill-btn ok" id="duelTest">${_t('踢馆')}</button>` : ''}</div>` : ''}
        <div class="social-sub event-sub"><span>${_t('可以踢的店')}</span><span>${_t`今天还能踢 ${left()} / ${R.perDay} 次`}</span></div>
        ${!list ? `<div class="social-empty">${_t('正在街上打听…')}</div>` : list.map(line).join('') || `<div class="social-empty">${_t('还没有店长设好守门。你可以先设，再请好友来踢。')}</div>`}${list?.length ? `<button class="pill-btn" id="duelMore">${_t('换一批')}</button>` : ''}`;
      el('duelSet').onclick = () => { news = ''; G.cue('tap'); edit('keep'); };
      if (t) el('duelTestSet').onclick = () => { news = ''; G.cue('tap'); edit('test'); };
      if (t?.set) el('duelTest').onclick = () => { G.cue('tap'); chooseTest(); };
      if (el('duelMore')) el('duelMore').onclick = () => { news = ''; list = null; G.cue('tap'); draw(); load(); };
      all('[data-dfoe]', x => { G.cue('tap'); choose(x.dfoe, ''); });
    }
    function draw() { if (el('socialTabs').dataset?.page !== 'duel') return; if (page === 'home') drawHome(); else if (page === 'target') drawTarget(); else if (page !== 'film') drawEdit(); else if (film?.over) card(); else for (const id of ['socialTabs', 'socialBody', 'socialFoot']) el(id).innerHTML = ''; }
    // One step back. False: nothing left to go back to, the window closes. A diner opened this from its own bar gets the player back.
    function back() {
      if (busy) return true;
      if (page === 'film') { if (global.RIFT_DUEL_STAGE?.on) { global.RIFT_DUEL_STAGE.skip(); return true; } film = null; page = 'home'; if (from) { from = ''; leave(); return true; } news = ''; draw(); load(); return true; }
      if (page === 'home') return false;
      if (page === 'fight') page = 'target'; else if (page === 'target' && from) { page = 'home'; from = ''; leave(); return true; } else page = 'home';
      G.cue('tap'); draw(); if (page === 'home' && !list) load(); return true;
    }
    return {
      open() { page = 'home'; from = ''; news = ''; film = null; list = null; show(); draw(); load(); rest(); }, choose, draw, back, rest,
      // The window was closed or shows another page.
      gone() { film = null; global.RIFT_DUEL_STAGE?.close(); if (!busy) { page = 'home'; from = ''; } },
      _test: { settleOwn, settleTheirs, hang, load, edit, place, store, fight, pick, get page() { return page; }, get kit() { return kit; }, set kit(v) { kit = v; }, set hold(v) { hold = v; }, get film() { return film; }, get target() { return target; }, set target(v) { target = v; }, set stake(v) { stake = v; }, set page(v) { page = v; } }
    };
  }

  global.RIFT_DUEL = { STEPS, EACH, fit, readCut, readTofu, readSet, ready, slice, points, judge, drawn, drawnOf, crossed, rim, dayOf, mostStake, stakes, normalize, of, netToday, chance, corners, arcOf, create };
})(typeof window !== 'undefined' ? window : globalThis);
