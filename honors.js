var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Avatar frames and medals: what they ask for, what the player has, and how they are drawn. No screen of its own:
// app.js keeps the record, social.js shows the card. They open at diner level 4 and never change any number of the game.
(function (global) {
  'use strict';
  const D = global.RIFT_DATA, A = global.RIFT_ADVENTURE;
  const PACE = .72;           // the share of the par time that already earns full speed points in rateBattle (adventure.js)
  const FAN_MAX = 2000, SHOWN = 3, CROWN = 604800000;      // CROWN: how long the frame of the week's first place may be worn
  const bossTime = key => { const b = A.BOSSES.find(x => x.key === key); return Math.round(b.grades[2].par * PACE); };   // at hard
  const boss = (key, name) => ({ id: key, tier: 'silver', frame: key, name, low: true, need: bossTime(key), now: f => f.best[key] || 0,
    how: _t`${bossTime(key)} 秒内击败困难难度的${A.BOSSES.find(x => x.key === key).name}` });
  // The first win at hard (grade 2) and at hell (grade 3) of one boss: a title (the name), a medal and a frame. A win at hell counts for hard too.
  const firstWin = (key, grade, name) => { const id = key + (grade === 2 ? '_h' : '_x'); return { id, tier: grade === 2 ? 'silver' : 'gold', frame: id, name, need: 1, now: f => A.bossBeaten(f.won, key, grade) ? 1 : 0,
    how: _t`第一次打赢${A.GRADES[grade].name}难度的${A.BOSSES.find(b => b.key === key).name}` }; };
  const codex = (pct, tier, name, frame) => ({ id: 'codex' + pct, tier, frame: frame && 'codex' + pct, name, need: f => Math.ceil(f.total * pct / 100), now: f => f.codex, how: _t`图鉴收集到 ${pct}%` });
  // Diner levels on the way (a medal only, no frame). The level counts as it is now, so a save that has it already can claim it at once.
  const grown = (lv, tier, name) => ({ id: 'level' + lv, tier, name, need: lv, now: f => f.level, how: _t`餐厅扩建到 ${lv} 级` });
  const wan = n => n.toLocaleString('en-US');
  const fame = (id, need, tier, name, frame) => ({ id, tier, frame: frame && id, name, need, now: f => f.rep, how: _t`名声达到 ${wan(need)}` });
  const fans = (id, need, tier, name, frame) => ({ id, tier, frame: frame && id, name, need, now: f => f.fans, how: _t`有 ${need} 位不同的玩家来点过餐` });
  // Weekly event marks are claimed on the event's own page (events.js), again every time they are reached.
  const rave = (id, tier, name, goal, frame) => ({ id, tier, frame: frame && id, name, event: true, need: 1, now: f => f.times[id] || 0, how: _t`每周活动「首领狂想」：${goal}` });
  // Order: as shown. need and now: a number, or worked out from the facts below. low: less is better, 0 means not done yet.
  const MARKS = [
    { id: 'story', tier: 'gold', frame: 'story', name: _t('店成之日'), need: 1, now: f => +f.story, how: _t('完成餐厅的最后一次扩建') },
    grown(10, 'bronze', _t('四分之一')), grown(17, 'silver', _t('过半')), grown(23, 'gold', _t('只差三排')),
    codex(50, 'bronze', _t('半部图鉴'), true), codex(75, 'silver', _t('博闻强识')), codex(90, 'gold', _t('只差几页')), codex(100, 'gold', _t('全部图鉴'), true),
    fame('fame1', 20000, 'silver', _t('名声在外')), fame('fame2', 60000, 'gold', _t('名声远播'), true),
    boss('boss', _t('巨像克星')), boss('boss2', _t('章皇克星')), boss('boss3', _t('魔花克星')), boss('boss4', _t('兽王克星')), boss('boss5', _t('魔坛克星')),
    { id: 'bosses', frame: 'bosses', name: _t('五首领'), need: 5, now: f => A.BOSSES.filter(b => f.best[b.key] && f.best[b.key] <= bossTime(b.key)).length, how: _t('五位首领困难难度的时间全部达标') },
    firstWin('boss', 2, _t('破甲者')), firstWin('boss', 3, _t('熔炉之主')), firstWin('boss2', 2, _t('退潮者')), firstWin('boss2', 3, _t('深渊食客')), firstWin('boss3', 2, _t('识花人')), firstWin('boss3', 3, _t('裂隙园丁')),
    firstWin('boss4', 2, _t('猎牙人')), firstWin('boss4', 3, _t('驯兽能手')), firstWin('boss5', 2, _t('辨味人')), firstWin('boss5', 3, _t('五味宗师')),
    fans('fans1', 5, 'silver', _t('小有人气')), fans('fans2', 20, 'gold', _t('门庭若市'), true),
    rave('rave1', 'bronze', _t('狂想·铜'), _t('总伤害达到铜档')), rave('rave2', 'silver', _t('狂想·银'), _t('总伤害达到银档')), rave('rave3', 'gold', _t('狂想·金'), _t('总伤害达到金档'), true), rave('rave4', 'gold', _t('狂想·极限'), _t('总伤害达到极限档'), true),
    { id: 'champ', frame: 'champ', name: _t('本周冠军'), event: true, need: 1, now: f => f.times.champ || 0, how: _t('每周活动「首领狂想」：拿到第 1 名，可以戴一周') }
  ];
  const byId = Object.fromEntries(MARKS.map(m => [m.id, m]));
  const medals = MARKS.filter(m => m.tier), frames = MARKS.filter(m => m.frame);

  // gm: GM gifts were taken, off: the player does not want to be seen; both keep the save off the boards (boards.js), nothing else.
  // ---- The record in the save: got { mark: when }, frame worn, medals shown, best boss times since it opened, highest fame.
  const plain = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const ids = l => (Array.isArray(l) ? l : []).filter((id, i, a) => Object.hasOwn(byId, id) && byId[id].event && a.indexOf(id) === i);
  // The week under way: best and sent in damage (scale 2, before that in seconds), tries used on that day, marks claimed.
  const week = e => { e = plain(e); const n = k => Number.isFinite(e[k]) && e[k] > 0 ? e[k] : 0; return { week: n('week'), scale: n('scale'), best: n('best'), sent: n('sent'), day: n('day'), used: n('used'), pay: n('pay'), got: ids(e.got) }; };
  // What the finished weeks paid and has not been fetched: { week, mark } for the best mark reached (0 to 3), { week, place } for a place (1 to 10). pay: gold for one hour.
  // { week, board: true }: the prize for being on the board of a fun week, the same for every place.
  const prizeIn = l => (Array.isArray(l) ? l : []).filter(p => p && Number.isInteger(p.week) && p.week > 0 && (Number.isInteger(p.mark) ? p.mark >= 0 && p.mark < 4 : p.board === true || Number.isInteger(p.place) && p.place >= 1 && p.place <= 10))
    .map(p => Number.isInteger(p.mark) ? { week: p.week, mark: p.mark, pay: Number.isFinite(p.pay) && p.pay > 0 ? p.pay : 0 } : p.board === true ? { week: p.week, board: true } : { week: p.week, place: p.place }).slice(-20);
  // The record of the fun week (fun.js): week, counted plays, best score and what was sent, the week paid, first wins. fun.js loads after this file; the save is read when the game runs.
  const funIn = f => global.RIFT_FUN ? global.RIFT_FUN.normalize(f) : { week: 0, plays: 0, best: 0, sent: 0, paid: 0, won: {}, say: '' };
  // What the player takes to the event: four slots with a trigger and a skill each, none twice, and the third ring.
  const kitIn = l => { l = (Array.isArray(l) ? l : []).filter(k => k && Object.hasOwn(A.TRIGGERS, k.on) && Object.hasOwn(A.SKILLS, k.id)).map(k => ({ on: k.on, id: k.id })); return l.length === 4 && new Set(l.map(k => k.on)).size === 4 && new Set(l.map(k => k.id)).size === 4 ? l : null; };
  // Boss times are those at hard since v13.41, on new rings, so older times start again. A medal reached under the rules of its day
  // is given first: up to v13.39 life grew with the licence (fixed: missing), in v13.40 there was one grade (fixed: true).
  const OLD_TIMES = { boss: 97, boss2: 117, boss3: 136 }, ONE_GRADE = { boss: 50, boss2: 61, boss3: 79 };
  function settle(best, got, times) {
    for (const [key, sec] of Object.entries(times)) { if (best[key] && best[key] <= sec) got[key] = got[key] || Date.now(); }
    if (Object.entries(times).every(([key, sec]) => best[key] && best[key] <= sec)) got.bosses = got.bosses || Date.now();
    for (const key of Object.keys(best)) delete best[key];
  }
  function normalize(h) {
    h = plain(h);
    const nums = (o, ok) => Object.fromEntries(Object.entries(plain(o)).filter(([k, v]) => ok(k) && Number.isFinite(v) && v > 0));
    const got = nums(h.got, k => Object.hasOwn(byId, k)), best = nums(h.best, k => A.BOSSES.some(b => b.key === k));
    if (h.fixed !== 2) settle(best, got, h.fixed ? ONE_GRADE : OLD_TIMES);
    return { open: !!h.open, told: !!h.told, gm: !!h.gm, off: !!h.off, rep: Number.isFinite(h.rep) ? Math.max(0, h.rep) : 0, got, fixed: 2, best, times: nums(h.times, k => byId[k]?.event), event: week(h.event), past: plain(h.past).week > 0 ? { week: +h.past.week, asked: !!h.past.asked, low: !!h.past.low } : null,
      prizes: prizeIn(h.prizes), before: Object.hasOwn(byId, h.before) ? h.before : '', fun: funIn(h.fun),
      kit: kitIn(h.kit), ring: A.BOSSES.some(b => b.play === h.ring) ? h.ring : '', owed: (Array.isArray(h.owed) ? h.owed : []).filter(id => byId[id]?.event).slice(0, 12), given: ids(h.given), engraved: (Array.isArray(h.engraved) ? h.engraved : []).filter(x => x && Number.isInteger(x.week) && [1, 2, 3].includes(x.place)).slice(-30),
      frame: got[h.frame] && byId[h.frame].frame ? h.frame : '', show: (Array.isArray(h.show) ? h.show : []).filter((id, i, l) => got[id] && byId[id].tier && l.indexOf(id) === i).slice(0, SHOWN) };
  }
  const of = st => st.honors && st.honors.got ? st.honors : (st.honors = normalize(st.honors));
  // Called with every save, so fame that falls again still counts.
  function note(st) {
    const h = of(st);
    isOpen(st);
    if (st.rep > h.rep) h.rep = st.rep;
    if (h.got.champ && Date.now() - h.got.champ >= CROWN) { delete h.got.champ; if (h.frame === 'champ') h.frame = h.got[h.before] ? h.before : ''; }
  }
  // First place of a week: its frame is put on for a week, then the old one comes back.
  function crown(st) {
    const h = of(st);
    if (h.frame !== 'champ') h.before = h.frame;
    h.got.champ = Date.now(); h.times.champ = (h.times.champ || 0) + 1; h.frame = 'champ';
  }
  // Boards and claims open at the diner level D.FEATURE_LEVEL.rank (a save from before the levels had everything open: `open.all`), and stay open.
  function isOpen(st) {
    const h = of(st);
    if (!h.open && (st.open?.all === true || (st.floor || 0) + 1 >= (D.featureLevel?.(st, 'rank') || 4))) h.open = true;
    return h.open;
  }
  function bossWon(st, key, sec) {
    note(st);
    const h = of(st);
    if (h.open && sec > 0 && !(h.best[key] <= sec)) h.best[key] = sec;
  }
  function addFan(st, code) {
    const s = st.social; if (!s || !code) return;
    if (!Array.isArray(s.fans)) s.fans = [];
    if (!s.fans.includes(code) && s.fans.length < FAN_MAX) s.fans.push(code);
  }
  const facts = (st, book) => { const h = of(st); return { story: st.floor >= D.FLOORS.length - 1, level: (st.floor || 0) + 1, codex: book.got, total: book.total, rep: Math.max(h.rep, st.rep || 0), best: h.best, won: st.bestTimes || {}, fans: st.social?.fans?.length || 0, times: h.times }; };
  function look(st, book) {
    const f = facts(st, book), h = of(st);
    return MARKS.map(m => {
      const need = typeof m.need === 'function' ? m.need(f) : m.need, now = m.now(f), met = m.low ? now > 0 && now <= need : now >= need;
      return { ...m, need, now, got: !!h.got[m.id], ready: h.open && met && !m.event && !h.got[m.id], share: met ? 1 : m.low ? (now ? need / now : 0) : now / need };
    });
  }
  // The first frame is put on and the first medals are shown at once; later ones wait for the player.
  function claim(st, id, book) {
    const m = look(st, book).find(x => x.id === id), h = of(st);
    if (!m?.ready) return null;
    h.got[id] = Date.now();
    if (m.frame && !h.frame) h.frame = id;
    if (m.tier && h.show.length < SHOWN) h.show.push(id);
    return m;
  }
  function wear(st, id) { const h = of(st); if (!id || (h.got[id] && byId[id]?.frame)) h.frame = id || ''; }
  function show(st, id) {
    const h = of(st);
    if (h.show.includes(id)) h.show = h.show.filter(x => x !== id);
    else if (h.got[id] && byId[id]?.tier) h.show = [...h.show, id].slice(-SHOWN);
  }
  // What other players see. Their copy is read back with the same care as everything else from the server.
  const badge = st => { const h = of(st); return { frame: h.frame, medals: h.show }; };
  const readBadge = b => ({ frame: Object.hasOwn(byId, b?.frame) && byId[b.frame].frame ? b.frame : '', medals: (Array.isArray(b?.medals) ? b.medals : []).filter((id, i, l) => Object.hasOwn(byId, id) && byId[id].tier && l.indexOf(id) === i).slice(0, SHOWN) });

  // ---- Drawing. A frame is a ring with one ornament repeated around it: [ring, edge, ornament, how many, its colour].
  // ---- Drawing. Both come from painted sheets, one cell per mark in the order of `frames` and `medals`:
  // art/frames.webp (6 x 4, the hole of each frame is 55% of the cell) and art/medals.webp (8 x 4, cells 128 x 151).
  const FRAME_AT = Object.fromEntries(frames.map((m, i) => [m.frame, i])), MEDAL_AT = Object.fromEntries(medals.map((m, i) => [m.id, i]));
  const RING = '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="41" fill="none" stroke="#3a2a2c" stroke-width="12"/><circle cx="50" cy="50" r="41" fill="none" stroke="#8a7263" stroke-width="6.5"/></svg>';   // no frame worn
  function face(sprite, frame, size = 44) {
    const no = Number.isInteger(sprite) && sprite >= 0 && sprite < 16 ? sprite : 8, at = Object.hasOwn(FRAME_AT, frame) ? FRAME_AT[frame] : -1;
    return `<span class="face" aria-hidden="true" style="--s:${size}px;--c:${no % 8};--r:${no < 8 ? 0 : 2}"><i></i>${at < 0 ? RING : `<span class="frame-pic" style="--x:${at % 6};--y:${Math.floor(at / 6)}"></span>`}</span>`;
  }
  function medal(id, size = 34) {
    const m = byId[id], at = MEDAL_AT[id];
    return `<span class="medal" title="${m.name}" style="--s:${size}px"><span class="medal-pic" style="--x:${at % 8};--y:${Math.floor(at / 8)}"></span></span>`;
  }

  // The frame alone, where a prize is named and no face stands in it. '' for a mark without a frame.
  function frameIcon(id, size = 34) {
    const at = frames.findIndex(m => m.id === id);
    return at < 0 ? '' : `<span class="face frame-only" aria-hidden="true" style="--s:${size}px"><span class="frame-pic" style="--x:${at % 6};--y:${Math.floor(at / 6)}"></span></span>`;
  }
  // The pictures of a mark: its medal and its frame, whichever it has.
  const prize = (id, size = 30) => (byId[id]?.tier ? medal(id, size) : '') + frameIcon(id, size);

  global.RIFT_HONORS = { MARKS, medals, frames, SHOWN, bossTime, normalize, of, note, crown, isOpen, bossWon, addFan, look, claim, wear, show, badge, readBadge, face, medal, frameIcon, prize };
})(typeof window !== 'undefined' ? window : globalThis);
