var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// The permanent boards: codex, fame, bosses and popularity. social.js gives them their window and the friends;
// cloud-sync.js (RiftCloud.ranks) reads and writes them; firestore.rules keeps impossible scores out.
// Rewards never depend on the place on a board: honors.js gives them for reaching a mark.
(function (global) {
  'use strict';
  const D = global.RIFT_DATA, A = global.RIFT_ADVENTURE, H = global.RIFT_HONORS;
  const FRESH = 600000, REST_PUSH = 1800000, OPEN_PUSH = 60000;   // keep a list 10 min; send scores every 30 min while playing, at most once a minute when looking
  const TOP = 50, FRIENDS = 90;
  // Boss times are those at hard. Their keys end in h: times from before the grades (v13.41) were won on other rings and stay out.
  const rankKey = key => key + 'h';
  // One line per player holds every score. at: the server's time of the last change, the earlier one wins a tie.
  const BOARDS = [
    { id: 'codex', name: _t('图鉴'), keys: ['codex'], marks: /^codex/ }, { id: 'fame', name: _t('名声'), keys: ['fame'], marks: /^fame/ },
    { id: 'boss', name: _t('首领'), keys: A.BOSSES.map(b => rankKey(b.key)), marks: /^boss/ }, { id: 'fans', name: _t('人气'), keys: ['fans'], marks: /^fans/ }
  ];
  const KEYS = BOARDS.flatMap(b => b.keys), low = key => key === 'score' || key.startsWith('boss');    // score: this week's event (events.js)
  const LEAST = { ...Object.fromEntries(A.BOSSES.map(b => [rankKey(b.key), 5])), score: 20 };   // seconds; same numbers in firestore.rules
  const note = {
    codex: _t('收集过的图鉴项目，自创菜不算。'), fame: _t('餐厅现在的名声。'),
    boss: _t('困难难度最快的击败时间，限时 2 分钟。'), fans: _t('有多少位完成主线的玩家来点过餐。')
  };
  const num = n => Math.floor(n).toLocaleString('en-US'), show = (key, v) => low(key) ? _t`${v.toFixed(1)} 秒` : num(v);
  const gap = (key, d, place) => !d ? _t`和第 ${place} 名同分，对方先到` : key === 'codex' ? _t`再收集 ${num(d)} 项追上第 ${place} 名` : key === 'fame' ? _t`名声再涨 ${num(d)} 追上第 ${place} 名`
    : key === 'fans' ? _t`再来 ${num(d)} 位客人追上第 ${place} 名` : _t`再快 ${d.toFixed(1)} 秒追上第 ${place} 名`;

  // What the boards say about this player. Zero is no score: such a line is left out of that list.
  function mine(st, who, book) {
    const h = H.of(st), row = { ...who, look: st.bossSprite ?? 8, ...H.badge(st) };
    const all = { codex: book.got, fame: Math.floor(st.rep || 0), fans: st.social?.grads?.length || 0 };
    for (const b of A.BOSSES) if (h.best[b.key]) all[rankKey(b.key)] = Math.max(LEAST[rankKey(b.key)], Math.round(h.best[b.key] * 10) / 10);
    for (const k of KEYS) if (all[k] > 0) row[k] = all[k];
    return row;
  }
  // Lines from the server are somebody else's data.
  const time = t => Number(t?.toMillis ? t.toMillis() : t) || 0;
  function read(d, total) {
    if (!d || typeof d !== 'object' || !(d.uid || d.id)) return null;
    const row = { uid: String(d.uid || d.id), code: String(d.code || '').slice(0, 8), name: String(d.name || '').trim().slice(0, 20) || _t('无名店长'), look: Number.isInteger(d.look) ? d.look : 8, ...H.readBadge(d), at: {} };
    for (const k of [...KEYS, 'score']) if (Number.isFinite(d[k]) && d[k] > 0 && !(low(k) && d[k] < LEAST[k])) { row[k] = k === 'codex' ? Math.min(total, Math.floor(d[k])) : low(k) ? d[k] : Math.floor(d[k]); row.at[k] = time(d[k + 'At']); }
    return row;
  }
  const order = (rows, key) => rows.filter(r => r[key]).sort((a, b) => (low(key) ? a[key] - b[key] : b[key] - a[key]) || (a.at[key] || Infinity) - (b.at[key] || Infinity) || (a.uid < b.uid ? -1 : 1));

  // Everything it needs from social.js.
  function create({ G, user, who, friends, api, visit, raw, esc, paint, claims }) {
    let board = 'codex', boss = A.BOSSES[0].key, all = false, lists = {}, banned = null, sent = 0, sending = null, owner = '', failed = false, turn = 0, only = null;      // only: the boards of the scene it was opened from
    const el = id => document.getElementById(id), keyOf = () => board === 'boss' ? rankKey(boss) : board;
    const hidden = st => H.of(st).gm ? 'gm' : H.of(st).off ? 'off' : '';
    const book = () => G.codexBook(true);
    function sameUser() { if (owner !== user()?.uid) { owner = user()?.uid; lists = {}; banned = null; sent = 0; } }

    // Sends our line, or takes it away. Only progress the account copy agrees with goes out.
    async function push(wait) {
      const st = G.state;
      sameUser();
      if (sending && !wait) return sending.then(() => push(0));      // the switch was turned again meanwhile
      if (!user() || !api() || !G.synced || !H.isOpen(st) || sending || Date.now() - sent < wait) return sending;
      sent = Date.now();
      sending = (hidden(st) ? Promise.all([api().put(null), api().eventPut(global.RIFT_EVENTS.weekOf(Date.now()), null)]) : api().put(mine(st, who(), book()))).catch(() => null).finally(() => { sending = null; });
      return sending;
    }
    async function listBanned() {
      if (!banned || Date.now() - banned.when >= FRESH) banned = { when: Date.now(), uids: new Set(await api().blocked()) };
      return banned.uids;
    }
    async function fetchList(name) {
      const old = lists[name]; if (old && Date.now() - old.when < FRESH) return old;
      const total = book().total, uid = user().uid;
      await listBanned();
      const docs = name === 'friends' ? await api().of([uid, ...friends().map(f => f.uid)].slice(0, FRIENDS)) : await api().top(name, low(name), TOP);
      return lists[name] = { when: Date.now(), rows: docs.map(d => read(d, total)).filter(r => r && !banned.uids.has(r.uid)) };
    }
    // Our own line is always the one of this moment; its time stays while the score is the one the server has.
    function withMe(rows, key) {
      const st = G.state, uid = user().uid, old = rows.find(r => r.uid === uid), rest = rows.filter(r => r.uid !== uid);
      if (hidden(st) || banned?.uids.has(uid)) return order(rest, key);
      const me = { at: {}, ...mine(st, who(), book()) };
      if (old && old[key] === me[key]) me.at[key] = old.at[key];
      return order([...rest, me], key);
    }
    async function load() {
      const my = ++turn, key = keyOf(), name = all ? key : 'friends';
      sameUser();
      try {
        await push(OPEN_PUSH);
        const list = await fetchList(name); failed = false;
        const st = G.state, uid = user()?.uid;
        // Beyond the list the place is counted by the server: one read instead of everyone.
        if (all && uid && !hidden(st) && !banned.uids.has(uid)) {
          const me = mine(st, who(), book()), at = withMe(list.rows, key).findIndex(r => r.uid === uid);
          if (me[key] && at >= TOP && list.place?.score !== me[key]) list.place = { score: me[key], n: await api().above(key, low(key), me[key]) + 1 };
        }
      } catch { failed = true; }
      if (my === turn) draw();
    }

    const bind = () => document.querySelectorAll('[data-rgo]').forEach(b => { b.onclick = () => visit(b.dataset.rgo); });
    function lineOf(r, i, rows, key, place) {
      const me = r.uid === user().uid, up = rows[i - 1], sub = me && up && place === i + 1 ? gap(key, Math.round(Math.abs(up[key] - r[key]) * 10) / 10, i) : key === 'fame' ? (r.codex ? _t`图鉴 ${num(r.codex)}` : '') : r.fame ? `⭐ ${num(r.fame)}` : '';
      const tag = me ? 'div' : 'button';
      return `<${tag} class="rank ${me ? 'me' : ''}" ${me ? '' : `data-rgo="${esc(r.uid)}"`}><span class="rank-no n${place}">${place}</span>${H.face(r.look, r.frame, 42)}<span class="rank-who"><b>${raw(r.name)}</b><small>${sub}</small></span><span class="rank-score"><b>${show(key, r[key])}</b>${me ? '' : `<small>${_t('拜访')} ›</small>`}</span></${tag}>`;
    }
    function nextMark() {
      const at = BOARDS.find(b => b.id === board), m = H.look(G.state, book()).find(x => at.marks.test(x.id) && !x.got && (board !== 'boss' || x.id === boss));
      if (!m) return '';
      const val = n => m.low ? _t`${n.toFixed(1)} 秒` : num(n);
      return `<div class="rank-next"><b>${m.ready ? _t`「${m.name}」已达标` : _t`下一个目标：${m.name}`}</b><span class="mark-bar"><i style="width:${Math.floor(m.share * 100)}%"></i></span><small>${m.how}${m.ready || (m.low && !m.now) ? '' : _t` · 现在 ${val(m.now)}`}</small>${m.ready ? `<button class="pill-btn ok" id="rankClaim">${_t('去成就领取')}</button>` : ''}</div>`;
    }
    function draw() {
      const body = el('socialBody'), st = G.state;
      if (el('socialTabs').dataset?.page !== 'board') return;
      const chip = (attr, id, name, on) => `<button class="subtab-btn ${on ? 'active' : ''}" data-${attr}="${id}" aria-pressed="${on}">${name}</button>`;
      const shown = BOARDS.filter(b => !only || only.includes(b.id));
      const picks = `${shown.length > 1 ? `<div class="subtabs">${shown.map(b => chip('board', b.id, b.name, b.id === board)).join('')}</div>` : ''}
        ${board === 'boss' ? `<div class="subtabs">${A.BOSSES.map(b => chip('rboss', b.key, b.kind, b.key === boss)).join('')}</div>` : ''}
        <div class="subtabs">${chip('rall', '', _t('好友'), !all)}${chip('rall', '1', _t('全部'), all)}</div>`;
      let main;
      if (!user()) main = `<div class="social-empty">${_t('登录 Google 游戏账户后，可以看排行榜。勋章和头像框不用登录也能领取。')}</div>`;
      else {
        const key = keyOf(), list = lists[all ? key : 'friends'], uid = user().uid;
        if (failed && !list) main = `<div class="social-empty">${_t('排行榜暂时打不开，请稍后再试。')}</div>`;
        else if (!list) main = `<div class="social-empty">${_t('正在读取排行榜…')}</div>`;
        else {
          const rows = withMe(list.rows, key), at = rows.findIndex(r => r.uid === uid), far = all && at >= TOP;
          const place = far ? Math.max(TOP + 1, list.place?.n || 0) : at + 1;
          const lines = rows.slice(0, TOP).map((r, i) => lineOf(r, i, rows, key, i + 1)).join('') + (far ? lineOf(rows[at], at, rows, key, place) : '');
          const absent = all ? 0 : friends().filter(f => !list.rows.some(r => r.uid === f.uid)).length;
          const why = hidden(st) === 'gm' ? _t('这个存档用过 GM 功能，所以不显示在榜上。达标奖励照样能领。') : hidden(st) ? '' : banned?.uids.has(uid) ? _t('你的账号已被移出排行榜。') : at < 0 ? _t('你在这张榜上还没有成绩。') : '';
          main = `${why ? `<div class="social-note">${why}</div>` : ''}${lines || `<div class="social-empty">${_t('这张榜还没有成绩。')}</div>`}
            ${absent ? `<div class="social-note">${_t`还有 ${absent} 位好友没有上榜：完成最后一次扩建后才会出现。`}</div>` : ''}`;
        }
        main += nextMark() + (hidden(st) === 'gm' ? '' : `<label class="gm-switch rank-switch"><span><b>${_t('在排行榜上显示我')}</b><small>${_t('关掉后别人看不到你的成绩，奖励照样能领。')}</small></span><input type="checkbox" role="switch" id="rankOn" ${H.of(st).off ? '' : 'checked'}></label>`);
      }
      body.innerHTML = `${user() ? picks : ''}${user() ? `<div class="social-note">${note[board]}</div>` : ''}${main}`;
      const pick = (attr, f) => document.querySelectorAll(`[data-${attr}]`).forEach(b => { b.onclick = () => { f(b.dataset[attr]); failed = false; G.cue('tap'); draw(); load(); }; });
      pick('board', v => { board = v; }); pick('rboss', v => { boss = v; }); pick('rall', v => { all = !!v; });
      bind();
      if (el('rankClaim')) el('rankClaim').onclick = claims;
      const sw = el('rankOn');
      if (user() && sw) { global.BistroAudio?.nativeToggle?.(sw); sw.onchange = () => { H.of(st).off = !sw.checked; H.of(st).event.sent = 0; sent = 0; G.touch(); G.save(); draw(); push(0); }; }
    }
    // rest: called after every cloud save, so scores also move while nobody looks at the boards.
    return { line: lineOf, bind, paint, hidden: () => hidden(G.state), banned: listBanned, me: () => { const { uid, code, name, look, frame, medals } = mine(G.state, who(), book()); return { uid, code, name, look, frame, medals }; },
      open(list, foe) { only = list || null; if (only && !only.includes(board)) board = only[0]; if (foe) boss = foe; draw(); if (user()) load(); }, rest: () => push(REST_PUSH), _test: { withMe, load, pick(b, a, k) { board = b; all = a; if (k) boss = k; }, forget() { lists = {}; banned = null; sent = 0; } } };
  }

  global.RIFT_BOARDS = { BOARDS, KEYS, LEAST, TOP, mine, read, order, create };
})(typeof window !== 'undefined' ? window : globalThis);
