var _t = globalThis._t || (globalThis._t = function (s) { if (typeof s === 'string') return s; let o = s[0]; for (let i = 1; i < s.length; i++) o += String(arguments[i]) + s[i]; return o; });
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  onAuthStateChanged,
  signOut as fbSignOut
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  addDoc,
  runTransaction,
  writeBatch,
  Timestamp,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  documentId,
  getCountFromServer,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-check.js';

const firebaseConfig = {
  apiKey: "AIzaSyD3rBURzz6yEbcvOQh7NgoEh5jRr5iC_hU",
  authDomain: "rift-salvage.firebaseapp.com",
  projectId: "rift-salvage",
  storageBucket: "rift-salvage.firebasestorage.app",
  messagingSenderId: "691015173459",
  appId: "1:691015173459:web:f5ae9a46ff4a1ca2f74da6"
};

const app = initializeApp(firebaseConfig);
// App Check: Firebase is told that a request comes from the game's own pages. Off while the key is empty.
// The key is public (reCAPTCHA Enterprise, registered in the Firebase console for both addresses of the game).
const APP_CHECK_KEY = '6LdyZVUuAAAAAO9ly9_9MJPolvUnxOOpoSh1I7VI';
if (APP_CHECK_KEY) try { initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(APP_CHECK_KEY), isTokenAutoRefreshEnabled: true }); } catch (err) { console.warn('App Check', err); }
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

const EXCHANGE_MS = 25000;   // a hanging connection must not hold up every later sync

function emit() {
  window.dispatchEvent(new CustomEvent('rift-cloud-change'));
}

const RiftCloud = {
  ready: true,
  known: false,     // true once Firebase has said whether somebody is signed in
  user: null,
  lastSyncAt: null,
  status: 'idle',
  lastError: null,

  async signIn() {
    this.lastError = null;
    try {
      const res = await signInWithPopup(auth, provider);
      this.user = res.user;
      emit();
      return res.user;
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, provider);
        return null;
      }
      this.lastError = err?.message || String(err);
      emit();
      throw err;
    }
  },

  async signOut() {
    await fbSignOut(auth);
    this.user = null;
    this.status = 'idle';
    this.lastError = null;
    emit();
  },

  // The only way to touch the account copy: read it, let the game judge it, and write when it says 'push'.
  // One transaction, so no other device can write in between. judge(copy) gets the stored copy or null.
  // Each write is stamped: rev names it, and revAt equals updatedAt. Clients before v13.31 change updatedAt
  // without the stamp, so their writes stand out. line stays the same while every write is stamped.
  // play names the last write that held something a player did, not just the diner running by itself.
  async exchange(payload, judge) {
    const u = auth.currentUser || this.user;
    if (!u) return null;
    this.status = 'syncing';
    this.lastError = null;
    emit();
    let late = false, timer = null;
    const ref = doc(db, 'saves', u.uid);
    const work = runTransaction(db, async tx => {
      const snap = await tx.get(ref);
      if (late) throw new Error('late');
      const old = snap.exists() ? snap.data() || {} : null;
      const verdict = judge(old);
      if (verdict !== 'push') return { verdict, copy: old };
      const stamped = !!old?.rev && old.revAt === old.updatedAt;
      const at = Math.max(Date.now(), (old?.updatedAt || 0) + 1001);   // always later than the copy it replaces, also with a slow clock
      const copy = {
        stateJson: JSON.stringify(payload.state),
        account: {
          uid: payload.account?.uid || '',
          nickname: payload.account?.nickname || '',
          createdAt: payload.account?.createdAt || at
        },
        updatedAt: at,
        rev: payload.rev,
        revAt: at,
        baseAt: old?.updatedAt || 0,
        line: stamped && old.line ? old.line : payload.rev,
        play: payload.played || !stamped || !old.play ? payload.rev : old.play,
        device: payload.device || '',
        summary: {
          gold: payload.state.gold || 0,
          rep: payload.state.rep || 0,
          exploreLv: payload.state.exploreLv || 1
        }
      };
      tx.set(ref, copy, { merge: true });
      return { verdict, copy, old, created: !old };
    });
    work.catch(() => null);
    try {
      const out = await Promise.race([work, new Promise((_, no) => { timer = setTimeout(() => { late = true; no(new Error(_t('连接超时'))); }, EXCHANGE_MS); })]);
      this.lastSyncAt = out.copy?.updatedAt || Date.now();
      this.status = 'synced';
      emit();
      // The public diner card must not fail the save itself.
      if (out.verdict === 'push' && payload.shop) setDoc(doc(db, 'shops', u.uid), { ...payload.shop, uid: u.uid, at: out.copy.updatedAt }).catch(err => { this.shopError = err?.message || String(err); });
      return out;
    } catch (err) {
      this.status = 'error';
      this.lastError = err?.message || String(err);
      emit();
      throw err;
    } finally { clearTimeout(timer); }
  }
};

// Other players: public diner cards, one inbox per player, and official notices.
// Rules (firestore.rules): anyone signed in reads shops; only the owner writes one; anyone signed in may drop a
// message into another inbox under their own uid; only the owner reads and deletes it.
const me = () => auth.currentUser || RiftCloud.user;
const rows = snap => snap.docs.map(d => ({ id: d.id, ...d.data() }));
// A new document for others, counted in the same write on the sender's own daily tally (sent/{uid}, firestore.rules).
// Where the count is refused (rules not there yet, a clock far off) it is sent without, for as long as the rules allow that.
async function addCounted(kind, path, data) {
  const u = me(), ref = doc(collection(db, ...path)), tally = doc(db, 'sent', u.uid, 'kinds', kind);
  try {
    await runTransaction(db, async tx => {
      const old = (await tx.get(tally)).data(), day = Math.floor((Date.now() + 28800000) / 86400000);
      tx.set(tally, { day, n: old?.day === day ? old.n + 1 : 1, last: path.length > 1 ? path[1] + '/' + ref.id : ref.id, at: serverTimestamp() });
      tx.set(ref, data);
    });
    return ref;
  } catch (err) {
    if (err?.code !== 'permission-denied') throw err;
    return addDoc(collection(db, ...path), data);
  }
}
RiftCloud.social = {
  // Some diners of the whole server. The ID of a player is spread evenly, so any starting point is as good as another.
  async randomShops(from, n) {
    const some = (...where) => getDocs(query(collection(db, 'shops'), ...where)).then(rows);
    const list = await some(where('code', '>=', from), orderBy('code'), limit(n));
    return list.length < n ? [...list, ...await some(where('code', '<', from), orderBy('code'), limit(n - list.length))] : list;
  },
  // A card says its own code: fits(card) tells whose code it really is.
  async shopByCode(code, fits) {
    const found = rows(await getDocs(query(collection(db, 'shops'), where('code', '==', String(code).toUpperCase()), limit(10))));
    return found.find(fits) || null;
  },
  async shop(uid) {
    const snap = await getDoc(doc(db, 'shops', uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },
  async send(toUid, msg) {
    const u = me(); if (!u) throw new Error(_t('未登录游戏账户'));
    await addCounted('mail', ['inbox', toUid, 'msgs'], { ...msg, from: u.uid, at: Date.now() });
  },
  // The game copies new messages into the save, then drops them here.
  async inbox() {
    const u = me(); if (!u) return [];
    return rows(await getDocs(query(collection(db, 'inbox', u.uid, 'msgs'), limit(100))));
  },
  async dropInbox(ids) {
    const u = me(); if (!u) return;
    await Promise.all(ids.map(id => deleteDoc(doc(db, 'inbox', u.uid, 'msgs', id)).catch(() => null)));
  },
  async notices() {
    return rows(await getDocs(query(collection(db, 'notices'), orderBy('at', 'desc'), limit(20))));
  }
};

// Player feedback: players create into `feedback`; only GM reads, updates status, or deletes (firestore.rules).
RiftCloud.feedback = {
  async send(entry) {
    const u = me(); if (!u) throw new Error(_t('未登录游戏账户'));
    const clean = {};
    for (const [k, v] of Object.entries(entry || {})) if (v !== undefined && v !== null && v !== '') clean[k] = v;
    const ref = await addCounted('feedback', ['feedback'], { ...clean, from: u.uid, status: 'new', at: serverTimestamp() });
    return { id: ref.id };
  },
  async list(n = 60) {
    const u = me(); if (!u) return [];
    return rows(await getDocs(query(collection(db, 'feedback'), orderBy('at', 'desc'), limit(n))))
      .map(d => ({ ...d, at: d.at?.toMillis?.() || Number(d.at) || 0, doneAt: d.doneAt?.toMillis?.() || Number(d.doneAt) || 0 }));
  },
  async mark(id, status) {
    const u = me(); if (!u) throw new Error(_t('未登录游戏账户'));
    await setDoc(doc(db, 'feedback', id), { status, doneAt: serverTimestamp() }, { merge: true });
  }
};

// The boards (boards.js): one public line of scores per player, and the list of players taken off the boards.
// Each score has the server's time of its last change beside it; the rules check both.
const RANKS = collection(db, 'ranks'), SCORES = ['codex', 'fame', 'fans', 'bossh', 'boss2h', 'boss3h', 'boss4h', 'boss5h'];
RiftCloud.ranks = {
  // null takes the line away. A line that would say the same again is not written.
  async put(row) {
    const u = me(); if (!u) return;
    const ref = doc(RANKS, u.uid);
    if (!row) return deleteDoc(ref);
    await runTransaction(db, async tx => {
      const snap = await tx.get(ref), old = snap.exists() ? snap.data() : null;
      const oldAt = old?.at?.toMillis ? old.at.toMillis() : Number(old?.at) || 0;
      const age = Date.now() - oldAt;
      if (oldAt && age >= -5000 && age < 25000) return;   // respect firestore.rules 20s cooldown (+5s clock margin)
      if (old && Object.keys(row).every(k => JSON.stringify(row[k]) === JSON.stringify(old[k])) && SCORES.every(k => k in row || !(k in old))) return;
      const next = { ...row, uid: u.uid, at: serverTimestamp() };
      for (const k of SCORES) if (k in row) next[k + 'At'] = old && old[k] === row[k] ? old[k + 'At'] : serverTimestamp();
      tx.set(ref, next);
    });
  },
  async top(key, low, n) { return rows(await getDocs(query(RANKS, orderBy(key, low ? 'asc' : 'desc'), limit(n)))); },
  async of(uids) {
    const parts = []; for (let i = 0; i < uids.length; i += 30) parts.push(uids.slice(i, i + 30));
    return (await Promise.all(parts.map(p => getDocs(query(RANKS, where(documentId(), 'in', p)))))).flatMap(rows);
  },
  // One line per player and week for the weekly event: damage, more is better. Times in seconds up to v13.45 are under scores.
  async eventPut(week, row) {
    const u = me(); if (!u) return;
    const ref = doc(db, 'weeks', String(week), 'damage', u.uid);
    if (!row) return deleteDoc(ref);
    await runTransaction(db, async tx => {
      const snap = await tx.get(ref), old = snap.exists() ? snap.data() : null;
      if (old && Number(row.score) <= Number(old.score)) return;   // firestore.rules only allows strictly higher score
      tx.set(ref, { ...row, uid: u.uid, scoreAt: serverTimestamp() });
    });
  },
  async eventTop(week, n) { return rows(await getDocs(query(collection(db, 'weeks', String(week), 'damage'), orderBy('score', 'desc'), limit(n)))); },
  async eventOf(week, uids) {
    const parts = []; for (let i = 0; i < uids.length; i += 30) parts.push(uids.slice(i, i + 30));
    return (await Promise.all(parts.map(p => getDocs(query(collection(db, 'weeks', String(week), 'damage'), where(documentId(), 'in', p)))))).flatMap(rows);
  },
  async above(key, low, score) { return (await getCountFromServer(query(RANKS, where(key, low ? '<' : '>', score)))).data().count; },
  // Kept by hand in the Firebase console: document boards/blocked with a list of account ids named uids.
  async blocked() { const snap = await getDoc(doc(db, 'boards', 'blocked')), list = snap.exists() ? snap.data().uids : null; return Array.isArray(list) ? list : []; }
};

// Knife duels (duel.js). duels/{uid}: the sign on the door, with parts (the keeper's secret set) and matches below it.
// passes/{uid}: the challenges a player made today, gates/{uid}: how often a diner was challenged today and the fame won from it. firestore.rules checks all of it.
const D_ = (...path) => doc(db, 'duels', ...path), read = async ref => { const snap = await getDoc(ref); return snap.exists() ? snap.data() : null; };
const inMs = x => x && { ...x, at: x.at?.toMillis?.() || 0 };
RiftCloud.duel = {
  sign: uid => read(D_(uid)),
  async signs(uids) { return rows(await getDocs(query(collection(db, 'duels'), where(documentId(), 'in', uids)))); },
  async some(from, n) {
    const get = (...how) => getDocs(query(collection(db, 'duels'), ...how)).then(rows), list = await get(where('code', '>=', from), orderBy('code'), limit(n));
    return list.length < n ? [...list, ...await get(where('code', '<', from), orderBy('code'), limit(n - list.length))] : list;
  },
  // set: null (or true) when only the name or the look changed. All or nothing, so a sign never stands before half a set.
  async put(sign, set) {
    const job = writeBatch(db); job.set(D_(sign.uid), sign);
    if (set) for (const k of ['c', 't']) set[k].forEach((p, i) => job.set(D_(sign.uid, 'parts', k + i), { v: sign.v, p }));
    await job.commit();
  },
  part: async (uid, id) => (await read(D_(uid, 'parts', id)))?.p || null,
  match: (uid, id) => read(D_(uid, 'matches', id)),
  async pass() { const u = me(); return u ? inMs(await read(doc(db, 'passes', u.uid))) : null; },
  gate: uid => read(doc(db, 'gates', uid)),
  async incoming(uid, since) { return rows(await getDocs(query(collection(db, 'duels', uid, 'matches'), where('at', '>', Timestamp.fromMillis(since)), orderBy('at'), limit(30)))).map(inMs); },
  // The match, the pass and the gate in one write. The moves are on the server before anything of the keeper can be read.
  // base: the keeper's fame at the first challenge of the day, read in the same write, as the rules compare it with the diner card. A gate from before has none yet.
  async challenge(to, match, day) {
    const u = me(), pass = doc(db, 'passes', u.uid), gate = doc(db, 'gates', to), at = serverTimestamp();
    await runTransaction(db, async tx => {
      const [p, g, s] = [(await tx.get(pass)).data(), (await tx.get(gate)).data(), (await tx.get(doc(db, 'shops', to))).data()], list = [...(p?.day === day ? p.list : []), to], now = g?.day === day;
      tx.set(D_(to, 'matches', match.auto ? `${u.uid}_${day}_${list.length}` : `${u.uid}_v${match.v}`), { ...match, at });
      tx.set(pass, { day, list, to, v: match.v, auto: match.auto, at });
      tx.set(gate, { day, n: (now ? g.n : 0) + 1, base: now && 'base' in g ? g.base : s?.rep, lost: now ? g.lost || 0 : 0, at });
    });
  },
  // A won challenge: the own pass says told, and the keeper's gate counts the stake as lost today. Only for the last challenge (at: its time), once.
  async tell(to, stake, at) {
    const u = me(), pass = doc(db, 'passes', u.uid), gate = doc(db, 'gates', to);
    await runTransaction(db, async tx => {
      const [p, g, s] = [(await tx.get(pass)).data(), (await tx.get(gate)).data(), (await tx.get(doc(db, 'shops', to))).data()];
      if (!p || p.told || p.to !== to || p.at?.toMillis?.() !== at || !g || g.day !== p.day) return;
      tx.update(pass, { told: true });
      tx.set(gate, { day: g.day, n: g.n, base: 'base' in g ? g.base : s?.rep, lost: (g.lost || 0) + stake, at: g.at });
    });
  }
};

window.RiftCloud = RiftCloud;

getRedirectResult(auth).then(res => {
  if (res && res.user) {
    RiftCloud.user = res.user;
    emit();
    window.dispatchEvent(new CustomEvent('rift-cloud-redirect-login'));
  }
}).catch(() => null);
onAuthStateChanged(auth, u => {
  RiftCloud.known = true;
  RiftCloud.user = u || null;
  if (!u) {
    RiftCloud.status = 'idle';
  }
  emit();
});
