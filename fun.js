var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// The fun week (娱乐周): once a month the weekly event gives way to a crazy boss. 15 seconds, hit him 3 times, nearly impossible.
// It is pure fun: unlimited tries, and whoever plays often enough gets the top weekly prize, won or lost. The board ranks by an absurd rule.
// This file holds the data, the rules and the pure functions. events.js keeps the record and draws the page, the ring is in src/app.
(function (global) {
  'use strict';
  const WEEK = 604800000, DAY = 86400000, EAST = 8 * 3600000;
  // The week turns on Saturday 12:00 UTC+8 (Vinz; until v14.15 it was Monday 00:00). TURN is the first such noon of 1970. The numbers did not move: week n only starts
  // 36 hours earlier than it did, so both counts agree from Monday 00:00 to Saturday 12:00. events.js reads this one; firestore.rules counts the same.
  const TURN = 2.5 * DAY - EAST, weekOf = ms => Math.floor((ms - TURN) / WEEK), startOf = week => week * WEEK + TURN;
  const SINCE = weekOf(Date.UTC(2027, 0, 2, 12) - EAST);                        // the first fun week: from Saturday 2027-01-02 12:00 UTC+8. Earlier weeks never.
  // A speed is in degrees a second, a time in seconds, span in degrees. Bosses take turns, one for each fun week since the first.
  // plays: counted runs for the top prize: as many as a skilled player needs for one win (Vinz). The 7 came from a sheet that let the expert foresee half of each change of speed (15.5 %). tools/fun-sim.cjs without that: 8 to 14 % of the runs, so 7 to 12 runs for one win.
  // rush: how long he holds his breath; slow: how slowly the pointer goes while he breathes, breath: for how long; ramp: seconds to speed up or slow down.
  const BOSSES = [
    { id: 'puffer', name: _t('憋气河豚'), icon: ['fun', 0], need: 3, plays: 7, limit: 15, span: 8, lock: 1, top: 1800, ramp: .12, slow: [60, 160], breath: [.5, 1.1], rush: [.5, 1.6],
      card: 1,         // the cell of his bookmark in art/excuse-cards.webp (cell 0 is the back). The next bosses add cells to the right
      // What the vain fish says in the speech bubble of the fight, one line for each event, a variant picked by chance (say).
      says: { start: [_t('来打我呀，咕噜咕噜'), _t('我这么帅，你舍得打吗？'), _t('憋气比赛？我能憋到明天')], breath: [_t('呼——憋不住了'), _t('呼——就换一口，不算输'), _t('哈——空气真香')],
        miss: [_t('噗，呛到了吧'), _t('哈哈，打偏啦！'), _t('我的鳞片可不是谁都碰得到的')], hit: [_t('哎哟！我的脸！'), _t('别打脸，我靠脸吃饭！'), _t('我这张帅脸啊！')], hit2: [_t('等等，我还没换气！'), _t('喂，这一下不算，我在眨眼！'), _t('说好让我先换气的呢！')] },
      line: _t('可恶，要不是我需要换气…！'), rows: _t('可恶，要不是|我需要换气…！'), gift: 'w_puffer', rule: _t('15 秒打中 3 下就赢。他憋着气，1 秒转 5 圈；只有换气时才慢下来。'), board: _t('最慢打中最后一下的人排第一') }
  ];
  const PRESSES = 3, AHEAD = [60, 300], FOE_COLOR = '#59c7ff';        // PRESSES: at least so many in a run that counts.
  const BASE = 200000, STEP = 20000, MOST = 300000;                             // MOST: what firestore.rules takes

  // Only weeks that start on the first Saturday of a month (UTC+8). Every month has one, so the turn is the count of months since January 2027.
  const isFun = week => Number.isInteger(week) && week >= SINCE && new Date(startOf(week) + EAST).getUTCDate() <= 7;
  const turnOf = week => { const d = new Date(startOf(week) + EAST); return (d.getUTCFullYear() - 2027) * 12 + d.getUTCMonth(); };
  const bossOf = week => isFun(week) ? BOSSES[turnOf(week) % BOSSES.length] : null;

  // The pointer: a maker of speed over time. `rnd` gives numbers from 0 to 1. at(t) is for a rising t (seconds since the fight began).
  // Rush for a time from `rush` at top * (.8 + .2 * sin(9x)), x the seconds into this rush; ramp down from .8 * top to a speed from `slow`;
  // hold it for a time from `breath`; ramp back up to .8 * top; again. The simulated chances of winning rest on exactly this: do not smooth it.
  function tide(boss, rnd = Math.random) {
    const pick = ([a, b]) => a + rnd() * (b - a), top = boss.top, high = .8 * top, lerp = (a, b, p) => a + (b - a) * p;
    const cycle = from => ({ from, rush: pick(boss.rush), slow: pick(boss.slow), hold: pick(boss.breath) });
    const length = c => c.rush + boss.ramp * 2 + c.hold;
    let c = cycle(0);
    return function at(t) {
      while (t >= c.from + length(c)) c = cycle(c.from + length(c));
      let u = Math.max(0, t - c.from);
      if (u < c.rush) return top * (.8 + .2 * Math.sin(9 * u));
      u -= c.rush;
      if (u < boss.ramp) return lerp(high, c.slow, u / boss.ramp);
      u -= boss.ramp;
      if (u < c.hold) return c.slow;
      return lerp(c.slow, high, (u - c.hold) / boss.ramp);
    };
  }
  // What the ring needs to fight him: the boss with its own pointer. `speed` is only there for the places that expect one.
  const foe = (boss, rnd = Math.random) => ({ ...boss, key: 'fun', fun: true, color: FOE_COLOR, arc: boss.span, speed: 1, at: tide(boss, rnd), tip: _t`${boss.limit} 秒内打中 ${boss.need} 下`, goals: [], tags: [], games: [] });

  // ---- The score of the board, one integer: 3 hits rank before 2, and a later last hit ranks first. Ordinary damage stays far below BASE.
  const score = (hits, value) => BASE + hits * STEP + Math.round(value);
  const most = key => Math.max(...BOSSES.map(b => b[key]));
  // { hits, value (ms) }, or null for anything that a run cannot reach. boss: one boss only, else the widest of all.
  function readScore(n, boss) {
    if (!Number.isInteger(n) || n < BASE + STEP) return null;                  // below BASE it is damage of the ordinary event; no hit is no score
    const hits = Math.floor((n - BASE) / STEP), value = n - BASE - hits * STEP;
    return hits <= (boss ? boss.need : most('need')) && value <= (boss ? boss.limit : most('limit')) * 1000 ? { hits, value } : null;
  }
  const text = n => { const r = readScore(n); return r ? _t`${r.hits} 下 · 第 ${(r.value / 1000).toFixed(2)} 秒` : ''; };
  // The line under the player's own place on the board: how much slower than the one above. Only for the same number of hits.
  function chase(up, mine, place) {
    const a = readScore(up), b = readScore(mine);
    return a && b && a.hits === b.hits && a.value > b.value ? _t`再慢 ${((a.value - b.value) / 1000).toFixed(2)} 秒追上第 ${place} 名` : '';
  }
  // The boss's line is shown under every name with a win on the board. Nothing but the score is sent: they own it by winning.
  function excuse(n, now = Date.now()) {
    const boss = bossOf(weekOf(now)), r = boss && readScore(n, boss);
    return r && r.hits >= boss.need ? boss.line : '';
  }
  // A silly sentence for the card at the end of a run, by the number of hits. The third is the boss's own.
  const joke = (hits, boss) => hits >= boss.need ? boss.line : [_t('一下都没打中，他连气都没换。'), _t('打中 1 下，河豚在水里偷笑。'), _t('就差 1 下！他的脸都憋紫了。')][Math.max(0, hits)] || boss.line;

  // ---- The excuses a player owns: honors.fun.won { bossId: when }.
  const linesOf = st => { const won = st?.honors?.fun?.won || {}; return BOSSES.filter(b => Number.isFinite(won[b.id]) && won[b.id] > 0).map(b => ({ id: b.id, name: b.name, line: b.line, card: b.card, when: won[b.id] })); };
  // One line of the boss's speech bubble for an event: 'start', 'breath', 'miss', 'hit', 'hit2'. A variant by chance, never the one before it.
  let lastSaid = '';
  function say(boss, kind, rnd = Math.random) {
    const all = boss?.says?.[kind] || [], from = all.length > 1 ? all.filter(x => x !== lastSaid) : all;
    return lastSaid = from.length ? from[Math.floor(rnd() * from.length)] : '';
  }
  // ---- The bookmark (art/excuse-cards.webp: one row of cells of 300 x 510; cell 0 is the back, a boss's own is `card`). Both the sheet and the pages draw it.
  // The words go on the empty paper field of the front (the fork hangs at the right). The quotation marks stand on the two strips of tape, and every row of `rows` (the line, cut by |) fills the width, so that both edges are straight. l: a line of book() (or null for the back). Options:
  // on: it is on the lips (gold outline, and a label under it); small: the card alone, no print under it; back: the back, with `text` on it;
  // attr: what makes it a key (default data-excuse, the sheet chooses by it); '' makes it a plain box that cannot be pressed. cls: one more class for the box round it.
  // tagKey: the attributes of a small one that opens the large one (openTag in src/app/A5-clock-hud.js).
  const tagKey = l => `data-tag="${l.id}" aria-label="${_t('看大图：')}“${l.line}”"`;
  const CARDS = 1 + Math.max(...BOSSES.map(b => b.card || 0));
  const rowsOf = l => { const rows = BOSSES.find(b => b.id === l.id)?.rows.split('|') || [l.line]; return `<i class="q q-open">“</i><span class="excuse-rows">${rows.map(r => `<span style="--n:${r.length}">${r}</span>`).join(' ')}</span><i class="q q-close">”</i>`; };
  function excuseCard(l, { on = false, small = false, back = false, text = '', attr, cls: more = '' } = {}) {
    const key = attr === undefined ? `data-excuse="${l?.id}"` : attr, tap = !back && key !== '', words = back ? text : rowsOf(l);
    const cls = `excuse-card${on ? ' on' : ''}${small ? ' small' : ''}${back ? ' back' : ''}`, style = `--cell:${back ? 0 : l.card};--cells:${CARDS}`;
    const card = tap ? `<button type="button" class="${cls}" ${key} aria-pressed="${on}" style="${style}"><span class="excuse-words">${words}</span></button>`
      : `<span class="${cls}" style="${style}"${back ? ' aria-hidden="true"' : ''}><span class="excuse-words">${words}</span></span>`;   // a span, not a div: the sheet puts it inside a <p>
    return `<span class="excuse-item${more ? ' ' + more : ''}">${card}${small || back ? '' : `<small class="excuse-by">${l.name}</small><em class="excuse-on">${_t('挂在嘴边')}</em>`}</span>`;
  }
  // The record in the save, read with care (honors.js calls it): the week, counted plays, the best score and what was sent, the week paid, the first wins.
  function normalize(f) {
    f = f && typeof f === 'object' && !Array.isArray(f) ? f : {};
    const n = (k, top) => Number.isInteger(f[k]) && f[k] > 0 ? Math.min(f[k], top) : 0, s = k => readScore(f[k]) ? f[k] : 0, won = {};
    for (const b of BOSSES) if (f.won && typeof f.won === 'object' && Number.isFinite(f.won[b.id]) && f.won[b.id] > 0) won[b.id] = f.won[b.id];
    return { week: n('week', 1e6), plays: n('plays', 9999), best: s('best'), sent: s('sent'), paid: n('paid', 1e6), won, say: typeof f.say === 'string' && Object.hasOwn(won, f.say) ? f.say : '' };
  }
  // The book of excuses. say: the excuse "on the lips" (挂在嘴边), one of those won, else ''. The first one won is put on by itself (events.js, funDone).
  // saying: its words, for the card of a lost fight. book: what the sheet shows, in the order they were won; left: bosses whose line has not been heard (never the line itself).
  const saying = st => { const l = linesOf(st), id = st?.honors?.fun?.say; return l.find(x => x.id === id)?.line || ''; };
  const book = st => { const l = linesOf(st), id = st?.honors?.fun?.say; return { lines: l.sort((a, b) => a.when - b.when).map(x => ({ ...x, on: x.id === id })), left: BOSSES.length - l.length }; };
  // The id of the excuse on the lips, for the public card: the one chosen, else the first one won; '' when none is owned (the same one the own page hangs up).
  const lips = st => { const l = linesOf(st).sort((a, b) => a.when - b.when), id = st?.honors?.fun?.say; return l.some(x => x.id === id) ? id : l[0]?.id || ''; };
  // What excuseCard needs for an id read from somebody else's card or a friend: a plain lookup among our own bosses, never the words that came with it. null for anything else.
  const lineOf = id => { const b = typeof id === 'string' ? BOSSES.find(x => x.id === id) : null; return b ? { id: b.id, line: b.line, name: b.name, card: b.card } : null; };
  // Whether the week of that boss may already have come (a day of slack for a clock that is off): a card cannot show an excuse that nobody can have won yet.
  const came = (id, now = Date.now()) => { const i = BOSSES.findIndex(b => b.id === id); for (let w = SINCE, last = weekOf(now + DAY); i >= 0 && w <= last; w++) if (isFun(w) && turnOf(w) % BOSSES.length === i) return true; return false; };
  function choose(st, id) {
    const f = st?.honors?.fun;
    if (!f || !linesOf(st).some(x => x.id === id)) return false;
    f.say = id; return true;
  }

  // A version before v14.16 that opens this save (a second device, not updated yet) drops what it does not know: honors.fun, the board prize of a fun week and a decoration of the
  // fun week on the wall. keep() lays a copy beside them, outside honors, where such a version leaves it alone; back() takes it when the record is gone, never otherwise.
  const keep = st => { const h = st.honors; if (h?.fun) st.funKept = { fun: h.fun, board: (h.prizes || []).filter(p => p.board) }; };
  function back(st) {
    const h = st.honors, kept = st.funKept;
    if (!h || typeof h !== 'object' || h.fun || !kept?.fun) return false;
    h.fun = kept.fun;
    if (Array.isArray(kept.board)) h.prizes = [...(Array.isArray(h.prizes) ? h.prizes : []), ...kept.board];
    const w = st.walls;
    if (w && typeof w === 'object') for (const b of BOSSES) if (b.gift && h.fun.won?.[b.id] && !(w.inv?.[b.gift] > 0) && !(Array.isArray(w.items) && w.items.some(n => n?.id === b.gift))) (w.inv ||= {})[b.gift] = 1;
    return true;
  }
  global.RIFT_FUN = { keep, back, BOSSES, PRESSES, AHEAD, BASE, STEP, MOST, SINCE, weekOf, startOf, isFun, bossOf, tide, foe, score, readScore, text, chase, excuse, joke, linesOf, normalize, saying, book, choose, say, excuseCard, lips, lineOf, came, tagKey };
})(typeof window !== 'undefined' ? window : globalThis);
