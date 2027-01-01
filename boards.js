var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// The permanent boards: codex, fame, bosses and popularity. social.js gives them their window and the friends;
// cloud-sync.js (RiftCloud.ranks) reads and writes them; firestore.rules keeps impossible scores out.
// Rewards never depend on the place on a board: honors.js gives them for reaching a mark. Only the week's event pays by place, see events.js.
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
  const KEYS = BOARDS.flatMap(b => b.keys), low = key => key.startsWith('boss');    // score: damage in this week's event (events.js)
  const LEAST = { ...Object.fromEntries(A.BOSSES.map(b => [rankKey(b.key), 5])) };   // seconds; same numbers in firestore.rules
  const note = {
    codex: _t('收集过的图鉴项目，自创菜不算。'), fame: _t('餐厅现在的名声。名声像餐厅评分，看最近 300 位客人，会升也会降。'),
    boss: _t('困难难度最快的击败时间，限时 2 分钟。'), fans: _t('有多少位完成主线的玩家来点过餐。')
  };
  // A score of the fun week (fun.js) is hits and the time of the last one, not a number; ordinary damage never gets near it, so it is read by its size.
  const funOf = (key, v) => key === 'score' && global.RIFT_FUN?.readScore(v) ? global.RIFT_FUN : null;
  const num = n => Math.floor(n).toLocaleString('en-US'), show = (key, v) => low(key) ? _t`${v.toFixed(1)} 秒` : funOf(key, v)?.text(v) || num(v);
  const CODEX_MOST = 574;   // the rules on the server (firestore.rules) take no higher number; the codex has grown past it. Raise both together.
  const gap = (key, d, place) => !d ? _t`和第 ${place} 名同分，对方先到` : key === 'codex' ? _t`再收集 ${num(d)} 项追上第 ${place} 名` : key === 'fame' ? _t`名声再涨 ${num(d)} 追上第 ${place} 名`
    : key === 'score' ? _t`再多打 ${num(d)} 伤害追上第 ${place} 名` : key === 'fans' ? _t`再来 ${num(d)} 位客人追上第 ${place} 名` : _t`再快 ${d.toFixed(1)} 秒追上第 ${place} 名`;

  // What the boards say about this player. Zero is no score: such a line is left out of that list.
  function mine(st, who, book) {
    const h = H.of(st), row = { ...who, look: st.bossSprite ?? 8, ...H.badge(st) };
    const all = { codex: Math.min(CODEX_MOST, book.got), fame: Math.floor(st.rep || 0), fans: st.social?.grads?.length || 0 };
    for (const b of A.BOSSES) if (h.best[b.key]) all[rankKey(b.key)] = Math.max(LEAST[rankKey(b.key)], Math.round(h.best[b.key] * 10) / 10);
    for (const k of KEYS) if (all[k] > 0) row[k] = all[k];
    return row;
  }
  // Lines from the server are somebody else's data.
  const time = t => Number(t?.toMillis ? t.toMillis() : t) || 0;
  function read(d, total) {
    if (!d || typeof d !== 'object' || !(d.uid || d.id)) return null;
    const owner = D.DINER_NAME.open(d.name), row = { uid: String(d.uid || d.id), code: String(d.code || '').slice(0, 8), name: owner.name || _t('无名店长'), diner: owner.diner, look: Number.isInteger(d.look) ? d.look : 8, ...H.readBadge(d), at: {} };
    for (const k of [...KEYS, 'score']) if (Number.isFinite(d[k]) && d[k] > 0 && !(low(k) && d[k] < LEAST[k])) { row[k] = k === 'codex' ? Math.min(total, Math.floor(d[k])) : low(k) ? d[k] : Math.floor(d[k]); row.at[k] = time(d[k + 'At']); }
    return row;
  }
  const order = (rows, key) => rows.filter(r => r[key]).sort((a, b) => (low(key) ? a[key] - b[key] : b[key] - a[key]) || (a.at[key] || Infinity) - (b.at[key] || Infinity) || (a.uid < b.uid ? -1 : 1));

  // Everything it needs from social.js.
  function create({ G, user, who, friends, api, visit, raw, esc, paint, claims, signIn }) {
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
      if (!user() || !api() || !G.synced || !(H.isOpen(st) || !wait && hidden(st)) || sending || Date.now() - sent < wait) return sending;
      sent = Date.now();
      sending = (hidden(st) ? Promise.all([api().put(null), api().eventPut(global.RIFT_EVENTS.weekOf(Date.now()), null)]) : api().put(D.DINER_NAME.seal(mine(st, who(), book())))).catch(() => null).finally(() => { sending = null; });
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
    // Pictures come from the sheets the rest of the game uses; the bosses are drawn by app.js.
    const pic = id => id === 'boss' ? G.icon(A.BOSSES.find(b => b.key === boss).icon) : `<i class="rank-pic ${id}" aria-hidden="true"></i>`;
    const under = (r, key) => key === 'fame' ? (r.codex ? pic('codex') + num(r.codex) : '') : r.fame ? pic('fame') + num(r.fame) : '';
    const chase = (rows, at, key, place) => { const up = rows[at - 1]; if (funOf(key, rows[at][key])) return up && place === at + 1 ? funOf(key, rows[at][key]).chase(up[key], rows[at][key], at) : ''; return up && place === at + 1 ? gap(key, Math.round(Math.abs(up[key] - rows[at][key]) * 10) / 10, at) : ''; };
    // Under the name of everybody who won the fun week: the excuse of the boss. They own it by winning; nothing but the score is sent.
    const excuse = (key, v) => { const line = funOf(key, v)?.excuse(v); return line ? `<small class="fun-excuse">“${raw(line)}”</small>` : ''; };
    // One line of a list, here and on the event page. The event has no bar of its own for the player, so their line says how far the next one is.
    function lineOf(r, i, rows, key, place) {
      const me = r.uid === user().uid, tag = me ? 'div' : 'button', sub = (me && key === 'score' && chase(rows, i, key, place)) || under(r, key);
      return `<${tag} class="rank ${me ? 'me' : ''}" ${me ? '' : `data-rgo="${esc(r.uid)}"`}><span class="rank-no n${place}">${place}</span>${H.face(r.look, r.frame, 42)}<span class="rank-who"><b>${raw(r.name)}</b>${r.diner ? `<small class="rank-diner">🏪 ${raw(r.diner)}</small>` : ''}<small>${sub}</small>${excuse(key, r[key])}</span><span class="rank-score"><b>${show(key, r[key])}</b>${me ? '' : `<small>${_t('拜访')} ›</small>`}</span></${tag}>`;
    }
    // The first three stand on the podium, in front of the frame they wear. Written in order, styles.css puts the first in the middle.
    function spotOf(r, i, key) {
      const no = i + 1;
      if (!r) return `<div class="podium-spot p${no} bare"><span class="podium-block"><i>${no}</i><small>${_t('空位')}</small></span></div>`;
      const me = r.uid === user().uid, tag = me ? 'div' : 'button', look = r.look >= 0 && r.look < 16 ? r.look : 8;
      return `<${tag} class="podium-spot p${no} ${me ? 'me' : ''}" ${me ? '' : `data-rgo="${esc(r.uid)}"`}><span class="podium-stand">${H.face(look, r.frame, 80)}<i class="podium-man" style="--c:${look % 8};--r:${look < 8 ? 0 : 2}" aria-hidden="true"></i></span>
        <span class="podium-block"><span class="rank-no n${no}">${no}</span><b>${raw(r.name)}</b>${r.diner ? `<small class="rank-diner">${raw(r.diner)}</small>` : ''}<em>${show(key, r[key])}</em></span></${tag}>`;
    }
    const podium = inside => `<div class="podium" data-board="${board}" ${board === 'boss' ? `data-boss="${boss}"` : ''}><p>${note[board]}</p>${inside}</div>`;
    const stand = (rows, key) => podium(`<div class="podium-row">${[0, 1, 2].map(i => spotOf(rows[i], i, key)).join('')}</div>`);
    const wait = (text, key = '') => podium(`<div class="podium-wait">${pic(board)}<b>${text}</b>${key}</div>`);
    function nextMark() {
      const at = BOARDS.find(b => b.id === board), m = H.look(G.state, book()).find(x => at.marks.test(x.id) && !x.got && (board !== 'boss' || x.id === boss));
      if (!m) return '';
      const val = n => m.low ? _t`${n.toFixed(1)} 秒` : num(n);
      return `<div class="rank-next ${m.ready ? 'ready' : ''}">${H.medal(m.id, 36)}<div><b>${m.ready ? _t`「${m.name}」已达标` : _t`下一个目标：${m.name}`}</b><small>${m.how}${m.ready || (m.low && !m.now) ? '' : _t` · 现在 ${val(m.now)}`}</small>${m.ready ? '' : `<span class="mark-bar"><i style="width:${Math.floor(m.share * 100)}%"></i></span>`}</div>${m.ready ? `<button class="pill-btn ok" id="rankClaim">${_t('去领取')}</button>` : ''}</div>`;
    }
    // Our own place stays at the bottom of the window. A tap goes to our line in the list.
    function mineBar(rows, at, key, place, why) {
      const st = G.state, r = rows[at];
      return `<div class="rank-foot"><button class="rank-mine" id="rankMine" ${r && place <= TOP ? '' : 'disabled'}><span class="rank-mine-no"><small>${_t('我的名次')}</small><b>${r ? place : '—'}</b></span>${H.face(st.bossSprite ?? 8, H.badge(st).frame, 42)}<span class="rank-who"><b>${r ? show(key, r[key]) : _t('未上榜')}</b><small>${why || chase(rows, at, key, place) || (place === 1 ? _t('现在排在最前面') : _t`前 ${TOP} 名会列在榜上`)}</small></span></button></div>`;
    }
    function draw() {
      const body = el('socialBody'), st = G.state;
      if (el('socialTabs').dataset?.page !== 'board') return;
      const chip = (attr, id, name, on, ico = '') => `<button class="${ico ? 'rank-tab' : 'subtab-btn'} ${on ? 'active' : ''}" data-${attr}="${id}" aria-pressed="${on}">${ico}<span>${name}</span></button>`;
      const shown = BOARDS.filter(b => !only || only.includes(b.id)), row = (cls, chips) => `<div class="${cls}">${chips.join('')}</div>`;
      const picks = `<div class="page-top rank-top">${shown.length > 1 ? row('rank-tabs', shown.map(b => chip('board', b.id, b.name, b.id === board, pic(b.id)))) : ''}
        ${board === 'boss' ? row('rank-tabs foes', A.BOSSES.map(b => chip('rboss', b.key, b.kind, b.key === boss, G.icon(b.icon)))) : ''}
        ${row('subtabs', [chip('rall', '', _t('好友'), !all), chip('rall', '1', _t('全部'), all)])}</div>`;
      let main;
      if (!user()) main = wait(_t('登录 Google 游戏账户后，可以看排行榜。勋章和头像框不用登录也能领取。'), `<button class="pill-btn ok" id="rankSign">${_t('登录')}</button>`) + nextMark();
      else {
        const key = keyOf(), list = lists[all ? key : 'friends'], uid = user().uid;
        let lines = '', bar = '';
        if (!list) main = wait(failed ? _t('排行榜暂时打不开，请稍后再试。') : _t('正在读取排行榜…'));
        else {
          const rows = withMe(list.rows, key), at = rows.findIndex(r => r.uid === uid), far = all && at >= TOP;
          const place = far ? Math.max(TOP + 1, list.place?.n || 0) : at + 1;
          const absent = all ? 0 : friends().filter(f => !list.rows.some(r => r.uid === f.uid)).length;
          const why = hidden(st) === 'gm' ? _t('这个存档用过 GM 功能，所以不显示在榜上。达标奖励照样能领。') : hidden(st) ? _t('你关掉了「在排行榜上显示我」。') : banned?.uids.has(uid) ? _t('你的账号已被移出排行榜。') : at < 0 ? _t('你在这张榜上还没有成绩。') : '';
          main = rows.length ? stand(rows, key) : wait(_t('这张榜还没有成绩。'));
          lines = rows.slice(3, TOP).map((r, i) => lineOf(r, i + 3, rows, key, i + 4)).join('') + (absent ? `<div class="social-note">${_t`还有 ${absent} 位好友没有上榜：扩建到 ${D.featureLevel(G.state, 'rank')} 级后才会出现。`}</div>` : '');
          bar = mineBar(rows, at, key, place, why);
        }
        main += nextMark() + lines + toggle() + bar;
      }
      body.innerHTML = (user() ? picks : '') + main;
      const pick = (attr, f) => document.querySelectorAll(`#socialBody button[data-${attr}]`).forEach(b => { b.onclick = () => { f(b.dataset[attr]); failed = false; G.cue('tap'); draw(); G.pageTop(body); load(); }; });
      pick('board', v => { board = v; }); pick('rboss', v => { boss = v; }); pick('rall', v => { all = !!v; });
      bind();
      if (el('rankClaim')) el('rankClaim').onclick = claims;
      if (el('rankSign')) el('rankSign').onclick = signIn;
      if (el('rankMine')) el('rankMine').onclick = () => { G.cue('tap'); body.querySelector('.podium-spot.me, .rank.me')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
      bindToggle(draw);
    }
    // The switch to stay off the boards. The page of the event has it too: the event opens after three bosses, the boards at diner level 4.
    const toggle = () => hidden(G.state) === 'gm' ? '' : `<label class="gm-switch rank-switch"><span><b>${_t('在排行榜上显示我')}</b><small>${_t('关掉后别人看不到你的成绩，奖励照样能领。')}</small></span><input type="checkbox" role="switch" id="rankOn" ${H.of(G.state).off ? '' : 'checked'}></label>`;
    function bindToggle(redraw) {
      const sw = el('rankOn'), h = H.of(G.state); if (!user() || !sw) return;
      global.BistroAudio?.nativeToggle?.(sw); sw.onchange = () => { h.off = !sw.checked; h.event.sent = 0; sent = 0; G.touch(); G.save(); redraw(); push(0); };
    }
    // rest: called after every cloud save, so scores also move while nobody looks at the boards.
    return { line: lineOf, bind, toggle, bindToggle, paint, hidden: () => hidden(G.state), banned: listBanned, me: () => { const { uid, code, name, diner, look, frame, medals } = mine(G.state, who(), book()); return { uid, code, name, diner, look, frame, medals }; },
      // Before diner level 4. The boards always open on the friends list; the switch to all players stays.
      closed(list, left, text) { board = list?.[0] || 'codex'; el('socialBody').innerHTML = wait(left, `<small>${text}</small>`); },
      open(list, foe) { only = list || null; if (only && !only.includes(board)) board = only[0]; if (foe) boss = foe; draw(); if (user()) load(); }, rest: () => push(REST_PUSH), _test: { withMe, load, pick(b, a, k) { board = b; all = a; if (k) boss = k; }, forget() { lists = {}; banned = null; sent = 0; } } };
  }

  global.RIFT_BOARDS = { BOARDS, KEYS, LEAST, TOP, mine, read, order, create };
})(typeof window !== 'undefined' ? window : globalThis);
