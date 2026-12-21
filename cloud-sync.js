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
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const firebaseConfig = {
  apiKey: "AIzaSyD3rBURzz6yEbcvOQh7NgoEh5jRr5iC_hU",
  authDomain: "rift-salvage.firebaseapp.com",
  projectId: "rift-salvage",
  storageBucket: "rift-salvage.firebasestorage.app",
  messagingSenderId: "691015173459",
  appId: "1:691015173459:web:f5ae9a46ff4a1ca2f74da6"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });

let pushTimer = null;
let lastPushTs = 0;

function emit() {
  window.dispatchEvent(new CustomEvent('rift-cloud-change'));
}

const RiftCloud = {
  ready: true,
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
    clearTimeout(pushTimer);
    pushTimer = null;
    await fbSignOut(auth);
    this.user = null;
    this.status = 'idle';
    this.lastError = null;
    emit();
  },

  async pushSave(payload) {
    const u = auth.currentUser || this.user;
    if (!u || !payload?.state) return false;
    this.status = 'syncing';
    this.lastError = null;
    emit();
    try {
      const now = Date.now();
      await setDoc(doc(db, 'saves', u.uid), {
        stateJson: JSON.stringify(payload.state),
        account: {
          uid: payload.account?.uid || '',
          nickname: payload.account?.nickname || '',
          createdAt: payload.account?.createdAt || now
        },
        updatedAt: now,
        summary: {
          gold: payload.state.gold || 0,
          rep: payload.state.rep || 0,
          exploreLv: payload.state.exploreLv || 1
        }
      }, { merge: true });
      // The public diner card must not fail the save itself.
      if (payload.shop) await setDoc(doc(db, 'shops', u.uid), { ...payload.shop, uid: u.uid, at: now }).catch(err => { this.shopError = err?.message || String(err); });
      lastPushTs = now;
      this.lastSyncAt = now;
      // The game remembers which account copy this device wrote last.
      window.dispatchEvent(new CustomEvent('rift-cloud-pushed', { detail: { uid: u.uid, at: now } }));
      this.status = 'synced';
      emit();
      return true;
    } catch (err) {
      this.status = 'error';
      this.lastError = err?.message || String(err);
      emit();
      throw err;
    }
  },

  async pullSave() {
    const u = auth.currentUser || this.user;
    if (!u) return null;
    this.status = 'syncing';
    this.lastError = null;
    emit();
    try {
      const snap = await getDoc(doc(db, 'saves', u.uid));
      this.status = 'synced';
      emit();
      if (!snap.exists()) return null;
      const data = snap.data() || {};
      const parsedState = data.stateJson ? JSON.parse(data.stateJson) : null;
      if (!parsedState || typeof parsedState !== 'object') return null;
      this.lastSyncAt = data.updatedAt || Date.now();
      emit();
      return {
        state: parsedState,
        account: data.account || null,
        updatedAt: data.updatedAt || 0,
        summary: data.summary || {
          gold: parsedState.gold || 0,
          rep: parsedState.rep || 0,
          exploreLv: parsedState.exploreLv || 1
        }
      };
    } catch (err) {
      this.status = 'error';
      this.lastError = err?.message || String(err);
      emit();
      throw err;
    }
  },

  schedulePush(getPayload) {
    if (!auth.currentUser && !this.user) return;
    if (pushTimer) return;
    const elapsed = Date.now() - lastPushTs;
    const waitMs = Math.max(2500, 45000 - elapsed);
    pushTimer = setTimeout(() => {
      pushTimer = null;
      const payload = typeof getPayload === 'function' ? getPayload() : null;
      if (payload && (auth.currentUser || this.user)) {
        this.pushSave(payload).catch(() => {});
      }
    }, waitMs);
  }
};

// Other players: public diner cards, one inbox per player, and official notices.
// Rules (firestore.rules): anyone signed in reads shops; only the owner writes one; anyone signed in may drop a
// message into another inbox under their own uid; only the owner reads and deletes it.
const me = () => auth.currentUser || RiftCloud.user;
const rows = snap => snap.docs.map(d => ({ id: d.id, ...d.data() }));
RiftCloud.social = {
  async recentShops(n = 40) {
    return rows(await getDocs(query(collection(db, 'shops'), orderBy('at', 'desc'), limit(n))));
  },
  async shopByCode(code) {
    const found = rows(await getDocs(query(collection(db, 'shops'), where('code', '==', String(code).toUpperCase()), limit(1))));
    return found[0] || null;
  },
  async shop(uid) {
    const snap = await getDoc(doc(db, 'shops', uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },
  async send(toUid, msg) {
    const u = me(); if (!u) throw new Error(_t('未登录游戏账户'));
    await addDoc(collection(db, 'inbox', toUid, 'msgs'), { ...msg, from: u.uid, at: Date.now() });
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

window.RiftCloud = RiftCloud;

getRedirectResult(auth).then(res => {
  if (res && res.user) {
    RiftCloud.user = res.user;
    emit();
    window.dispatchEvent(new CustomEvent('rift-cloud-redirect-login'));
  }
}).catch(() => null);
onAuthStateChanged(auth, u => {
  RiftCloud.user = u || null;
  if (!u) {
    RiftCloud.status = 'idle';
  }
  emit();
});
