var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Weekly events. The week is worked out from the date, so nobody has to start one. This one: the boss frenzy, a boss with
// an odd rule, fought with gear and skills lent for the week, so it does not matter how strong the player's own are.
// The record of the week lives in the save (state.honors.event, see honors.js); medals count how often a mark was reached.
(function (global) {
  'use strict';
  const A = global.RIFT_ADVENTURE, H = global.RIFT_HONORS;
  const WEEK = 604800000, DAY = 86400000, EAST = 8 * 3600000, TRIES = 3;
  const weekOf = ms => Math.floor((ms + EAST - 4 * DAY) / WEEK), dayOf = ms => Math.floor((ms + EAST) / DAY);   // Monday 00:00 UTC+8; firestore.rules counts the same
  const endOf = week => (week + 1) * WEEK + 4 * DAY - EAST, FIRST = weekOf(Date.UTC(2026, 11, 22));              // the first week is number 1
  const GOALS = [{ id: 'rave1', need: Infinity, text: _t('2 分钟内打败它') }, { id: 'rave2', need: 88, text: _t`${88} 秒内打败它` }, { id: 'rave3', need: 75, text: _t`${75} 秒内打败它` }];
  // The event has its own odd rules, so its bosses play the plain ring. LIFE below was worked out for exactly these numbers.
  const CAST = [
    { key: 'boss', speed: 1.8, arc: 68, step: 6, accel: .14, tide: 0, turns: (phase, hits) => phase === 1 || (phase === 2 ? hits % 2 === 0 : Math.random() < .6), gap: () => [92, 162] },
    { key: 'boss2', speed: 1.95, arc: 64, step: 6, accel: .14, tide: .18, turns: (phase, hits) => phase === 1 ? hits % 2 === 0 : Math.random() < .5, gap: () => [92, 162] },
    { key: 'boss3', speed: 2.1, arc: 58, step: 5, accel: .15, tide: 0, turns: (phase, hits) => hits % 3 === 0, gap: hits => hits % 3 ? [80, 96] : [168, 200] }
  ].map(c => { const { name, icon, color, phases, shouts } = A.BOSSES.find(b => b.key === c.key); return { ...c, name, icon, color, phases, shouts }; });
  // power: all damage times this. arc: the arc times this. veil: degrees until the arc fades from sight.
  const RULES = [
    { id: 'flip', name: _t('倒转'), text: _t('每次命中后，指针都会倒转。'), turns: () => true },
    { id: 'glass', name: _t('玻璃心'), text: _t('你只有一颗心，一次失误就输。所有伤害多六成。'), hearts: 1, power: 1.6 },
    { id: 'veil', name: _t('隐身'), text: _t('按中范围一闪就消失，要靠记忆出手。'), veil: 75 },
    { id: 'tiny', name: _t('小靶'), text: _t('按中范围窄了四分之一，所有伤害加倍。'), arc: .75, power: 2 },
    { id: 'surge', name: _t('乱流'), text: _t('指针忽快忽慢，比平时厉害得多。'), tide: .4 }
  ];
  const kit = (name, ...list) => ({ name, skills: list.map(([on, id]) => ({ on, ids: [{ id, rank: 2 }] })) });
  const KITS = [
    kit(_t('火爆套'), ['combo3', 'torch'], ['sharp2', 'fry_drum'], ['side4', 'hands'], ['alt3', 'smoker'], ['charge100', 'quantum']),
    kit(_t('冰电套'), ['combo3', 'freezer'], ['alt3', 'microwave'], ['sharp2', 'cryo'], ['crit2', 'overcharge'], ['charge100', 'armor_break']),
    kit(_t('诡异套'), ['combo3', 'dark_dish'], ['alt3', 'smoker'], ['side4', 'centrifuge'], ['crit2', 'prep'], ['charge100', 'feast'])
  ];
  const GEAR = { weapon: 3, armor: 3 };
  // Life for each boss, rule and kit, from a simulated ordinary player: 45 to 70 seconds, the same as before the attack value came in. The first kit has too few guards for the third boss.
  const LIFE = {
    boss: { flip: [10800, 15800, 5300], glass: [18000, 26500, 8500], veil: [9700, 14400, 5100], tiny: [20700, 31300, 10800], surge: [9100, 12700, 4800] },
    boss2: { flip: [10200, 15900, 5500], glass: [18700, 27500, 8700], veil: [9300, 14500, 5300], tiny: [19400, 30100, 11400], surge: [9100, 13600, 5100] },
    boss3: { flip: [0, 17200, 6200], glass: [0, 30000, 10000], veil: [0, 14800, 5800], tiny: [0, 32100, 12200], surge: [0, 14300, 5400] }
  };
  function eventOf(week) {
    const n = Math.max(0, week), boss = CAST[n % CAST.length], rule = RULES[n % RULES.length], fit = [0, 1, 2].filter(k => LIFE[boss.key][rule.id][k]), k = fit[Math.floor(n / 3) % fit.length];
    return { week, no: week - FIRST + 1, end: endOf(week), boss, rule, kit: KITS[k], life: LIFE[boss.key][rule.id][k], title: _t`${rule.name} · ${boss.name}` };
  }
  // Where the event of this week is found: the number of its boss on the exploring page, and the time left in words.
  const raidOf = () => A.BOSSES.findIndex(b => b.key === eventOf(weekOf(Date.now())).boss.key);
  const leftText = ev => { const hours = Math.max(1, Math.ceil((ev.end - Date.now()) / 3600000)); return hours > 48 ? _t`还剩 ${Math.floor(hours / 24)} 天` : _t`还剩 ${hours} 小时`; };
  // The foe and the fighter of this week, for the ring in app.js.
  function setUp(ev) {
    const r = ev.rule, boss = { ...ev.boss, arc: ev.boss.arc * (r.arc || 1), turns: r.turns || ev.boss.turns, tide: r.tide || ev.boss.tide, veil: r.veil || 0 };
    const b = A.battle(ev.life, ev.kit.skills, GEAR, {});
    if (r.hearts) { b.maxLives = b.lives = r.hearts; b.guard = 0; }
    if (r.power) { const hurt = b.hurt; b.hurt = n => hurt(n * r.power); }
    return { boss, battle: b };
  }

  // ---- The record of this week. A new week settles the old one: marks reached but not claimed are given, nothing is lost.
  function record(st, now = Date.now()) {
    const h = H.of(st), week = weekOf(now), e = h.event;
    if (e.week > week) return e;                             // a clock set back changes nothing
    if (e.week !== week) {
      const old = { ...e };
      const given = old.week ? GOALS.filter(g => reached(old, g) && !old.got.includes(g.id)).map(g => (grant(h, g.id), g.id)) : [];
      if (old.week && old.best) h.past = { week: old.week, asked: !old.sent };
      Object.assign(e, { week, best: 0, sent: 0, day: 0, used: 0, got: [] });
      if (given.length) h.given = [...new Set([...(h.given || []), ...given])];
    }
    return e;
  }
  const reached = (e, g) => e.best > 0 && e.best <= g.need;
  function grant(h, id) {
    h.times[id] = (h.times[id] || 0) + 1;
    if (!h.got[id]) { h.got[id] = Date.now(); if (h.show.length < H.SHOWN) h.show.push(id); if (H.frames.some(m => m.id === id) && !h.frame) h.frame = id; }
  }
  const left = (st, now = Date.now()) => { const e = record(st, now); return e.day === dayOf(now) ? Math.max(0, TRIES - e.used) : TRIES; };
  // A try counts from its start, so leaving in the middle of a bad one does not bring it back.
  function begin(st, now = Date.now()) {
    if (!left(st, now)) return false;
    const e = record(st, now), day = dayOf(now); if (e.day !== day) { e.day = day; e.used = 0; }
    e.used++; return true;
  }
  function finish(st, week, sec) {
    const e = record(st), s = Math.round(sec * 10) / 10;
    if (e.week !== week || !(s > 0) || (e.best && e.best <= s)) return false;
    e.best = s; return true;
  }
  const waiting = st => { if (!H.isOpen(st)) return []; const e = record(st); return GOALS.filter(g => reached(e, g) && !e.got.includes(g.id)).map(g => g.id); };
  function claim(st, id) {
    if (!waiting(st).includes(id)) return false;
    const h = H.of(st); h.event.got.push(id); grant(h, id); return true;
  }

  // ---- The page. ctx comes from social.js; list draws the lines (boards.js).
  function create({ G, user, friends, api, boards, mail, open, close }) {
    const FRESH = 300000, el = id => document.getElementById(id);
    let all = false, lists = {}, failed = false, turn = 0, last = null, playing = false, sending = null;
    const now = () => eventOf(record(G.state).week);
    const pay = sec => _t`${sec.toFixed(1)} 秒`;
    async function send() {
      const st = G.state, e = record(st);
      if (boards.hidden()) { e.sent = 0; return; }
      if (sending || !user() || !api() || !G.synced || !e.best || e.sent === e.best) return sending;
      const { week, best } = e;
      sending = api().eventPut(week, { ...boards.me(), score: best }).then(() => { if (e.week === week) { e.sent = best; lists = {}; G.save(); } }).catch(() => null).finally(() => { sending = null; });
      return sending;
    }
    // Last week's first three get a line engraved. Asked once, after the week is over.
    async function engrave() {
      const h = H.of(G.state), p = h.past;
      if (!p || p.asked || !user() || !api() || !G.synced || boards.hidden()) return;
      p.asked = true;
      try {
        const out = await boards.banned(), uid = user().uid, top = B().order((await api().eventTop(p.week, 10)).map(d => B().read(d, 0)).filter(r => r && !out.has(r.uid)), 'score').slice(0, 3), place = top.findIndex(r => r.uid === uid) + 1;
        if (place) {
          h.engraved = [...(h.engraved || []), { week: p.week, place }].slice(-30);
          mail(_t`🏅 第 ${p.week - FIRST + 1} 周首领狂想第 ${place} 名`, _t('名次已经刻在你的勋章上，在「成就」里可以看到。'));
        }
        G.save();
      } catch { p.asked = false; }
    }
    const B = () => global.RIFT_BOARDS;
    function tell() {
      const h = H.of(G.state); if (!h.given?.length) return;
      mail(_t('🏅 上周活动的勋章已经发给你'), h.given.map(id => H.MARKS.find(m => m.id === id).name).join(_t('、'))); h.given = []; G.save();
    }
    async function load() {
      const my = ++turn, ev = now(), name = all ? 'all' : 'friends';
      try {
        await send();
        if (!lists[name] || lists[name].week !== ev.week || Date.now() - lists[name].when > FRESH) {
          const out = await boards.banned(), docs = all ? await api().eventTop(ev.week, B().TOP) : await api().eventOf(ev.week, [user().uid, ...friends().map(f => f.uid)].slice(0, 90));
          lists[name] = { week: ev.week, when: Date.now(), rows: docs.map(d => B().read(d, 0)).filter(r => r && !out.has(r.uid)) };
        }
        failed = false;
      } catch { failed = true; }
      if (my === turn) draw();
    }
    function rows() {
      const st = G.state, e = record(st), uid = user().uid, list = lists[all ? 'all' : 'friends'].rows, old = list.find(r => r.uid === uid), rest = list.filter(r => r.uid !== uid);
      if (boards.hidden() || !e.best) return B().order(rest, 'score');
      return B().order([...rest, { ...boards.me(), score: e.best, at: { score: old?.score === e.best ? old.at.score : 0 } }], 'score');
    }
    function draw() {
      if (el('socialTabs').dataset?.page !== 'event') return;
      const st = G.state, ev = now(), e = record(st), n = left(st), r = ev.rule, SK = A.SKILLS, wait = waiting(st);
      const { TRIGGERS } = A, kitText = ev.kit.skills.map(k => `<span class="skill-chip"><b>${SK[k.ids[0].id].ico} ${SK[k.ids[0].id].name}</b><small>${TRIGGERS[k.on].name}</small></span>`).join('');
      const goal = (g, i) => { const m = H.MARKS.find(x => x.id === g.id), got = e.got.includes(g.id), ready = wait.includes(g.id);
        return `<div class="mark ${got ? 'got' : ready ? 'ready' : ''}">${H.medal(g.id, 34)}<div class="mark-text"><b>${g.text}</b><small>${[_t('铜勋章'), _t('银勋章'), _t('金勋章和头像框')][i]}${H.of(st).times[g.id] ? _t` · 得过 ${H.of(st).times[g.id]} 次` : ''}</small></div>${got ? '<span class="mark-got">✓</span>' : ready ? `<button class="pill-btn ok" data-eclaim="${m.id}">${_t('领取')}</button>` : e.best && g.need < e.best ? `<span class="mark-now">${_t`差 ${pay(e.best - g.need)}`}</span>` : ''}</div>`; };
      let list = '';
      if (!user()) list = `<div class="social-note">${_t('登录 Google 游戏账户后，可以看本周成绩。')}</div>`;
      else {
        const have = lists[all ? 'all' : 'friends'], chip = (v, name) => `<button class="subtab-btn ${all === !!v ? 'active' : ''}" data-eall="${v}" aria-pressed="${all === !!v}">${name}</button>`;
        const lines = have?.week === ev.week ? rows() : null;
        list = `<div class="subtabs">${chip('', _t('好友'))}${chip('1', _t('全部'))}</div>` + (lines ? lines.map((x, i) => boards.line(x, i, lines, 'score', i + 1)).join('') || `<div class="social-empty">${_t('本周还没有成绩。')}</div>` : `<div class="social-empty">${failed ? _t('排行榜暂时打不开，请稍后再试。') : _t('正在读取排行榜…')}</div>`);
      }
      el('socialBody').innerHTML = `
        <div class="account-card event-card"><div class="event-head"><i aria-hidden="true">${G.icon(ev.boss.icon)}</i><div><b>${ev.title}</b><small>${_t`首领狂想 · 第 ${ev.no} 周`} · ${leftText(ev)}</small><p>${r.text}</p></div></div>
          <button class="pill-btn ok" id="eventGo" ${n ? '' : 'disabled'}>${n ? _t`挑战（今天还有 ${n} 次）` : _t('今天的正式挑战用完了')}</button><button class="pill-btn" id="eventTry">${_t('练习（不限次数，不计成绩）')}</button>
          <div class="skill-row">${kitText}</div><small>${_t`装备和技能本周统一借给你：${ev.kit.name}。不花体力，输了不丢东西。`}</small></div>
        ${last ? `<div class="social-note event-last">${last}</div>` : ''}
        <div class="social-sub">${_t('达标奖励')}${e.best ? _t` · 本周最好 ${pay(e.best)}` : ''}</div>${GOALS.map(goal).join('')}
        <div class="social-sub">${_t('本周成绩')}</div>${list}`;
      el('eventGo').onclick = () => play(true); el('eventTry').onclick = () => play(false);
      document.querySelectorAll('[data-eclaim]').forEach(b => { b.onclick = () => { if (claim(st, b.dataset.eclaim)) { G.cue('loot'); G.toast(_t`🏅 获得勋章「${H.MARKS.find(m => m.id === b.dataset.eclaim).name}」`); G.touch(); G.save(); boards.paint(); draw(); } }; });
      document.querySelectorAll('[data-eall]').forEach(b => { b.onclick = () => { all = !!b.dataset.eall; failed = false; G.cue('tap'); draw(); load(); }; });
      boards.bind();
    }
    function play(real) {
      if (playing) return;
      const st = G.state, ev = now();
      if (real && !left(st)) return draw();
      if (!G.frenzy({ ...setUp(ev), title: ev.title, again: real ? null : () => { playing = false; play(false); } }, (won, sec, share, late) => {
        playing = false;
        if (G.state !== st) return;                          // another save was loaded meanwhile
        const best = real && won && finish(st, ev.week, sec);
        last = (real ? '' : _t('练习：')) + (won ? _t`打赢了，用时 ${pay(sec)}` + (best ? _t(' · 本周最好成绩！') : '') : (late ? _t('时间到，') : '') + _t`打输了，打掉了它 ${Math.round(share * 100)}% 的生命`);
        G.touch(); G.save(); open();
      })) return;
      playing = true;
      if (real) { begin(st); G.touch(); G.save(); }
      close();
    }
    return {
      open() { tell(); draw(); if (user()) load(); }, forget() { lists = {}; },
      rest() { if (!H.isOpen(G.state)) return; record(G.state); tell(); send(); engrave(); }, _test: { send, engrave, load, play, draw, set all(v) { all = v; } }
    };
  }

  global.RIFT_EVENTS = { CAST, GOALS, RULES, KITS, LIFE, TRIES, FIRST, weekOf, dayOf, endOf, eventOf, raidOf, leftText, setUp, record, left, begin, finish, waiting, claim, create };
})(typeof window !== 'undefined' ? window : globalThis);
