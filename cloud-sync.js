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
  setDoc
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
      lastPushTs = now;
      this.lastSyncAt = now;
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
