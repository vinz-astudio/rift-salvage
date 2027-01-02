var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
// Other players: stroll to their diners, order and review, friends, and the mailbox.
// Server side lives in cloud-sync.js (RiftCloud.social) and firestore.rules. Numbers: data.js SOCIAL.
(function () {
  'use strict';
  const G = window.RIFT_GAME, D = G.D, R = D.SOCIAL, H = window.RIFT_HONORS;
  const $ = id => document.getElementById(id);
  const api = () => window.RiftCloud?.social || null;
  const user = () => window.RiftCloud?.user || null;
  const signedIn = () => !!(user() && api());
  // Features that open one at a time (app.js, FEATURES): friends, rank, duel, event. A closed key says what opens it, in one toast; true when it was closed.
  const featureOn = name => G.featureOpen ? G.featureOpen(name) : true;
  const featureShut = name => { if (featureOn(name)) return false; G.toast(G.featureNeed(name)); return true; };
  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Text a player typed stays as typed in every language.
  const raw = v => `<span translate="no">${esc(v)}</span>`;
  const clip = (t, n) => String(t ?? '').trim().slice(0, n);
  const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.floor(Number(v) || 0)));
  const TABS = { official: _t('官方'), game: _t('游戏'), player: _t('玩家') };
  const FB_KINDS = {
    bug: { ico: '🐛', name: _t('发现 Bug'), hint: _t('哪里卡住、报错或显示不对？简单说一下就好。') },
    idea: { ico: '💡', name: _t('提供建议'), hint: _t('哪个地方改一下会更顺手、更好玩？') },
    wish: { ico: '🌟', name: _t('愿望清单'), hint: _t('最想在餐厅里看到什么新玩法、菜谱或家具？') }
  };
  const FB_MAX = 500, FB_IMG_MAX = 250000, FB_COOL = 30000, FB_DRAFT_KEY = 'rift_fb_draft_v1';
  const FB_STATUS = { new: _t('新'), read: _t('已读'), done: _t('已处理') };
  const isGM = () => !!(D.GMS?.includes(myCode()));
  const loadFbDraft = () => {
    try {
      const raw = JSON.parse(sessionStorage.getItem(FB_DRAFT_KEY) || '{}');
      return { kind: Object.hasOwn(FB_KINDS, raw.kind) ? raw.kind : 'bug', text: clip(raw.text || '', FB_MAX) };
    } catch { return { kind: 'bug', text: '' }; }
  };
  const saveFbDraft = () => { try { sessionStorage.setItem(FB_DRAFT_KEY, JSON.stringify({ kind: fbDraft.kind, text: fbDraft.text })); } catch {} };
  const clearFbDraft = () => { fbDraft = { kind: 'bug', text: '' }; fbImage = ''; try { sessionStorage.removeItem(FB_DRAFT_KEY); } catch {} };
  let fbDraft = loadFbDraft(), fbImage = '', fbSentAt = 0, fbSending = false;
  let gmFeedback = [], gmFbFilter = 'all', gmFbOpen = new Set(), fbPolling = false;

  // Everything social is kept in the save, so it follows the cloud save to other devices.
  function S() {
    const st = G.state;
    const s = st.social && typeof st.social === 'object' ? st.social : (st.social = {});
    for (const k of ['friends', 'requests', 'sent', 'learned', 'mail', 'gone', 'seen', 'grads', 'dropped']) if (!Array.isArray(s[k])) s[k] = [];
    if (!s.tastes || typeof s.tastes !== 'object') s.tastes = {};
    if (!s.learnedAs || typeof s.learnedAs !== 'object') s.learnedAs = {};   // our copy of a learned dish -> its key in `learned`
    return s;
  }

  // Short player ID from the account uid: the same on every device, no lookup table.
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  function codeOf(uid) {
    let a = 0x811c9dc5, b = 0x9747b28c;
    for (const ch of String(uid)) { const c = ch.charCodeAt(0); a = Math.imul(a ^ c, 16777619); b = Math.imul(b ^ c, 2246822519); }
    let out = '';
    for (let i = 0; i < 4; i++) out += ALPHA[(a >>> (i * 5)) & 31] + ALPHA[(b >>> (i * 5)) & 31];
    return out;
  }
  const myCode = () => user() ? codeOf(user().uid) : '';
  const myName = () => clip(G.account().nickname, 20) || _t('废土店长');

  // ---- The public card of our diner, written with the cloud save ----
  function card() {
    const u = user(); if (!u) return null;
    const st = G.state, w = st.walls || {}, f = st.front || {};
    const menu = G.activeDishes().slice(0, 12).map(d => ({
      id: String(d.id), name: clip(d.name, 24), price: D.getMenuPrice(d, st.menu[d.id], st.rep), recipe: d
    }));
    const body = {
      floor: st.floor, floorStyle: st.floorStyle || 'checker', bossSprite: st.bossSprite ?? 8, badge: H.badge(st), layout: st.layout, posts: st.posts,
      walls: { base: w.base, paper: w.paper, color: w.color, items: w.items },
      front: { door: f.door, doorSide: f.doorSide === 'L' ? 'L' : 'R', style: f.style, styleId: f.styleId, color: f.color, items: f.items },
      staff: (st.staff || []).map(e => ({ uid: e.uid, role: e.role, onDuty: !!e.onDuty, am: e.shiftMorning, pm: e.shiftEvening, spriteId: e.spriteId })),
      menu, diner: st.dinerName || '',
      excuse: window.RIFT_FUN?.lips(st) || ''      // the excuse on the lips (fun.js): only its id, the words stay in the game
    };
    return { code: codeOf(u.uid), name: myName(), rep: st.rep || 0, cardJson: JSON.stringify(body) };
  }

  // A card from the server is somebody else's data: keep only what the game knows.
  function readShop(doc) {
    if (!doc || typeof doc.cardJson !== 'string') return null;
    let body;
    try { body = JSON.parse(doc.cardJson); } catch { return null; }
    if (!body || typeof body !== 'object') return null;
    const floorIdx = int(body.floor, 0, D.FLOORS.length - 1), fl = D.FLOORS[floorIdx];
    const furn = new Set(D.FURNITURE.map(f => f.id)), wallIds = new Set(D.WALL_ITEMS.map(x => x.id)), outIds = new Set([...D.OUTDOOR_ITEMS.map(x => x.id), ...D.FURNITURE.filter(x => x.outdoor).map(x => x.id)]);
    const on = (n, cols, rows) => n && Number.isInteger(n.x) && Number.isInteger(n.y) && n.x >= 0 && n.y >= 0 && n.x < cols && n.y < rows;
    const layout = (Array.isArray(body.layout) ? body.layout : []).filter(n => on(n, fl.cols, fl.rows) && furn.has(n.id))
      .map((n, i) => ({ uid: 'v' + i, id: n.id, x: n.x, y: n.y, rot: int(n.rot, 0, 3) }));
    if (!layout.some(n => n.id === 'f_counter')) return null;
    const w = body.walls || {}, pick = (list, id, dflt) => list.some(x => x.id === id) ? id : dflt;
    const walls = {
      base: pick(D.WALL_BASES, w.base, 'salvage'), paper: pick(D.WALL_PAPERS, w.paper, 'none'), color: pick(D.WALL_COLORS, w.color, 'plain'),
      owned: [], inv: {},
      items: (Array.isArray(w.items) ? w.items : []).filter(n => n && wallIds.has(n.id) && (n.side === 'L' || n.side === 'R') && Number.isInteger(n.slot) && n.slot >= 0 && n.slot < 12)
        .map(n => ({ id: n.id, side: n.side, slot: n.slot }))
    };
    const f = body.front || {}, style = D.FRONT_STYLES.find(x => x.id === f.styleId) || D.FRONT_STYLES[0];
    const front = {
      door: Math.max(0, Math.min(1, Number(f.door) || 0)), doorSide: f.doorSide === 'L' ? 'L' : 'R', style: style.style, styleId: style.id,
      color: D.FRONT_COLORS.some(x => x.id === f.color) ? f.color : D.FRONT_COLORS[0].id, inv: {}, ownedStyles: [style.id],
      items: (Array.isArray(f.items) ? f.items : []).filter(n => on(n, fl.cols + 1, fl.rows + 1) && outIds.has(n.id))
        .map((n, i) => ({ uid: 'vo' + i, id: n.id, x: n.x, y: n.y, rot: int(n.rot, 0, 3) }))
    };
    const post = p => p && Number.isInteger(p.x) && Number.isInteger(p.y) ? { x: p.x, y: p.y, rot: int(p.rot, 0, 3) } : null;
    const posts = { boss: post(body.posts?.boss) };
    for (const role of ['chef', 'waiter']) for (let k = 1; k <= 4; k++) { const id = k > 1 ? role + k : role; posts[id] = post(body.posts?.[id]); }
    // The card may be days old, so the shifts say who works now: the first half of every hour is the early one.
    const early = Date.now() % 3600000 < 1800000, works = e => { const now = early ? e.am : e.pm; return typeof now === 'boolean' ? now : !!e.onDuty; };
    const staff = (Array.isArray(body.staff) ? body.staff : []).slice(0, 8).filter(e => e && (e.role === 'chef' || e.role === 'waiter'))
      .map((e, i) => ({ uid: 'vs' + i, role: e.role, onDuty: works(e), spriteId: int(e.spriteId, 0, 15) || 5 }));
    const menu = (Array.isArray(body.menu) ? body.menu : []).slice(0, 12).map(m => {
      const recipe = readRecipe(m?.recipe);
      return recipe && { id: clip(m.id, 24), name: clip(m.name, 24) || recipe.name, price: D.getMenuPrice(recipe, m, int(doc.rep, 0, 1e9)), recipe };
    }).filter(Boolean);
    const uid = String(doc.uid || doc.id || '');
    if (!uid) return null;
    const diner = D.DINER_NAME.read(body.diner);
    [clip(doc.name, 20), diner, ...menu.filter(d => !d.recipe.isUR).map(d => d.name)].forEach(n => _t.own?.(n));
    const floorStyle = D.FLOOR_STYLES?.some(f => f.id === body.floorStyle) ? body.floorStyle : 'checker';
    const bossSprite = Number.isInteger(body.bossSprite) ? Math.max(0, Math.min(15, body.bossSprite)) : 8;
    // The excuse on the lips: an id of a boss of ours whose week may have come, never the words of the card. Older cards have none.
    const F = window.RIFT_FUN, excuse = F && F.lineOf(body.excuse) && F.came(body.excuse) ? body.excuse : '';
    return { uid, code: codeOf(uid), name: clip(doc.name, 20) || _t('无名店长'), diner, rep: int(doc.rep, 0, 1e9), floor: floorIdx, floorStyle, bossSprite, badge: H.readBadge(body.badge), excuse, layout: D.fitLargePieces(layout, fl, posts, front).layout, walls, front, posts, staff, menu };
  }
  function readRecipe(r) {
    if (!r || typeof r !== 'object') return null;
    const materials = {};
    for (const [id, n] of Object.entries(r.materials || {})) {
      if (!Object.hasOwn(D.ITEMS, id)) return null;
      materials[id] = int(n, 1, 99);
    }
    if (!Object.keys(materials).length) return null;
    const names = new Set(D.UTENSILS.map(u => u.name)), methods = new Set(D.UTENSILS.flatMap(u => u.methods.map(m => m.id)));
    return {
      id: clip(r.id, 24), ...(Number.isInteger(r.look) ? { look: int(r.look, 0, 2 ** 31) } : {}),      // only for the picture, as `cooked` below
      name: clip(r.name, 24).replace(/[<>"]/g, '') || _t('无名料理'), isUR: !!r.isUR, steps: int(r.steps, 1, 32), reqLevel: int(r.reqLevel, 1, 10),
      utensils: (Array.isArray(r.utensils) ? r.utensils : []).filter(x => names.has(x)).slice(0, 12),
      methods: (Array.isArray(r.methods) ? r.methods : []).filter(x => methods.has(x)).slice(0, 32),
      materials, vesselId: Object.hasOwn(D.ITEMS, r.vesselId ?? '') ? r.vesselId : undefined, vesselName: clip(r.vesselName, 20),
      // The sixth star belongs to the five ultra-rare dishes of the collection and to nobody else: the game says which they are, not the card.
      isLiquid: !!r.isLiquid, edibleStars: int(r.edibleStars, 0, r.isUR && D.UR_RECIPES.some(x => x.id === r.id && x.edibleStars > 5) ? 6 : 5), darkStars: int(r.darkStars, 0, 5),
      // Only for the picture (plating.js).
      cooked: (Array.isArray(r.cooked) ? r.cooked : []).filter(c => c && materials[c.id]).slice(0, 40).map(c => ({ id: c.id, s: (Array.isArray(c.s) ? c.s : []).slice(0, 32).map(i => int(i, 0, 31)), c: int(c.c, 0, 100) }))
    };
  }

  // What the live view draws while we stand in another diner.
  const furnitureMap = Object.fromEntries(D.FURNITURE.map(f => [f.id, f]));
  function sceneOf(shop) {
    const still = {
      diner: shop.uid || shop.code, editMode: false, aim: '', draft: null, layout: shop.layout, posts: shop.posts, floor: D.FLOORS[shop.floor], floorStyle: shop.floorStyle || 'checker', bossSprite: shop.bossSprite ?? 8, furnitureMap,
      front: shop.front, frontLure: 0,
      staff: shop.staff, hasFullStaff: shop.staff.some(e => e.onDuty && e.role === 'chef') && shop.staff.some(e => e.onDuty && e.role === 'waiter'),
      walls: shop.walls,
      hostExcuse: () => window.RIFT_FUN?.lineOf(shop.excuse)?.line || '',      // what the owner's character may say when tapped (talk.js)
      get dayPhase() { return (Date.now() % 3600000) / 900000 - .5; }
    };
    return Object.defineProperties(still, Object.getOwnPropertyDescriptors(life.scene));      // getters: the view reads them every frame
  }

  // ---- Mail: three tabs, kept in the save ----
  let serial = 0;
  function addMail(tab, kind, title, text, extra = {}) {
    const s = S();
    if (extra.id && (s.mail.some(m => m.id === extra.id) || s.gone.includes(extra.id))) return null;
    const m = { id: 'm' + Date.now().toString(36) + (serial++).toString(36), tab, kind, title: clip(title, 60), text: clip(text, 400), at: Date.now(), read: false, ...extra };
    s.mail.unshift(m);
    const mine = s.mail.filter(x => x.tab === tab);
    if (mine.length > R.mailKeep) { const drop = new Set(mine.slice(R.mailKeep)); s.mail = s.mail.filter(x => !drop.has(x)); }
    s.mail.sort((a, b) => b.at - a.at);
    paintBadges();
    if (mailTab && $('socialModal').classList.contains('open') && view === 'mail') renderMail();
    return m;
  }
  function openMail(id) { const m = S().mail.find(x => x.id === id); if (m) m.read = true; }
  function removeMail(id) {
    const s = S(), m = s.mail.find(x => x.id === id);
    if (!m) return;
    if (m.tab === 'official' || m.go === 'quest') s.gone.push(m.id);          // official notices come back from the server otherwise, the letter of a waiting quest at once
    s.mail = s.mail.filter(x => x !== m);
  }
  function openAll(tab) { S().mail.forEach(m => { if (m.tab === tab && shown(m)) m.read = true; }); }
  // The letter about the move travels to the new address inside the save. There it is neither shown nor counted, but kept: another device may still need it.
  const shown = m => m.go !== 'move' || !!window.RIFT_NEW_HOME;
  function clearTab(tab) { for (const m of S().mail.filter(x => x.tab === tab && shown(x))) removeMail(m.id); }
  const gmUnread = () => isGM() ? gmFeedback.filter(f => f.status === 'new').length : 0;
  const unread = tab => tab === 'feedback' ? gmUnread()
    : S().mail.filter(m => (!tab || m.tab === tab) && !m.read && shown(m)).length + (tab ? 0 : gmUnread());

  // ---- Order limits: the sender's client is not trusted, so the diner checks every payment itself ----
  const DAY = 86400000, dayOf = ms => Math.floor((ms + R.dayShift) / DAY);
  const ordersLeft = uid => Math.max(0, R.ordersPerDay - (S().ordered?.[uid + ':' + dayOf(Date.now())] || 0));
  // Counts one more order for this player on that day. False once the day is full.
  function countOrder(book, uid, at = Date.now()) {
    const s = S(), today = dayOf(Date.now()), oldest = today - R.payBackDays;
    const days = s[book] && typeof s[book] === 'object' ? s[book] : (s[book] = {});
    for (const k of Object.keys(days)) if (!(Number(k.split(':').pop()) >= oldest)) delete days[k];
    const key = uid + ':' + Math.max(oldest, Math.min(today, dayOf(at)));
    if ((days[key] || 0) >= R.ordersPerDay) return false;
    days[key] = (days[key] || 0) + 1;
    return true;
  }
  // A deleted dish can be learned again where it came from. Guests may have paid for it before our card changed, so its price is kept for two days.
  function dropped(dish, price) {
    const s = S(), key = s.learnedAs[dish.id];
    if (key) { s.learned = s.learned.filter(k => k !== key); delete s.learnedAs[dish.id]; }
    renamed(dish, price);
  }
  // The same for the old name of a dish that gets a new one: orders arrive by name.
  function renamed(dish, price) {
    const s = S();
    s.dropped = [...lately(s), { name: clip(clip(dish.name, 24), 24), price, at: Date.now() }].slice(-20);
  }
  const lately = s => s.dropped.filter(x => x && Date.now() - x.at < 2 * 86400000);
  // Dishes learned before this was noted down stay "learned" in the other diner.
  const lostForGood = dish => !!dish.learnedFrom && !S().learnedAs[dish.id];
  // Never more than our own price for a dish we really have, or had until just now.
  function payFor(dish, amount) {
    const st = G.state, most = st.dishes.filter(d => clip(clip(d.name, 24), 24) === dish).reduce((m, d) => Math.max(m, st.menu[d.id] ? D.getMenuPrice(d, st.menu[d.id], st.rep) : 0), 0);
    const past = lately(S()).filter(x => x.name === dish).reduce((m, x) => Math.max(m, int(x.price, 0, 99999)), 0);
    return Math.min(int(amount, 0, 99999), Math.max(most, past));
  }

  // ---- Incoming messages ----
  function receive(list) {
    const s = S();
    for (const m of list) {
      if (!m || !m.id || s.seen.includes(m.id) || typeof m.from !== 'string') continue;
      s.seen.push(m.id);
      const who = { uid: m.from, code: codeOf(m.from), name: clip(m.fromName, 20) || _t('路过的店长') }, dish = clip(m.dish, 24), names = [who.name, dish].filter(Boolean);
      names.forEach(n => _t.own?.(n));
      // Mail sent before our last look was collected then, so an older date is false and must not open another day.
      const at = Math.max(Number(m.at) || Date.now(), s.polled || 0);
      if (m.type === 'order') {
        const pay = payFor(dish, m.amount);
        if (!pay || !countOrder('paid', who.uid, at)) continue;
        G.state.gold += pay; G.book?.('in', pay);
        H.addFan(G.state, codeOf(who.uid));
        addMail('player', 'record', _t`🍽️ ${who.name} 点了「${dish}」`, _t`支付 ${pay} 金币，已入账。`, { at, names });
      } else if (m.type === 'review') {
        addMail('player', 'review', _t`📝 ${who.name} 评价了「${dish}」`, clip(m.text, R.reviewMax), { at, names });
      } else if (m.type === 'friend_req') {
        if (s.friends.some(f => f.uid === who.uid)) continue;
        if (s.sent.includes(who.uid)) { befriend(who, true); continue; }          // both asked: no need to wait
        if (!s.requests.some(r => r.uid === who.uid)) s.requests.push({ ...who, at });
        if (featureOn('friends')) addMail('player', 'notice', _t`🤝 ${who.name} 申请加你为好友`, _t('打开「好友」处理申请。'), { at, names });   // a closed friends page gets no letter that leads to it; the request waits
      } else if (m.type === 'friend_ok') {
        befriend(who, false);
        addMail('player', 'notice', _t`🤝 ${who.name} 通过了你的好友申请`, _t`ID ${who.code}，可在「好友」里拜访。`, { at, names });
      } else if (m.type === 'friend_bye') {
        s.friends = s.friends.filter(f => f.uid !== who.uid);
      }
    }
    if (s.seen.length > 300) s.seen.splice(0, s.seen.length - 300);
    paintBadges();
  }
  function befriend(who, tell) {
    const s = S();
    s.requests = s.requests.filter(r => r.uid !== who.uid);
    s.sent = s.sent.filter(uid => uid !== who.uid);
    if (!s.friends.some(f => f.uid === who.uid)) s.friends.push({ uid: who.uid, code: who.code, name: who.name, at: Date.now() });
    if (tell) send(who.uid, { type: 'friend_ok' }).catch(() => null);
  }
  const send = (uid, msg) => api().send(uid, { fromName: myName(), fromCode: myCode(), ...msg });

  // A message leaves the server only once the account copy holds it.
  const waiting = new Set();
  window.addEventListener('rift-save-synced', e => {
    const safe = (e.detail?.mail || []).filter(id => waiting.delete(id));
    if (safe.length) api()?.dropInbox(safe).catch(() => null);
    if (!wasSynced) { wasSynced = true; poll(); checkGuests(); }
    boards.rest(); events.rest(); restDuel(); goBack();
  });
  // The popularity board counts guests who finished the main line. Their diner tells: it has the last floor.
  const guestSeen = new Set();
  async function checkGuests() {
    const s = S(), some = [...new Set(Object.keys(s.paid || {}).map(k => k.slice(0, k.lastIndexOf(':'))))].filter(uid => !guestSeen.has(uid) && !s.grads.includes(codeOf(uid))).slice(0, 10);
    if (!some.length || !signedIn()) return;
    let news = false;
    await Promise.all(some.map(async uid => {
      guestSeen.add(uid);
      try { const now = S().grads, code = codeOf(uid); if (readShop(await api().shop(uid))?.floor === D.FLOORS.length - 1 && !now.includes(code) && now.length < 2000) { now.push(code); news = true; } } catch { guestSeen.delete(uid); }
    }));
    if (news) G.save();
  }
  let polling = false, wasSynced = false, polled = 0, dueled = 0;
  // Each look at the duels costs reads of the free daily amount, and every sync asks: once in a while is enough.
  function restDuel() {
    if (!signedIn() || !G.synced || Date.now() - dueled < R.pollSec * 1000) return;
    dueled = Date.now(); duel.rest();
  }
  async function poll() {
    if (!signedIn() || polling || !G.synced) return;       // mail read into progress that is then replaced would be lost
    polling = true; polled = Date.now();
    try {
      const asked = Date.now() - 600000, list = await api().inbox();   // ten minutes for clocks that differ
      if (!G.synced) return;
      const had = new Set(S().seen), news = list.some(m => m?.id && !had.has(m.id));
      if (list.length) receive(list);
      if (list.length < 100) S().polled = asked;          // a full page may leave older mail behind
      for (const m of list) waiting.add(m.id);
      if (news) {
        G.touch(); G.save(); G.hud(); checkGuests();
        if ($('socialModal').classList.contains('open')) render();
      }
    } catch {} finally { polling = false; }
    if (isGM()) pollFeedback();
  }
  async function pollFeedback() {
    if (!signedIn() || !isGM() || !window.RiftCloud?.feedback || fbPolling) return;
    fbPolling = true;
    try {
      gmFeedback = await window.RiftCloud.feedback.list(60);
      paintBadges();
      if ($('socialModal').classList.contains('open') && view === 'mail' && mailTab === 'feedback') renderMail();
    } catch {} finally { fbPolling = false; }
  }
  async function pollNotices() {
    if (!api()) return;
    try {
      const list = await api().notices();
      let added = 0;
      // A notice may carry title_en / text_en for English players; without them the original shows.
      const en = window.RIFT_I18N?.lang === 'en';
      // A diner begun after a notice (state.paced) never saw the game it tells of.
      for (const n of list) if (!(Number(n.at) < G.state.paced)) added += !!addMail('official', 'notice', (en && n.title_en) || n.title || _t('官方通知'), (en && n.text_en) || n.text || '', { id: 'n_' + n.id, at: Number(n.at) || Date.now() });
      if (added) G.save();
    } catch {}
  }

  // ---- Strolling ----
  const strolled = new Set();                              // seen on this walk; nobody comes twice before everyone else had a turn
  let visiting = null, pool = [], life = null;           // life: the diner we stand in, at work (visit.js)
  async function stroll() {
    if (featureShut('friends') || guest('stroll')) return;
    G.toast(_t('正在街上寻找营业中的餐厅…'));
    try {
      const me = user().uid, fresh = l => l.filter(x => x.uid !== me && !strolled.has(x.uid));
      pool = fresh(pool);
      if (!pool.length) {
        const from = Array.from({ length: 8 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');
        const all = (await api().randomShops(from, R.strollPool)).map(readShop).filter(x => x && x.uid !== me);
        pool = fresh(all);
        if (!pool.length) { strolled.clear(); pool = all.filter(x => x.uid !== visiting?.uid); }     // seen everyone: start over
        if (!pool.length) pool = all;
      }
      if (!pool.length) { G.toast(_t('街上暂时没有其他玩家的餐厅')); return; }
      const next = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      strolled.add(next.uid);
      enter(next, true);
    } catch (err) { G.toast(_t('逛街失败：') + (err?.message || _t('请稍后重试'))); }
  }
  async function visitFriend(uid) {
    try {
      const shop = readShop(await api().shop(uid));
      if (!shop) { G.toast(_t('找不到这家餐厅')); return; }
      const f = S().friends.find(x => x.uid === uid);
      if (f) { seenFriend(f, shop); G.save(); }
      closeModal(); enter(shop, false);
    } catch (err) { G.toast(_t('拜访失败：') + (err?.message || _t('请稍后重试'))); }
  }
  // What a diner is called: its own name, or that of its owner.
  const called = shop => shop.diner || _t`${shop.name} 的餐厅`;
  function seenFriend(f, shop) { f.name = shop.name; f.diner = shop.diner; f.rep = shop.rep; f.look = shop.bossSprite; f.badge = shop.badge; f.excuse = shop.excuse || ''; f.floor = shop.floor; }
  // Friends never visited have no face yet. Each is asked for once per session, a few at a time.
  const asked = new Set();
  async function meetFriends() {
    const some = S().friends.filter(f => f.look === undefined && !asked.has(f.uid)).slice(0, 10);
    if (!some.length || !signedIn()) return;
    let news = false;
    await Promise.all(some.map(async f => {
      asked.add(f.uid);
      try { const shop = readShop(await api().shop(f.uid)), now = S().friends.find(x => x.uid === f.uid); if (shop && now) { seenFriend(now, shop); news = true; } } catch {}
    }));
    if (news) { G.save(); if (view === 'friends' && !$('friendIdInput').value) renderFriends(); }
  }
  function enter(shop, fromStroll) {
    G.toRest();
    visiting = { ...shop, fromStroll };
    life = window.RIFT_VISIT.open(visiting, ticker);
    G.visit(sceneOf(visiting)); G.note?.('visit');
    G.cue('tap');
    renderVisitBar(); askDoor(visiting);
    ticker(life.info().open ? _t`🏪 你走进了 ${called(visiting)}` : _t`🔒 ${called(visiting)}现在没有开门`);
  }
  // The key for a challenge shows only at a diner that takes them.
  async function askDoor(shop) {
    try { shop.duel = !!await window.RiftCloud?.duel?.sign(shop.uid); } catch { return; }
    if (visiting === shop && shop.duel && featureOn('duel') && $('visitDuel')) $('visitDuel').disabled = false;
  }
  function leave() {
    if (!visiting) return;
    visiting = life = null;
    G.visit(null);
    renderVisitBar();
  }
  const ticker = text => { $('liveTicker').textContent = text; };
  // One line about how the diner is doing, new every second.
  function visitNews() {
    const v = life.info();
    if (!v.open) return _t('🔒 没有开门');
    const crew = v.chefs + v.waiters ? _t`厨师 ${v.chefs} · 服务员 ${v.waiters}` : _t('老板独自看店');
    return _t`店内 ${v.inside} 人 · 排队 ${v.queue} 人 · ${crew}`.split(' · ').map(x => x.replace(/ /g, '\u00a0')).join(' · ');      // a second row starts with a whole part
  }
  setInterval(() => {
    if (!life || document.hidden) return;
    life.step();
    $('visitNews').textContent = visitNews();
  }, 1000);
  function renderVisitBar() {
    const bar = $('visitBar');
    paintDock();
    renderVisitSign();
    if (!visiting) { bar.hidden = true; return; }
    const s = S(), v = visiting, friend = s.friends.some(f => f.uid === v.uid), asked = s.sent.includes(v.uid);
    bar.hidden = false;
    // The owner's excuse hangs at the right of the bar: its foot on the line of the news, its top over the edge of the bar. A tap on it shows it large; the face or the name opens the pass.
    const line = window.RIFT_FUN?.lineOf(v.excuse), tag = line ? window.RIFT_FUN.excuseCard(line, { small: true, cls: 'bar-tag', attr: window.RIFT_FUN.tagKey(line) }) : '';
    bar.classList.toggle('tagged', !!line);
    const who = `<div class="visit-who"><button type="button" class="visit-open" data-pass aria-label="${_t('店长名片')}">${H.face(v.bossSprite, v.badge?.frame, 46)}<span class="visit-name">${_t`店长 ${raw(v.name)}`} <small><span class="nowrap"><i class="coin rep"></i>${v.rep}</span> · <span class="nowrap">ID ${esc(v.code)}</span></small></span></button>${medalRow(v.badge?.medals, line ? 22 : 26)}</div>`;
    // The friend mark, or the key that asks to be friends, sits on the top edge over the face. The keys are four fixed places, so a thumb that keeps pressing 下一家 never meets another key.
    const mate = friend ? _t('<span class="visit-friend"><span class="visit-tag">好友</span></span>') : `<span class="visit-friend"><button class="pill-btn" id="visitAdd" ${asked ? 'disabled' : ''}>${asked ? _t('已申请') : '+ ' + _t('加好友')}</button></span>`;
    bar.innerHTML = `${mate}<div class="visit-top">${tag}${who}<div class="visit-news" id="visitNews">${visitNews()}</div></div>` + _t`<div class="visit-keys">
        <span><button class="pill-btn amber" id="visitHome">回自己店</button></span>
        <span><button class="pill-btn ok" id="visitOrder">点餐</button></span>
        <span><button class="pill-btn" id="visitDuel" ${featureOn('duel') ? v.duel ? '' : 'disabled' : 'hidden'}>踢馆</button></span>
        <span>${v.fromStroll ? _t('<button class="pill-btn" id="visitNext">下一家</button>') : ''}</span>
      </div>`;
    document.querySelectorAll('[data-pass]').forEach(b => { b.onclick = () => openPass(passOfShop(v)); });
    $('visitOrder').onclick = () => openView('menu');
    if ($('visitAdd')) $('visitAdd').onclick = () => requestFriend(v);
    if ($('visitNext')) $('visitNext').onclick = stroll;
    $('visitDuel').onclick = () => featureShut('duel') || duel.choose(v.uid, 'visit');
    $('visitHome').onclick = leave;
  }

  // The sign over a diner we visit, painted like its shop front: its name, large, and a welcome. A press opens the menu.
  function renderVisitSign() {
    const box = $('visitSign'), v = visiting; box.hidden = !v; if (!v) { box.innerHTML = ''; return; }
    box.innerHTML = `<button class="diner-sign big" id="visitSignKey" data-front="${v.front.styleId}" aria-label="${_t('菜单')}"><span class="sign-text"><b>${v.diner ? raw(v.diner) : _t`${raw(v.name)} 的餐厅`}</b><small>${_t('欢迎光临 · 点开看菜单')}</small></span></button>`;
    $('visitSignKey').onclick = () => openView('menu'); G.fitSign?.(box);
  }

  const tasteKey = (shop, dish) => shop.uid + ':' + dish.id;
  const starsCount = () => Date.now() >= R.learnSlowFrom;
  function learnChance(n, stars = 1) {
    const slow = starsCount() ? R.learnSlow[Math.min(R.learnSlow.length, Math.max(1, stars)) - 1] : 1;
    return n < R.learnAfter ? 0 : Math.min(R.learnMax, R.learnChance + (n - R.learnAfter) * R.learnStep / slow) / slow;
  }
  // Ordering the same dish often enough may teach its recipe.
  function tryLearn(shop, dish, roll = Math.random()) {
    const s = S(), key = tasteKey(shop, dish);
    const collection = D.UR_RECIPES.find(r => r.id === dish.id);
    if (s.learned.includes(key) || roll >= learnChance(s.tastes[key] || 0, collection ? 1 : dish.recipe.edibleStars)) return null;
    // A visit can unlock a collection recipe only once across all restaurants.
    // Use the local recipe, never ingredient counts supplied by the other shop.
    if (dish.recipe.isUR && !collection) return null;
    if (collection) {
      const known = G.state.urUnlocked ||= [];
      // Not the ultra-rare, not the boss recipes (they are in no level table), and not one the diner's level has not opened.
      if (collection.rare || collection.retired || !D.OPEN_RECIPES?.[collection.id] || G.recipeWait?.(collection.id) || known.includes(collection.id) || roll >= D.tasteRecipeChance(collection.tier)) return null;
      known.push(collection.id);
    }
    const mine = collection ? { ...collection, isUR: true, learnedFrom: shop.name }
      : { ...dish.recipe, id: Date.now() + Math.floor(Math.random() * 1000), learnedFrom: shop.name };
    for (const k of Object.keys(mine)) if (mine[k] === undefined) delete mine[k];
    if (collection) G.fameForRecipe?.(collection, mine); else G.fameForNew?.(mine, _t('学会的菜'));
    G.state.dishes.unshift(mine);
    G.state.menu[mine.id] = { active: !collection, price: D.calcSuggestedPrice(mine.edibleStars, mine.steps, mine.isUR, mine.materials) };
    s.learned.push(key); s.learnedAs[mine.id] = key;
    if (collection) {
      addMail('game', 'notice', _t`💡 领悟了菜谱「${mine.name}」`, _t('收藏菜谱已收录，可在菜单定价中上架。'));
      return mine;
    }
    addMail('game', 'notice', _t`💡 领悟了菜谱「${mine.name}」`, _t`在 ${called(shop)}吃了 ${s.tastes[key]} 次，学会了这道菜。已加入你的菜单，备齐食材即可出售。`);
    return mine;
  }
  // The player's own look, as set in the game. A guest in another diner and the player's card both use it.
  const myLook = () => G.state.bossSprite ?? 8;
  let ordering = false;
  async function order(dish) {
    if (ordering) return;                                  // two quick taps must not pass the daily limit
    ordering = true;
    try { await placeOrder(dish); } finally { ordering = false; }
  }
  async function placeOrder(dish) {
    const shop = visiting;
    if (!shop || !signedIn()) return;
    if (G.state.gold < dish.price) { G.toast(_t('金币不够')); return; }
    if (!ordersLeft(shop.uid)) { G.toast(_t`今天在这家店点了 ${R.ordersPerDay} 次，明天再来吧`); return; }
    const btn = document.querySelector(`[data-order="${CSS.escape(dish.id)}"]`);
    if (btn) btn.disabled = true;
    try {
      // The card may be old: pay the price of now, and never more than the player saw.
      const fresh = readShop(await api().shop(shop.uid)), now = fresh?.menu.find(d => d.id === dish.id);
      if (visiting !== shop) return;
      if (fresh) { shop.menu = fresh.menu; shop.rep = fresh.rep; }
      if (!now || now.price > dish.price) {
        G.toast(now ? _t`「${now.name}」现在卖 ${now.price} 金币，请再确认` : _t('这道菜已经下架')); renderView(); return;
      }
      dish = now;
      await send(shop.uid, { type: 'order', dish: dish.name, amount: dish.price });
    } catch (err) { G.toast(_t('点餐失败：') + (err?.message || _t('请稍后重试'))); if (btn) btn.disabled = false; return; }
    G.state.gold -= dish.price;
    countOrder('ordered', shop.uid); G.note?.('visit_order');
    const s = S(), key = tasteKey(shop, dish);
    s.tastes[key] = (s.tastes[key] || 0) + 1;
    const learned = tryLearn(shop, dish);
    G.save(); G.hud(); G.cue(learned ? 'loot' : 'coin');
    if (visiting === shop) life.order(dish, myLook());
    reviewing = { dish, learned };
    renderView();
  }
  // Emoji for a review. They go into the text itself, so the server and older versions need nothing new.
  const REVIEW_EMOJI = ['😋', '😍', '👍', '❤️', '🔥', '😂', '😐', '😢', '🤢', '👎'];
  // A cut in the middle of an emoji would leave half of it behind.
  const reviewText = t => clip(t, R.reviewMax).replace(/[\uD800-\uDBFF]$/, '');
  function addEmoji(box, emoji) {
    const from = box.selectionStart ?? box.value.length, to = box.selectionEnd ?? from;
    if (box.value.length - (to - from) + emoji.length > R.reviewMax) { G.toast(_t`评价最多 ${R.reviewMax} 字`); return; }
    box.setRangeText(emoji, from, to, 'end');
    G.cue('tap');
  }
  async function sendReview(text) {
    const r = reviewing, shop = visiting;
    reviewing = null;
    const msg = reviewText(text);
    if (msg && r && shop) {
      try { await send(shop.uid, { type: 'review', dish: r.dish.name, text: msg }); G.note?.('review'); G.toast(_t('评价已送给店主')); }
      catch (err) { G.toast(_t('评价没有送出：') + (err?.message || _t('请稍后重试'))); }
    }
    renderView();
  }

  // ---- Friends ----
  async function requestFriend(target) {
    const s = S();
    if (!signedIn()) return;
    if (target.uid === user().uid) { G.toast(_t('这是你自己的 ID')); return; }
    if (s.friends.some(f => f.uid === target.uid)) { G.toast(_t('已经是好友')); return; }
    const theirs = s.requests.find(r => r.uid === target.uid);
    if (theirs) { befriend(theirs, true); G.save(); G.toast(_t('已成为好友')); render(); renderVisitBar(); return; }
    try {
      await send(target.uid, { type: 'friend_req' });
      if (!s.sent.includes(target.uid)) s.sent.push(target.uid);
      G.save(); G.toast(_t('好友申请已送出'));
    } catch (err) { G.toast(_t('申请失败：') + (err?.message || _t('请稍后重试'))); }
    render(); renderVisitBar();
  }
  async function addById(code) {
    code = clip(code, 12).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 8) { G.toast(_t('ID 是 8 位英文和数字')); return; }
    if (code === myCode()) { G.toast(_t('这是你自己的 ID')); return; }
    try {
      const doc = await api().shopByCode(code, d => codeOf(d.uid || d.id) === code);
      if (!doc) { G.toast(_t('找不到这个 ID 的店长')); return; }
      await requestFriend({ uid: String(doc.uid || doc.id), code, name: clip(doc.name, 20) });
    } catch (err) { G.toast(_t('查找失败：') + (err?.message || _t('请稍后重试'))); }
  }
  function answer(uid, yes) {
    const s = S(), r = s.requests.find(x => x.uid === uid);
    if (!r) return;
    if (yes) { befriend(r, true); G.toast(_t`已和 ${r.name} 成为好友`); }
    else s.requests = s.requests.filter(x => x !== r);
    G.save(); paintBadges(); render();
  }
  async function unfriend(uid) {
    const s = S(), f = s.friends.find(x => x.uid === uid);
    if (!f || !await window.RIFT_ASK.sure({ icon: '👋', title: _t`删除好友「${f.name}」？`, yes: _t('删除'), danger: true })) return;
    s.friends = s.friends.filter(x => x !== f);
    send(uid, { type: 'friend_bye' }).catch(() => null);
    G.save(); render();
  }

  const medalRow = (ids, size) => ids?.length ? `<span class="medals">${ids.map(id => H.medal(id, size)).join('')}</span>` : '';

  // ---- One window for the menu, mail and the player's own pages ----
  const boards = window.RIFT_BOARDS.create({ G, user, raw, esc, api: () => window.RiftCloud?.ranks, visit: uid => visitFriend(uid),
    who: () => ({ uid: user().uid, code: myCode(), name: myName(), diner: G.state.dinerName || '' }), friends: () => S().friends, paint: () => G.hud(), claims: () => openView('marks'), signIn: () => connect(ranks ? 'board:' + ranks : 'board') });
  const events = window.RIFT_EVENTS.create({ G, user, boards, api: () => window.RiftCloud?.ranks, friends: () => S().friends, mail: (title, text) => addMail('game', 'notice', title, text), open: () => openView('event'), close: () => closeModal(), signIn: () => connect('event') });
  const duel = window.RIFT_DUEL.create({ G, H, user, raw, esc, api: () => window.RiftCloud?.duel, friends: () => S().friends, shop: async uid => readShop(await api().shop(uid)),
    who: () => ({ uid: user().uid, code: myCode(), name: myName(), diner: G.state.dinerName || '', look: myLook(), frame: H.badge(G.state).frame }), mail: (title, text, extra) => addMail('player', 'record', title, text, extra),
    show: () => openWindow('duel'), leave: () => closeModal() });
  // The player's own pages share one window, opened by the face in the top left corner.
  const PAGES = { me: ['meTabCard', _t('名片')], marks: ['meTabMarks', _t('成就')], board: ['meTabBoard', _t('排行')], friends: ['meTabFriends', _t('好友')] };
  function meTabs(page) {
    const tabs = $('socialTabs');
    $('socialTitle').textContent = _t('👤 个人主页');
    tabs.dataset.page = page;
    // A page that is still closed has no tab yet.
    const open = Object.entries(PAGES).filter(([id]) => !GATE[id] || featureOn(GATE[id]));
    tabs.innerHTML = `<div class="subtabs me-tabs">${open.length > 1 ? open.map(([id, [key, name]]) => `<button class="subtab-btn ${page === id ? 'active' : ''}" id="${key}" aria-pressed="${page === id}">${name}</button>`).join('') : ''}</div>`;
    if (open.length > 1) for (const [id, [key]] of open) $(key).onclick = () => { ranks = ''; openView(id); };
  }
  // The boards of one scene, opened by the key in its top right corner. The player's own page has all of them.
  const RANKS = { diner: [_t('🏆 餐厅排行'), ['fame', 'fans']], boss: [_t('🏆 首领排行'), ['boss']], codex: [_t('🏆 图鉴排行'), ['codex']] };
  let ranks = '';
  function openRanks(scene) { ranks = scene; openView('board'); }
  // Strolling, friends, boards, the claims and duels open at diner levels (D.FEATURE_LEVEL), the weekly event after three bosses.
  // Before that their keys are hidden (data-feat), and whoever gets to a page by another way is told what opens it (featureShut).
  const closedNote = text => `<div class="account-card me-closed"><b>🔒 ${G.featureNeed('rank')}</b><small>${text}</small></div>`;
  let view = null, mailTab = 'official', reviewing = null, passing = null;       // passing: whose pass is open (the page of another player)
  function openWindow(name) {
    events.leave(); if (view === 'duel' && name !== 'duel') duel.gone();
    view = name;
    if (name === 'mail') mailTab = ['game', 'official', 'player'].find(tab => unread(tab)) || 'official';
    $('socialTabs').dataset.page = view;
    $('socialModal').classList.add('open');
  }
  // The pages that wait for a feature. openView says what opens it, whoever asks: a key, a letter, a way back after signing in.
  const GATE = { duel: 'duel', friends: 'friends', board: 'rank', marks: 'rank', event: 'event' };
  function openView(name) {
    if (GATE[name] && featureShut(GATE[name])) return;
    if (name !== 'menu') reviewing = null;
    if (name === 'duel') return guest('duel') || duel.open();
    if (name === 'feedback') return guest('feedback') || (() => { openWindow(name); G.cue('tap'); renderView(); G.pageTop($('socialBody')); })();
    openWindow(name);
    G.cue('tap');
    renderView();
    G.pageTop($('socialBody'));
    if (name === 'friends') meetFriends();
    if (name === 'mail' || name === 'friends') Promise.all([poll(), name === 'mail' && pollNotices(), name === 'mail' && isGM() && pollFeedback()]).then(() => view === name && renderView());
  }
  function closeModal() { G.closeDishPic?.(); duel.gone(); $('socialModal').classList.remove('open'); view = null; reviewing = null; passing = null; paintBadges(); }

  // ---- Features that need an account. Guests see their keys too: a page shows what is behind, leads to Google and brings them back.
  // The way back is kept outside the save: signing in may load the page again, or put another save in place.
  const WAY = 'rift_way_back', WAY_KEEP = 900000;
  const JOIN = {
    stroll: { title: _t('🏪 逛街'), pic: 'social', head: _t('去别人的餐厅吃一顿'), go: _t('登录，去逛街'), lines: [_t('走进其他玩家的店，看看他们怎么布置。'), _t('同一道菜吃得够多，有机会学会它。'), _t('你的店也会有真人来吃饭，付你金币。')] },
    friends: { title: _t('🤝 好友'), pic: '', head: _t('和朋友一起开店'), go: _t('登录，去加好友'), lines: [_t('输入 ID 加好友，随时拜访对方的餐厅。'), _t('和好友比图鉴、名声、首领和人气。'), _t('逛街时遇到喜欢的店，也能向店主申请。')] },
    duel: { title: _t('🔪 踢馆'), pic: 'duel', head: _t('和别的店长比刀工'), go: _t('登录，去踢馆'), lines: [_t('三回合互切豆腐，切得越接近两半，分越高。'), _t('赢了，拿走对方押上的名声。'), _t('第一次来可以先练习，一步步教你，名声不变。')] },
    feedback: { title: _t('💬 反馈给店长'), pic: '', head: _t('把你的想法直接寄给店长'), go: _t('登录，写反馈'), lines: [_t('可回报 Bug、提建议，或写下你的愿望清单。'), _t('可选附一张截图，所有反馈会直接进入店长信箱。'), _t('登录后自动带回你写到一半的内容。')] }
  };
  let back = null, joinTo = '', tries = 0;
  try { const kept = JSON.parse(localStorage.getItem(WAY)); if (kept && typeof kept.to === 'string') back = kept; } catch {}
  function setBack(to) {
    if (!to && !back) return;
    back = to ? { to, at: Date.now() } : null;
    try { if (back) localStorage.setItem(WAY, JSON.stringify(back)); else localStorage.removeItem(WAY); } catch {}
  }
  // True when the player has to sign in first; the page that says so is open then.
  function guest(to) {
    if (signedIn()) return false;
    if (G.account().googleLinked && !window.RiftCloud?.known) G.toast(_t('正在连接游戏账户，请稍后再点'));      // signed in last time, and the answer is still on its way
    else { joinTo = to; openWindow('join'); G.cue('tap'); renderView(); G.pageTop($('socialBody')); }
    return true;
  }
  // Straight from the tap to Google, see googleSignIn in app.js. Whoever gives up there stays on the page.
  async function connect(to) {
    const mine = ++tries;
    setBack(to);
    if (!await G.signIn(false) && mine === tries) setBack(null);
    goBack();
  }
  // Once it is settled which progress goes on, and never into a fight.
  function goBack() {
    if (!back) return;
    if (back.to === 'move' && view === 'move' && signedIn()) return setBack(null);      // it stayed open, perhaps over the cover
    if (!(Math.abs(Date.now() - back.at) < WAY_KEEP)) return setBack(null);
    if (!signedIn() || !G.synced || !G.entered || G.fighting) return;
    const [to, scene] = back.to.split(':');
    setBack(null); G.closeAccount();
    if (to === 'stroll') { closeModal(); stroll(); }
    else if (to === 'board') { ranks = Object.hasOwn(RANKS, scene || '') ? scene : ''; openView('board'); }
    else if (['friends', 'duel', 'event', 'mail', 'feedback', 'move'].includes(to)) { openView(to); if (to === 'mail') { mailTab = 'player'; renderMail(); } }
  }
  function drawJoin(to) {
    const j = JOIN[to], src = j.pic ? `./art/help/${window.RIFT_I18N?.lang === 'en' ? 'en' : 'zh'}/${j.pic}.jpg` : './art/cover.jpg', wait = signedIn();
    $('socialBody').innerHTML = `<div class="join-page"><img class="join-pic ${to}" src="${src}" alt=""><b>${j.head}</b><ul>${j.lines.map(l => `<li>${l}</li>`).join('')}</ul></div>`;
    $('socialFoot').innerHTML = `<div class="join-foot"><button class="pill-btn ok" id="joinGo" ${wait && !G.choosing ? 'disabled' : ''}>${!wait ? 'G ' + j.go : G.choosing ? _t('选择要玩哪份进度') : _t('正在读取账户进度…')}</button>
      <small>${_t('用 Google 账户登录，完成后直接回到这里。现在的进度会保留；如果账户里已有别的进度，会先让你选。')}</small></div>`;
    $('joinGo').onclick = () => signedIn() ? G.openAccount('account') : connect(to);
  }
  // ---- Moving to the new address: nothing a device stores goes along, so the progress travels in the account or over the clipboard.
  // A guest copies only after installing there, because copying the address would take its place on the clipboard.
  let moveSaid = '', moving = false;
  // An installed game on an iPhone opens links in a sheet of its own, where adding to the home screen may be missing. From iOS 17 on
  // this address form goes to Safari itself; Apple does not document it, so the line under the keys always offers the copied address.
  const UA = navigator.userAgent || '', IOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const inBrowser = url => IOS && Number(UA.match(/ OS (\d+)_/)?.[1]) >= 17 && navigator.standalone ? { href: 'x-safari-' + url, more: '' } : { href: url, more: ' target="_blank" rel="noopener"' };
  function renderMove() {
    const home = window.RIFT_NEW_HOME, inn = signedIn(), say = moveSaid ? `<p class="move-say" role="status">${moveSaid}</p>` : '';
    const step = (n, text, more = '') => `<li class="install-step"><span class="step-num">${n}</span><div>${text}${more}</div></li>`;
    const link = inBrowser(home), hint = IOS ? _t('要在 Safari 里安装。没有跳到 Safari？点「复制网址」，到 Safari 粘贴打开。') : /Android/.test(UA) ? _t('要在 Chrome 里安装。没有跳到 Chrome？点「复制网址」，到 Chrome 粘贴打开。') : '';
    const install = `<div class="move-keys"><a class="pill-btn ok" href="${esc(link.href)}"${link.more}>${_t('打开新地址')}</a><button class="pill-btn" id="moveUrl">${_t('复制网址')}</button></div>${hint ? `<small class="move-hint">${hint}</small>` : ''}`;
    const end = _t('看到进度都在，就可以删掉旧图标，以后只从新图标玩。');
    $('socialTitle').textContent = _t('🏠 搬到新地址'); $('socialTabs').innerHTML = '';
    $('socialBody').innerHTML = `<div class="move-page"><b>${esc(home.replace(/^https:\/\/|\/$/g, ''))}</b>
      <p>${_t('要重新安装一次，快捷方式也要重新设置。照着做，进度不会丢。')}</p>
      <ol class="install-steps">${inn
        ? step(1, _t('把最新进度存进账户。'), `<div class="move-keys"><button class="pill-btn ok" id="moveSync" ${moving ? 'disabled' : ''}>${G.choosing ? _t('选择要玩哪份进度') : moving ? _t('同步中…') : _t('立即同步')}</button></div>${say}`)
          + step(2, _t('打开新地址，照那里的步骤安装。'), install) + step(3, _t('打开新图标，用同一个 Google 账户登录。')) + step(4, end)
        : step(1, _t('打开新地址，照那里的步骤安装。'), install)
          + step(2, _t('装好后回到这里，点「复制进度」。'), `<div class="move-keys"><button class="pill-btn ok" id="moveCopy">${_t('复制进度')}</button></div>${say}`)
          + step(3, _t('打开新图标，在封面点「带入旧进度」。')) + step(4, end)}</ol></div>`;
    $('socialFoot').innerHTML = inn ? '' : `<div class="join-foot"><button class="pill-btn" id="moveSign">${_t('G 改用 Google 登录来搬')}</button><small>${_t('登录后进度存进账户，到新地址登录就有，不用复制。')}</small></div>`;
    const tell = text => { moveSaid = text; if (view === 'move') renderMove(); };
    const copy = async text => { try { await navigator.clipboard.writeText(text); return true; } catch { await window.RIFT_ASK.text({ title: _t('请全选并复制'), value: text, lines: true, yes: _t('好了') }); return false; } };
    $('moveUrl').onclick = async () => { if (await copy(home)) G.toast(_t('网址已复制，请在浏览器里打开')); };
    if (inn) $('moveSync').onclick = async () => {
      if (G.choosing) { closeModal(); return G.openAccount('account'); }
      moving = true; tell('');
      let done = false; try { done = await G.syncAll(); } catch {}
      moving = false; tell(done ? _t('✅ 已存进账户，可以搬了。') : G.choosing ? '' : _t('还没存好。请检查网络，再点一次。'));
    };
    else {
      $('moveCopy').onclick = async () => { if (await copy(G.saveText())) tell(_t('✅ 已复制。现在打开新图标，点「带入旧进度」。')); };
      $('moveSign').onclick = () => { moveSaid = ''; connect('move'); };
    }
  }
  const render = () => { if ($('socialModal').classList.contains('open')) renderView(); };
  function renderView() {
    $('socialTabs').dataset.page = view; $('socialFoot').innerHTML = '';
    if (view === 'join') { $('socialTitle').textContent = JOIN[joinTo].title; $('socialTabs').innerHTML = ''; drawJoin(joinTo); }
    else if (view === 'mail') renderMail();
    else if (view === 'feedback') renderFeedback();
    else if (view === 'move') renderMove();
    else if (view === 'friends') renderFriends();
    else if (view === 'menu') renderMenu();
    else if (view === 'duel') duel.draw();
    else if (view === 'me') renderMe();
    else if (view === 'pass') renderPass();
    else if (view === 'marks') renderMarks();
    else if (view === 'board' || view === 'event') {
      if (view === 'board' && !ranks) meTabs(view);
      else { $('socialTitle').textContent = view === 'event' ? _t('🌀 本周活动') : RANKS[ranks][0]; $('socialTabs').innerHTML = ''; }
      if (view === 'event') events.open();
      else if (!H.isOpen(G.state)) boards.closed(ranks && RANKS[ranks][1], '🔒 ' + G.featureNeed('rank'), _t('和好友、全部玩家比图鉴、名声、首领和人气。'));
      else boards.open(ranks && RANKS[ranks][1], ranks === 'boss' && window.RIFT_ADVENTURE.BOSSES[G.state.adv?.raid || 0]?.key);
    }
  }
  const when = at => { const d = new Date(at); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

  function compressFeedbackImage(file) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type || '')) return reject(new Error('type'));
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('load'));
        img.onload = () => {
          const encode = (maxSide, quality) => {
            const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round((img.width || 1) * scale));
            c.height = Math.max(1, Math.round((img.height || 1) * scale));
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            return c.toDataURL('image/jpeg', quality);
          };
          let out = encode(960, 0.72);
          if (out.length > 220000) out = encode(960, 0.55);
          if (out.length > 245000) out = encode(720, 0.55);
          if (out.length > FB_IMG_MAX) return reject(new Error('size'));
          resolve(out);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  async function submitFeedback() {
    const apiFb = window.RiftCloud?.feedback;
    if (!signedIn() || !apiFb) return guest('feedback');
    const text = clip(fbDraft.text, FB_MAX);
    if (!text) return G.toast(_t('先写几句话再送出'));
    if (fbSending) return;
    if (fbSentAt && Date.now() - fbSentAt < FB_COOL) return G.toast(_t('刚发过一条，请稍等几秒再发'));
    fbSending = true;
    const btn = $('fbSend'); if (btn) btn.disabled = true;
    try {
      const payload = {
        kind: Object.hasOwn(FB_KINDS, fbDraft.kind) ? fbDraft.kind : 'bug',
        text,
        ...(fbImage ? { image: fbImage } : {}),
        fromCode: myCode(),
        fromName: myName(),
        ...(G.state.dinerName ? { diner: clip(G.state.dinerName, 40) } : {}),
        version: clip(G.version || '0', 16),
        lang: window.RIFT_I18N?.lang === 'en' ? 'en' : 'zh',
        floor: int(G.state.floor, 0, 50),
        rep: int(G.state.rep, 0, 1e9),
        ua: clip(navigator.userAgent || '', 120)
      };
      await apiFb.send(payload);
      fbSentAt = Date.now();
      clearFbDraft();
      G.cue('loot');
      G.toast(_t('已寄给店长信箱，谢谢你的反馈！'));
      closeModal();
      if (isGM()) pollFeedback();
    } catch {
      G.toast(_t('送出失败，请稍后重试'));
    } finally {
      fbSending = false;
      if ($('fbSend')) $('fbSend').disabled = !clip(fbDraft.text, FB_MAX);
    }
  }
  function renderFeedback() {
    $('socialTitle').textContent = _t('💬 反馈给店长');
    $('socialTabs').innerHTML = '';
    if (!signedIn()) return drawJoin('feedback');
    const cur = FB_KINDS[fbDraft.kind] || FB_KINDS.bug;
    $('socialBody').innerHTML = `<div class="fb-form">
      <div class="fb-kinds" role="group" aria-label="${_t('反馈类型')}">${Object.entries(FB_KINDS).map(([k, info]) => `<button type="button" class="fb-kind-btn${fbDraft.kind === k ? ' active' : ''}" data-fb-kind="${k}" aria-pressed="${fbDraft.kind === k}"><span>${info.ico}</span><b>${info.name}</b></button>`).join('')}</div>
      <div class="fb-box">
        <textarea class="fb-text" id="fbText" maxlength="${FB_MAX}" rows="5" placeholder="${esc(cur.hint)}">${esc(fbDraft.text)}</textarea>
        <div class="fb-count" id="fbCount">${fbDraft.text.length} / ${FB_MAX}</div>
      </div>
      <div class="fb-img-box">
        <input type="file" accept="image/*" id="fbFile" hidden />
        ${fbImage ? `<div class="fb-thumb-wrap"><img class="fb-thumb" src="${esc(fbImage)}" alt="${_t('反馈截图')}" /><button type="button" class="pill-btn danger" id="fbDropImg">${_t('移除')}</button></div>`
          : `<button type="button" class="pill-btn" id="fbPickImg">${_t('📷 附一张截图（可选）')}</button>`}
      </div>
      <small class="fb-auto-hint">${_t('会自动附上游戏版本与基础界面信息，方便定位。')}</small>
    </div>`;
    $('socialFoot').innerHTML = `<button type="button" class="pill-btn ok fb-send-btn" id="fbSend" ${clip(fbDraft.text, FB_MAX) && !fbSending ? '' : 'disabled'}>${_t('送出反馈')}</button>`;
    const ta = $('fbText'), cnt = $('fbCount'), sendBtn = $('fbSend');
    if (ta) ta.oninput = () => {
      fbDraft.text = ta.value.slice(0, FB_MAX);
      saveFbDraft();
      if (cnt) cnt.textContent = `${fbDraft.text.length} / ${FB_MAX}`;
      if (sendBtn) sendBtn.disabled = !clip(fbDraft.text, FB_MAX) || fbSending;
    };
    document.querySelectorAll('[data-fb-kind]').forEach(b => b.onclick = () => {
      const k = b.dataset.fbKind;
      if (!Object.hasOwn(FB_KINDS, k)) return;
      fbDraft.kind = k;
      saveFbDraft();
      if (ta) ta.placeholder = FB_KINDS[k].hint;
      document.querySelectorAll('[data-fb-kind]').forEach(el => {
        const on = el.dataset.fbKind === k;
        el.classList?.toggle('active', on);
        el.setAttribute?.('aria-pressed', String(on));
      });
    });
    if ($('fbPickImg') && $('fbFile')) {
      $('fbPickImg').onclick = () => $('fbFile').click();
      $('fbFile').onchange = async e => {
        const file = e.target?.files?.[0];
        if (!file) return;
        try {
          fbImage = await compressFeedbackImage(file);
          if (view === 'feedback') renderFeedback();
        } catch {
          G.toast(_t('图片太大或无法读取，请换一张再试'));
        }
      };
    }
    if ($('fbDropImg')) $('fbDropImg').onclick = () => { fbImage = ''; renderFeedback(); };
    if (sendBtn) sendBtn.onclick = submitFeedback;
  }
  function openFbZoom(src) {
    if (!src || !/^data:image\/(jpeg|webp|png);base64,/.test(src)) return;
    document.querySelector('.fb-zoom')?.remove();
    const wrap = document.createElement('div');
    wrap.className = 'fb-zoom';
    wrap.innerHTML = `<img src="${esc(src)}" alt="${_t('反馈截图')}" /><button type="button" class="pill-btn amber">${_t('关闭')}</button>`;
    wrap.onclick = () => wrap.remove();
    document.body.appendChild(wrap);
  }
  function renderMail() {
    $('socialTitle').textContent = _t('📮 信息');
    const gm = isGM(), tabs = gm ? { ...TABS, feedback: _t('反馈') } : { ...TABS };
    if (mailTab === 'feedback' && !gm) mailTab = 'official';
    G.pageTop($('socialBody'), mailTab);
    const fbMode = mailTab === 'feedback' && gm;
    const toolsHtml = fbMode
      ? `<div class="mail-tools fb-mail-tools"><div class="fb-mail-filter">${[['all', _t('全部')], ...Object.entries(FB_KINDS).map(([k, info]) => [k, `${info.ico} ${info.name}`])].map(([k, lbl]) => `<button type="button" class="pill-btn${gmFbFilter === k ? ' amber' : ''}" data-fb-filter="${k}">${lbl}</button>`).join('')}</div><button type="button" class="pill-btn" id="fbRefresh">${_t('刷新')}</button></div>`
      : `<div class="mail-tools"><button class="pill-btn" id="mailOpenAll">${_t('一键打开')}</button><button class="pill-btn danger" id="mailClear">${_t('一键清空')}</button></div>`;
    $('socialTabs').innerHTML = `<div class="subtabs">${Object.entries(tabs).map(([k, name]) => {
      const n = unread(k);
      return `<button class="subtab-btn ${k === mailTab ? 'active' : ''}" data-mtab2="${k}">${name}${n ? ` <span class="badge-num">${n}</span>` : ''}</button>`;
    }).join('')}</div>${toolsHtml}`;
    document.querySelectorAll('[data-mtab2]').forEach(b => b.onclick = () => { mailTab = b.dataset.mtab2; renderMail(); if (mailTab === 'feedback' && gm) pollFeedback(); });
    if (fbMode) {
      const shown = gmFeedback.filter(f => gmFbFilter === 'all' || f.kind === gmFbFilter);
      $('socialBody').innerHTML = shown.length ? shown.map(f => {
        const info = FB_KINDS[f.kind] || FB_KINDS.bug, open = gmFbOpen.has(f.id), st = f.status || 'new';
        const stLabel = FB_STATUS[st] || FB_STATUS.new;
        return `<div class="mail-item fb-mail-item ${st === 'new' ? 'unread' : ''} ${st === 'done' ? 'done' : ''} ${open ? 'open' : ''}" data-fb-id="${esc(f.id)}">
          <button class="mail-head" data-fb-open="${esc(f.id)}"><span class="mail-dot"></span><span class="fb-kind-tag">${info.ico} ${info.name}</span><span class="mail-title">${raw(f.fromName || _t('匿名店长'))}</span><em class="fb-status ${esc(st)}">${stLabel}</em><small>${when(f.at)}</small></button>
          ${open ? `<div class="mail-text fb-mail-text"><div class="fb-mail-body">${raw(f.text)}</div>${f.image ? `<button type="button" class="fb-mail-img-btn" data-fb-zoom="${esc(f.id)}"><img class="fb-mail-img" src="${esc(f.image)}" alt="${_t('反馈截图')}" /></button>` : ''}<div class="fb-mail-meta">ID ${esc(f.fromCode || '')}${f.diner ? ` · ${raw(f.diner)}` : ''} · v${esc(f.version || '?')} · Lv.${(int(f.floor, 0, 50) + 1)} · ${esc(f.lang || 'zh')}</div><div class="fb-mail-actions"><button type="button" class="pill-btn ${st === 'done' ? '' : 'ok'}" data-fb-mark="${esc(f.id)}" data-fb-next="${st === 'done' ? 'read' : 'done'}">${st === 'done' ? _t('重新打开') : _t('标为已处理')}</button></div></div>` : ''}
        </div>`;
      }).join('') : `<div class="social-empty">${_t('暂时没有玩家反馈。')}</div>`;
      document.querySelectorAll('[data-fb-filter]').forEach(b => b.onclick = () => { gmFbFilter = b.dataset.fbFilter; renderMail(); });
      if ($('fbRefresh')) $('fbRefresh').onclick = () => pollFeedback();
      document.querySelectorAll('[data-fb-open]').forEach(b => b.onclick = () => {
        const id = b.dataset.fbOpen, item = gmFeedback.find(x => x.id === id);
        if (gmFbOpen.has(id)) gmFbOpen.delete(id);
        else {
          gmFbOpen.add(id);
          if (item && item.status === 'new') {
            item.status = 'read';
            window.RiftCloud?.feedback?.mark(id, 'read').catch(() => null);
          }
        }
        renderMail(); paintBadges();
      });
      document.querySelectorAll('[data-fb-zoom]').forEach(b => b.onclick = () => {
        const item = gmFeedback.find(x => x.id === b.dataset.fbZoom);
        if (item?.image) openFbZoom(item.image);
      });
      document.querySelectorAll('[data-fb-mark]').forEach(b => b.onclick = () => {
        const id = b.dataset.fbMark, next = b.dataset.fbNext, item = gmFeedback.find(x => x.id === id);
        if (!item) return;
        item.status = next;
        window.RiftCloud?.feedback?.mark(id, next).catch(() => G.toast(_t('更新失败，请稍后重试')));
        renderMail(); paintBadges();
      });
      return;
    }
    const list = S().mail.filter(m => m.tab === mailTab && shown(m));
    for (const m of list) [...(m.names || []), ...[...String(m.title).matchAll(/「([^」]+)」/g)].map(q => q[1])].forEach(n => _t.own?.(n));
    const empty = mailTab === 'player' && !signedIn() ? _t('登录 Google 游戏账户后，可收到其他玩家的通知、记录和评价。') : _t('没有信息。');
    $('socialBody').innerHTML = list.length ? list.map(m => _t`
      <div class="mail-item ${m.read ? '' : 'unread'} ${m.open ? 'open' : ''}" data-mail="${esc(m.id)}">
        <button class="mail-head" data-mopen="${esc(m.id)}"><span class="mail-dot"></span><span class="mail-title">${m.tab === 'official' ? raw(m.title) : esc(m.title)}</span><small>${when(m.at)}</small></button>
        ${m.open ? `<div class="mail-text">${((m.kind === 'review' || m.tab === 'official') && m.text ? raw(m.text) : esc(m.text)) || _t('（没有内容）')}</div>${LEAD[m.go] ? `<button class="pill-btn ok mail-go" data-mgo="${m.go}">${LEAD[m.go][0]}</button>` : ''}` : ''}
        <button class="mail-x" data-mdel="${esc(m.id)}" aria-label="删除">✕</button>
      </div>`).join('') : `<div class="social-empty">${empty}</div>${mailTab === 'player' && !signedIn() ? `<button class="pill-btn ok" id="mailSign">${_t('使用 Google 登录')}</button>` : ''}`;
    if ($('mailSign')) $('mailSign').onclick = () => connect('mail');
    $('mailOpenAll').onclick = () => { openAll(mailTab); S().mail.forEach(m => { if (m.tab === mailTab) m.open = true; }); G.save(); renderMail(); paintBadges(); };
    $('mailClear').onclick = async () => { if (!list.length || !await window.RIFT_ASK.sure({ icon: '🗑️', title: _t`清空「${tabs[mailTab]}」里的 ${list.length} 条信息？`, yes: _t('清空'), danger: true })) return; clearTab(mailTab); G.save(); renderMail(); paintBadges(); };
    document.querySelectorAll('[data-mopen]').forEach(b => b.onclick = () => {
      const m = S().mail.find(x => x.id === b.dataset.mopen); if (!m) return;
      m.open = !m.open; openMail(m.id); G.save(); renderMail(); paintBadges();
    });
    document.querySelectorAll('[data-mgo]').forEach(b => b.onclick = () => LEAD[b.dataset.mgo][1]());
    document.querySelectorAll('[data-mdel]').forEach(b => b.onclick = () => { removeMail(b.dataset.mdel); G.save(); renderMail(); paintBadges(); });
  }

  // The tag of a friend at the right of the name, as high as the lines from the name to the medals; the id was checked when it was saved, and is looked up again here.
  const friendFace = f => `<button type="button" class="friend-face" data-fpass="${esc(f.uid)}" aria-label="${_t('店长名片')}">${H.face(f.look, H.readBadge(f.badge).frame, 46)}</button>`;
  const friendTag = f => { const l = window.RIFT_FUN?.lineOf(f.excuse); return l ? window.RIFT_FUN.excuseCard(l, { small: true, attr: window.RIFT_FUN.tagKey(l), cls: 'friend-tag' }) : ''; };
  function renderFriends() {
    const s = S();
    meTabs('friends');
    if (!signedIn()) return drawJoin('friends');
    $('socialBody').innerHTML = `
      <div class="friend-pass">
        <div class="friend-pass-top"><div class="uid-row"><span>${_t('我的 ID：')}<b>${esc(myCode())}</b></span><button class="pill-btn" id="copyMyId">${_t('复制')}</button></div></div>
        <div class="friend-pass-add"><div class="friend-add"><input id="friendIdInput" maxlength="8" placeholder="${_t('输入好友 ID')}" autocomplete="off" autocapitalize="characters" /><button class="pill-btn ok" id="friendAdd">${_t('申请')}</button></div></div>
      </div>
      ${s.requests.length ? _t`<div class="social-sub">好友申请（${s.requests.length}）</div>` + s.requests.map(r => _t`
        <div class="friend-card"><div><b>${raw(r.name)}</b><small>ID ${esc(r.code)}</small></div>
          <div class="friend-keys"><button class="pill-btn ok" data-fyes="${esc(r.uid)}">同意</button><button class="pill-btn" data-fno="${esc(r.uid)}">拒绝</button></div></div>`).join('') : ''}
      <div class="social-sub">${_t`我的好友（${s.friends.length}）`}</div>
      ${s.friends.length ? s.friends.map(f => _t`
        <div class="friend-card">${friendFace(f)}<div class="friend-who"><b>${raw(f.name)}</b>${D.DINER_NAME.read(f.diner) ? `<small>🏪 ${raw(D.DINER_NAME.read(f.diner))}</small>` : ''}<small>ID ${esc(f.code)}${f.rep !== undefined ? ` · <span class="nowrap"><i class="coin rep"></i>${f.rep}</span>` : ''}</small>${medalRow(H.readBadge(f.badge).medals, 26) + friendTag(f)}</div>
          <div class="friend-keys"><button class="pill-btn ok" data-fgo="${esc(f.uid)}">拜访餐厅</button><button class="pill-btn danger" data-fdel="${esc(f.uid)}">删除</button></div></div>`).join('')
        : _t('<div class="social-empty">还没有好友。输入 ID 申请，或在逛街时向店主申请。</div>')}
      ${s.sent.length ? _t`<div class="social-note">已送出 ${s.sent.length} 个申请，等待对方同意。</div>` : ''}`;
    $('copyMyId').onclick = () => {
      const id = myCode();
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(id).then(() => G.toast(_t('已复制 ID ') + id)).catch(() => G.toast(_t('ID：') + id));
      else G.toast(_t('ID：') + id);
    };
    $('friendAdd').onclick = () => addById($('friendIdInput').value);
    document.querySelectorAll('[data-fyes]').forEach(b => b.onclick = () => answer(b.dataset.fyes, true));
    document.querySelectorAll('[data-fno]').forEach(b => b.onclick = () => answer(b.dataset.fno, false));
    document.querySelectorAll('[data-fgo]').forEach(b => b.onclick = () => visitFriend(b.dataset.fgo));
    document.querySelectorAll('[data-fpass]').forEach(b => b.onclick = () => { const f = S().friends.find(x => x.uid === b.dataset.fpass); if (f) openPass(passOfFriend(f)); });
    document.querySelectorAll('[data-fdel]').forEach(b => b.onclick = () => unfriend(b.dataset.fdel));
  }

  function renderMenu() {
    const shop = visiting;
    if (!shop) { closeModal(); return; }
    const s = S();
    $('socialTitle').textContent = _t`🍽️ ${shop.diner || shop.name} 的菜单`;
    G.pageTop($('socialBody'), reviewing ? 'review' : 'menu');
    $('socialTabs').innerHTML = '';
    if (reviewing) {
      const r = reviewing;
      $('socialBody').innerHTML = `
        <div class="review-pass">
          <div class="review-pass-top">
            <div class="review-dish">${_t`你吃了「${esc(r.dish.name)}」，支付 ${G.COIN}${r.dish.price}。`}</div>
            ${r.learned?.isUR ? `<div class="review-learned">${_t('收藏菜谱已收录，可在菜单定价中上架。')}</div>` : r.learned ? `<div class="review-learned">${_t('💡 你领悟了这道菜的菜谱！已加入你的菜单。')}</div>` : ''}
          </div>
          <div class="review-pass-body">
            <textarea id="reviewText" maxlength="${R.reviewMax}" rows="3" placeholder="${_t`写一句评价给店主（最多 ${R.reviewMax} 字）`}"></textarea>
            <div class="review-emoji" role="group" aria-label="${_t('表情')}">${REVIEW_EMOJI.map(e => `<button type="button" class="pill-btn" data-emoji="${e}">${e}</button>`).join('')}</div>
            <div class="review-actions"><button class="pill-btn ok" id="reviewSend">${_t('送出评价')}</button><button class="pill-btn" id="reviewSkip">${_t('不写了')}</button></div>
          </div>
        </div>`;
      document.querySelectorAll('[data-emoji]').forEach(b => {
        b.onpointerdown = e => e.preventDefault();          // the text box keeps its cursor, and a phone's keyboard stays as it is
        b.onclick = () => addEmoji($('reviewText'), b.dataset.emoji);
      });
      $('reviewSend').onclick = () => sendReview($('reviewText').value);
      $('reviewSkip').onclick = () => sendReview('');
      return;
    }
    const left = ordersLeft(shop.uid), waits = d => D.UR_RECIPES.some(r => r.id === d.id) ? G.recipeWait?.(d.id) || 0 : 0;   // the level a collection recipe waits for
    $('socialBody').innerHTML = shop.menu.length ? `<div class="vmenu-head"><span class="vmenu-bal">${G.COIN}<b>${G.D.money(G.state.gold)}</b></span><span class="vmenu-left">${_t`今日可点 ${left} / ${R.ordersPerDay} 次`}</span></div>` + shop.menu.map((d, i) => {
      const key = tasteKey(shop, d), n = s.tastes[key] || 0, known = s.learned.includes(key);
      return `<div class="friend-card dish-card"><button class="plate-zoom" data-zoom-plate="${i}" aria-label="${_t('放大看')} · ${esc(d.name)}"><canvas data-plate="${i}" data-size="76"></canvas></button>` + _t`<div><b>${esc(d.name)}</b>${G.starCorner(d.recipe)}<small>已点 ${n} 次${known ? _t(' · 已领悟') : waits(d) ? ' · ' + _t`扩建到 ${waits(d)} 级才学得会` : ''}</small></div>
        <button class="pill-btn ok" data-order="${esc(d.id)}" ${!left || G.state.gold < d.price ? 'disabled' : ''}>${G.COIN}${d.price}</button></div>`;
    }).join('') + `<div class="duel-foot-note">${starsCount() ? _t('同一道菜吃得够多，有机会领悟它的菜谱。星级越高越难。') : _t('同一道菜吃得够多，有机会领悟它的菜谱。')}</div>` : _t('<div class="social-empty">这家店今天没有上架的菜。</div>');
    window.Plating?.fill($('socialBody'), i => { const r = shop.menu[i]?.recipe; return r && { ...r, methods: window.RIFT_VISIT.methodsOf(r) }; });
    document.querySelectorAll('[data-zoom-plate]').forEach(b => b.onclick = () => {
      const d = shop.menu[b.dataset.zoomPlate];
      if (d) G.showDishPic({ ...d.recipe, name: d.name }, window.RIFT_VISIT.methodsOf(d.recipe));
    });
    document.querySelectorAll('[data-order]').forEach(b => b.onclick = () => order(shop.menu.find(d => d.id === b.dataset.order)));
  }

  // ---- The player's card: face, frame, three medals and how far the game has come ----
  const amount = (m, n) => m.low ? _t`${Number(n).toFixed(1)} 秒` : Math.floor(n).toLocaleString('en-US');
  const faceOf = (frame, size) => H.face(myLook(), frame, size);
  // One drawing of the pass for the own page and for the page of another player, so that they cannot drift apart.
  // face: the picture; name, diner, code: plain text (shown as typed); medals: html; facts: [[label, value]]; actions: the keys of the own page;
  // hang: a tag that hangs over the top edge (own page); line: a line of fun.js, shown in full beside the medals, its words readable on it, with the boss it was won from (the page of another player).
  function passHtml({ face, name, diner = '', code = '', medals = '', facts = [], actions = '', hang = '', line = null }) {
    const tag = line ? window.RIFT_FUN.excuseCard(line, { small: true, attr: window.RIFT_FUN.tagKey(line), cls: 'pass-tag' }) : '';
    return `<div class="me-pass-wrap${hang ? ' marked' : ''}">${hang}
      <div class="me-pass">
        <div class="me-face">${face}<div class="me-head-text"><b>${raw(name)}</b>${diner ? `<span class="me-diner">🏪 ${raw(diner)}</span>` : ''}${code ? `<span class="me-id">ID ${esc(code)}</span>` : ''}</div></div>
        <div class="me-paper${line ? ' with-tag' : ''}">${line ? `<div class="pass-side"><div class="me-medals">${medals}</div><small class="pass-from">${_t`打赢${line.name}，才说得出口`}</small></div>${tag}` : `<div class="me-medals">${medals}</div>`}${actions}</div>
        ${facts.length ? `<div class="me-stats c${Math.min(facts.length, 3)}">${facts.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('')}</div>` : ''}
      </div></div>`;
  }
  // What the page of another player needs, from a diner we stand in or from a friend of the list.
  const passOfShop = v => ({ name: v.name, diner: v.diner, code: v.code, rep: v.rep, floor: v.floor, look: v.bossSprite, badge: v.badge, excuse: v.excuse });
  const passOfFriend = f => ({ name: f.name, diner: D.DINER_NAME.read(f.diner), code: f.code, rep: f.rep, floor: f.floor, look: f.look, badge: f.badge, excuse: f.excuse });
  function openPass(who) { passing = who; openView('pass'); }
  function renderPass() {
    const p = passing;
    if (!p) { closeModal(); return; }
    const badge = H.readBadge(p.badge), line = window.RIFT_FUN?.lineOf(p.excuse);
    $('socialTitle').textContent = _t('👤 店长名片');
    $('socialTabs').innerHTML = '';
    const facts = [];
    if (Number.isFinite(p.rep)) facts.push([_t('名声'), Math.floor(p.rep).toLocaleString('en-US')]);
    if (Number.isInteger(p.floor)) facts.push([_t('餐厅扩建'), `${p.floor} / ${D.FLOORS.length - 1}`]);
    $('socialBody').innerHTML = passHtml({ face: H.face(p.look ?? 8, badge.frame, 76), name: p.name, diner: p.diner, code: p.code, medals: medalRow(badge.medals, 34), facts, line });
  }
  function renderMe() {
    const st = G.state, book = G.codexBook(true), frames = H.look(st, book).filter(m => m.frame), h = H.of(st);
    const facts = [[_t('名声'), Math.floor(st.rep || 0).toLocaleString('en-US')], [_t('图鉴'), `${book.got} / ${book.total}`], [_t('餐厅扩建'), `${st.floor} / ${D.FLOORS.length - 1}`],
      [_t('探索等级'), 'Lv.' + st.exploreLv], [_t('战斗等级'), 'Lv.' + window.RIFT_ADVENTURE.combatLevelInfo(st.adv?.bxp).lv], [_t('成就'), `${Object.keys(h.got).length} / ${H.MARKS.length}`]];
    // The bookmark of the excuse on the lips (借口录, fun.js) hangs over the top right edge of the pass, its foot level with the foot of the frame (the page makes the room above by a margin). A tap shows it large, with a key to the book. Nothing while none is owned.
    const lines = window.RIFT_FUN?.book(st).lines || [], lips = lines.find(l => l.on) || lines[0];
    const mark = lips ? window.RIFT_FUN.excuseCard(lips, { on: true, small: true, cls: 'me-mark', attr: `data-book="${lips.id}" aria-label="${_t('借口录')}"` }) : '';
    meTabs('me');
    $('socialBody').innerHTML = passHtml({
      face: faceOf(h.frame, 76), name: myName(), diner: st.dinerName || '', code: signedIn() ? myCode() : '', hang: mark, facts,
      medals: medalRow(h.show, 34) || `<small>${_t('领取勋章后，会展示在这里。')}</small>`,
      actions: `<div class="me-actions"><button class="pill-btn" id="meLook">${_t('更换造型')}</button><button class="pill-btn" id="meDiner">${st.dinerName ? _t('改餐馆名') : _t('起餐馆名')}</button><button class="pill-btn" id="meAccount">${_t('昵称与账户')}</button></div>`
    }) + `
      <div class="social-sub">${_t`头像框 ${frames.filter(m => m.got).length} / ${frames.length}`}</div>
      <div class="frame-grid"><button class="frame-pick ${h.frame ? '' : 'on'}" data-frame="" aria-pressed="${!h.frame}">${faceOf('', 56)}<small>${_t('不戴框')}</small></button>${frames.map(m =>
        `<button class="frame-pick ${h.frame === m.id ? 'on' : ''} ${m.got ? '' : 'locked'}" data-frame="${m.id}" aria-pressed="${h.frame === m.id}">${faceOf(m.id, 56)}<small>${m.name}</small></button>`).join('')}</div>
      <div class="social-note">${_t('好友列表、排行和来访的玩家会看到这张名片。头像就是老板造型。头像框和勋章不影响任何数值，得到后永久保留。')}${lips ? ' ' + _t('挂在嘴边的借口，来访的玩家和好友也看得到。') : ''}</div>`;
    $('meLook').onclick = () => { closeModal(); G.openLook(); };
    $('meDiner').onclick = () => G.nameDiner();
    $('meAccount').onclick = () => { closeModal(); G.openAccount('account'); };
    document.querySelectorAll('[data-book]').forEach(b => { b.onclick = () => { G.cue('tap'); G.openTag(b.dataset.book, true).then(() => { if (view === 'me') renderMe(); }); }; });     // the sheet opens over this page; the order may have changed when it closes
    act('frame', renderMe, id => { if (id && !h.got[id]) { G.toast(H.MARKS.find(m => m.id === id).how); return; } H.wear(st, id); G.cue('tap'); });
  }
  const act = (attr, draw, f) => document.querySelectorAll(`[data-${attr}]`).forEach(b => { b.onclick = () => { f(b.dataset[attr]); G.save(); draw(); G.hud(); }; });

  // ---- Everything there is to achieve ----
  function renderMarks() {
    const st = G.state, marks = H.look(st, G.codexBook(true)), h = H.of(st), medals = marks.filter(m => m.tier);
    const gotCount = medals.filter(m => m.got).length, totalCount = medals.length, pct = totalCount ? Math.round(gotCount * 100 / totalCount) : 0;
    // The places engraved: those of ordinary weeks on one line, those of fun weeks (RIFT_FUN.isFun) on a line of their own, with the month of the week.
    const isFun = x => !!window.RIFT_FUN?.isFun(x.week), plain = h.engraved.filter(x => !isFun(x)).slice(-3), fun = h.engraved.filter(isFun).slice(-3);
    const funPlace = x => { const mo = new Date(window.RIFT_FUN.startOf(x.week) + 8 * 3600000).getUTCMonth() + 1; return _t`🦆 娱乐周 ${mo} 月 第 ${x.place} 名`; };
    meTabs('marks');
    // One line per mark. A mark with a frame and a medal gives both at once; the last boss frame has no medal of its own.
    const row = m => {
      const shown = h.show.includes(m.id);
      const key = m.ready ? `<button class="pill-btn ok" data-claim="${m.id}">${_t('领取')}</button>`
        : m.got ? (m.tier ? `<button class="pill-btn ${shown ? 'on' : ''}" data-show="${m.id}" aria-pressed="${shown}">${shown ? _t('展示中') : _t('展示')}</button>` : `<span class="mark-got">✓</span>`)
        : m.event ? `<button class="pill-btn" data-goevent>${_t('去活动')}</button>` : `<span class="mark-now">${m.low && !m.now ? '—' : amount(m, m.now)}<small>/ ${amount(m, m.need)}</small></span>`;
      return `<div class="mark ${m.got ? 'got' : m.ready ? 'ready' : ''}">${m.tier ? H.medal(m.id, 34) : faceOf(m.frame, 40)}<div class="mark-text"><b>${m.name}${h.times[m.id] > 1 ? ' ×' + h.times[m.id] : ''}</b><small>${m.how}${m.tier && m.frame ? _t(' · 附头像框') : ''}</small>
        ${m.id === 'rave3' && plain.length ? `<small class="engraved">${plain.map(x => _t`第 ${x.week - window.RIFT_EVENTS.FIRST + 1} 周 第 ${x.place} 名`).join(' · ')}</small>` : ''}${m.id === 'rave3' && fun.length ? `<small class="engraved fun">${fun.map(funPlace).join(' · ')}</small>` : ''}${m.got || m.ready || m.event ? '' : `<span class="mark-bar"><i style="width:${Math.floor(m.share * 100)}%"></i></span>`}</div>${key}</div>`;
    };
    $('socialBody').innerHTML = `${h.open ? '' : closedNote(_t('开放后达到目标，就能领取勋章和头像框。首领时间从开放后开始记录。'))}
      <div class="marks-pass">
        <div class="marks-pass-top">
          <div class="marks-pass-info">
            <b>${_t`勋章 ${gotCount} / ${totalCount}`}</b>
            <span class="marks-prog"><i style="width:${pct}%"></i></span>
          </div>
          <div class="marks-pass-show">${medalRow(h.show, 30) || `<small>${_t`最多展示 ${H.SHOWN} 枚`}</small>`}</div>
        </div>
      </div>
      ${marks.map(row).join('')}`;
    act('claim', renderMarks, id => { const m = H.claim(st, id, G.codexBook(true)); if (m) { G.cue('loot'); G.toast(H.prize(m.id, 26) + ' ' + (m.tier && m.frame ? _t`获得勋章和头像框「${m.name}」` : m.tier ? _t`获得勋章「${m.name}」` : _t`获得头像框「${m.name}」`), true); } });
    act('show', renderMarks, id => { H.show(st, id); G.cue('tap'); });
    document.querySelectorAll('[data-goevent]').forEach(b => { b.onclick = () => openView('event'); });
  }

  // ---- Keys on the live view ----
  function paintBadges() {
    const n = unread(), m = $('mailBadge'), f = $('friendBadge'), req = signedIn() && featureOn('friends') ? S().requests.length : 0;      // a guest cannot answer them, nor can a diner whose friends are closed
    m.hidden = !n; m.textContent = n > 99 ? '99+' : n;
    f.hidden = !req; f.textContent = req;
  }
  function paintDock() { $('socialDock').hidden = !!visiting; }
  // Boards and claims open at a diner level (D.FEATURE_LEVEL.rank). A save with everything open (from before the levels) gets no letter about it.
  function openCard() {
    paintBadges();
    if (!H.isOpen(G.state)) return;
    const h = H.of(G.state);
    if (h.told) return;
    h.told = true;
    if (!G.state.open?.all) addMail('official', 'notice', _t('🏆 排行和成就开放了'), _t`餐厅扩建到 ${D.featureLevel(G.state, 'rank')} 级了。餐厅、探险和图鉴右上角的「排行」可以和好友、全部玩家比成绩；点左上角的头像，可以领取头像框和勋章。`);
    G.save();
  }

  // Letters that introduce a new feature, once for each save. Those with `old` tell of changes up to v14.31: a diner begun later (state.paced) never saw it otherwise and gets none. go: where the key in the letter leads (LEAD). known: whoever has already done it, such as a new player in the guide, needs no letter.
  const LETTERS = [
    { id: 'duel-open', go: 'duel', title: _t('🔪 踢馆正式开放，来比刀工吧！'), text: _t('三回合互切豆腐，切得越接近两半，分越高。总分高的，赢走押上的名声。\n\n· 登录 Google 后，点餐厅左下角的「踢馆」。\n· 先按「练习」，一步步教你，名声不变。\n· 正式踢馆每天 3 次，押多少自己选。\n· 第一次打开「踢馆」后，你的店会自动守馆，别人也能来踢，输了会扣名声。想自己来，可以亲手设。\n· 教程任务多了「踢馆」一套，每日任务也会出现，都有奖励。') },
    { id: 'stock-open', go: 'stock', known: 'stock_look', title: _t('📦 后厨多了一页「素材库存」'), text: _t('不知道该收集什么？打开「后厨管理」的「素材库存」：\n\n· 每样素材还剩多少、菜单每小时用多少、还能撑多久，一眼看完。\n· 最上面的卡片写着哪一类最先用完，点一下就只看那一类。\n· 点一样素材，看哪些菜要用、去哪里找。\n· 标着「厨师会补」的，厨师会自己进货，不用操心。\n\n「后厨管理」的教程任务多了三项，都有奖励。') },
    { id: 'zoom-open', go: 'build', known: 'zoom', title: _t('🔍 布置餐厅，可以放大画面了'), text: _t('格子太小、摆不准？布置时试试看：\n\n· 双指张开放大，捏合缩小，单指拖动看别的地方。\n· 放大后按住家具拖到画面边上，画面会跟着走。\n· 用电脑时，滚动鼠标滚轮。\n· 点「完成」，画面自动恢复原样。\n\n「布置餐厅」的教程任务多了两项，都有奖励。') },
    { id: 'chest-sharp', go: 'cruise', known: 'chest_sharp', title: _t('🎁 裂隙宝箱：打出全精准！'), text: _t('巡航时扫到金色的回音，那里就是宝箱。\n\n· 按中 3 次，宝箱就打开。指针很慢，看准再按。\n· 目标中间有一条细细的亮心。三次都按在亮心里，就是「全精准」，可以连点多拿素材。\n· 没有全精准，宝箱照样打开。\n· 小心，有的宝箱会咬人。\n· 教程任务多了「裂隙宝箱」一套，每日任务也会出现，都有奖励。') },
    { id: 'name-open', go: 'name', known: 'name_diner', title: _t('🏪 给你的餐馆起个名字吧！'), text: _t('从现在起，餐馆可以有自己的名字了。\n\n· 点餐厅画面左上方的招牌，写上名字。\n· 最多 9 个汉字或 18 个字母，免费，随时能改。\n· 逛街、踢馆、好友和排行里，别人都会看到。\n\n「餐厅」的教程任务多了三项，入门、进阶、精通各一项，都有奖励。') },
    { id: 'gear-room', go: 'gear', title: _t('🛡️ 装备仓库变大了，制作搬到新的一页'), text: _t('「装备属性」现在有四页：\n\n· 「装备仓库」最多放 99 件，身上穿的不算。\n· 「装备制作」是新的一页，做装备到这里。\n· 仓库满了，不会再自动拆掉你的装备。新掉的先放在「待整理」，整理好才能继续打首领。\n· 想清得快：先筛选，再点「拆解筛出的」；或者点「多选」，一次挑好几件。') },
    { id: 'furn-values', go: 'build', title: _t('🛋️ 家具重新调整：喜欢哪件就摆哪件'), text: _t('同一级的家具，现在有 2 到 3 件可以选，主要数值一样，各有各的特点。\n\n· 你已有的家具，数值只升不降。\n· 桌子、炉灶、摆设都可以混着摆。订单会自动分给空着的炉灶。\n· 门面也一样，同样招客的有两种。墙面、地面和挂饰不影响数值，随你喜欢。\n· 打开「布置」，下面写着全店合计。看到「已到顶」，剩下的就照你喜欢的样子摆。') }
  ];
  for (const letter of LETTERS) letter.old = true;      // the next letter is added after this line
  // Only on the old address. The save carries the letter along to the new one, where it has no key.
  if (window.RIFT_NEW_HOME) LETTERS.push({ id: 'new-home', go: 'move', title: _t('🏠 游戏搬到新地址了，请搬过来'), text: _t('新地址：badlands-diner.pages.dev\n\n· 需要在新地址重新安装一次，主屏幕或桌面上的快捷方式也要重新设置。旧的图标不会自动变成新的。\n· 用 Google 登录的：先同步，到新地址登录同一个账户，进度就会回来。\n· 没登录的：可以先登录，或把进度复制过去。\n· 旧地址暂时还能玩。确认新的那边进度都在，再删掉旧图标。\n\n点下面的按钮，一步步带你搬。') });
  // Official: news of the game and notices from its makers. Game: what comes from inside it, such as letters of regulars and quests, recipes learned, results of events.
  const LEAD = {
    quest: [_t('去看委托'), () => { closeModal(); window.RIFT_LESSONS?.openHub('', 'quest'); }],
    duel: [_t('去踢馆'), () => openView('duel')],
    stock: [_t('去看库存'), () => { closeModal(); G.openStock(); }],
    build: [_t('去布置'), () => { closeModal(); G.toRest(); $('btnEditLayout').click(); }],
    cruise: [_t('去巡航'), () => { closeModal(); $('btnModeMap').click(); }],
    gear: [_t('去看装备仓库'), () => { closeModal(); G.openGear(); }],
    name: [_t('去起名'), () => { closeModal(); G.toRest(); G.nameDiner(); }]
  };
  if (window.RIFT_NEW_HOME) LEAD.move = [_t('去搬家'), () => openView('move')];
  // A new player gets them after the opening; a signed-in one once the save is known to be the right one.
  function sendLetters() {
    const g = G.state.guide;
    if (signedIn() && !G.synced || !(g?.done || g?.off || g?.at?.[0] >= 5)) return;
    let any = false;
    for (const { id, go, known, title, text, old } of LETTERS) if (!(old && G.state.paced) && !(G.state.lessons?.n[known] > 0) && (!GATE[go] || featureOn(GATE[go])) && addMail('official', 'notice', title, text, { id, go })) any = true;
    if (any) G.save();
  }

  $('btnMail').onclick = () => openView('mail');
  if ($('btnFeedback')) $('btnFeedback').onclick = () => openView('feedback');
  $('btnStroll').onclick = stroll;                                   // stroll and openView say what a closed feature waits for
  $('btnDuel').onclick = () => openView('duel');
  $('btnFriends').onclick = () => openView('friends');
  $('btnMe').onclick = () => openView('me');
  $('btnRankDiner').onclick = () => openRanks('diner');
  $('btnRankBoss').onclick = () => openRanks('boss');
  $('btnRankCodex').onclick = () => openRanks('codex');
  $('raidEvent').onclick = () => openView('event');
  const stepBack = () => { const z = document.querySelector?.('.fb-zoom'); if (z) return z.remove(); if (view === 'event' ? !events.back() : view === 'duel' ? !duel.back() : true) { setBack(null); closeModal(); } };      // closed by hand: nobody is pulled back later
  $('closeSocial').onclick = stepBack;
  $('socialModal').onclick = e => { if (e.target === $('socialModal')) stepBack(); };

  window.addEventListener('rift-diner-name', () => { if (view === 'me') render(); });
  let wasIn = false;
  window.addEventListener('rift-cloud-change', () => {
    const now = signedIn();
    paintDock(); paintBadges();
    if (now && !wasIn) { pool = []; poll(); pollNotices(); if (isGM()) pollFeedback(); }
    if (view === 'join' && now && !back) setBack(joinTo);        // the account of last time answered only now
    if (view === 'join' || now !== wasIn && ['friends', 'board', 'event', 'mail', 'move'].includes(view)) render();
    if (!now && visiting) leave();
    if (!now) { wasSynced = false; waiting.clear(); dueled = 0; }
    wasIn = now;
  });
  setInterval(() => { if (!document.hidden) poll(); }, R.pollSec * 1000);
  setInterval(() => { if (!document.hidden) pollNotices(); }, R.noticeSec * 1000);
  setInterval(() => { if (!document.hidden) restDuel(); }, R.pollSec * 1000);
  document.addEventListener?.('visibilitychange', () => { if (!document.hidden && Date.now() - polled > 60000) poll(); });
  setInterval(() => { if (!document.hidden) { openCard(); sendLetters(); } }, 4000);
  setInterval(goBack, 700);              // after the page was loaded again: as soon as the player is inside
  setTimeout(pollNotices, 3000);
  // Orders of the last 30 days are still in the book of payments, so those guests count from the start.
  for (const k of Object.keys(S().paid || {})) H.addFan(G.state, codeOf(k.slice(0, k.lastIndexOf(':'))));
  paintBadges(); paintDock();

  window.RIFT_SOCIAL = {
    card, code: myCode, open: openView, get returning() { return !!back; }, leave, dropped, renamed, lostForGood,
    postLocal: (title, text, names) => addMail('game', 'diner', title, text, { names }),
    questLetter: (id, title, text) => addMail('game', 'quest', title, text, { id: 'quest-' + id, go: 'quest' }),
    _test: { S, codeOf, readShop, readRecipe, receive, learnChance, tryLearn, order, addMail, openAll, clearTab, removeMail, unread,
      requestFriend, answer, enter, stroll, openCard, sendLetters, meetFriends, renderMe, renderPass, openPass, passOfShop, passOfFriend, renderMarks, checkGuests, boards, events, duel, openView, sendReview, connect, goBack, renderFeedback, submitFeedback, pollFeedback, isGM, get fbDraft() { return fbDraft; }, set fbImage(v) { fbImage = v; }, set fbSentAt(v) { fbSentAt = v; }, set gmFeedback(v) { gmFeedback = v; }, set mailTab(v) { mailTab = v; }, get visiting() { return visiting; }, get life() { return life; } }
  };
  G.paintGM?.();
})();
