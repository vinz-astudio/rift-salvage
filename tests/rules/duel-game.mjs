// Two real games (duel.js and cloud-sync.js) duel on the Firestore emulator, under the real rules. How to run: see duel.mjs, with this file's name.
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'; import * as F from 'firebase/firestore';
const root = process.argv[2] || '.', read = f => fs.readFileSync(path.join(root, f), 'utf8');
const env = await initializeTestEnvironment({ projectId: 'demo-rift-game', firestore: { rules: read('firestore.rules'), host: '127.0.0.1', port: 8080 } });
const cloud = read('cloud-sync.js').replace(/^import [\s\S]*?;$/gm, ''), players = {};
function player(uid, rep) {
  const els = {}, el = id => els[id] ??= { innerHTML: '', textContent: '', dataset: {}, classList: { add() {}, remove() {} } }, db = env.authenticatedContext(uid).firestore(), state = { rep }, log = [];
  // Run in this realm, not in a vm context: the database refuses plain objects of another realm.
  const c = { console, dispatchEvent() {} }, run = (code, more = {}) => new Function('window', 'globalThis', 'document', 'setTimeout', ...Object.keys(more), code)(c, c, { getElementById: el, querySelectorAll: () => [] }, (f, ms) => setTimeout(f, Math.min(ms, 1)), ...Object.values(more));
  for (const f of ['data', 'items-extra', 'recipes-ur', 'adventure', 'honors', 'duel']) run(read(f + '.js'));
  run(cloud, { ...F, CustomEvent: class {}, initializeApp: () => ({}), getAuth: () => ({ currentUser: { uid } }), getFirestore: () => db, GoogleAuthProvider: class { setCustomParameters() {} }, getRedirectResult: async () => null, onAuthStateChanged() {}, signInWithPopup() {}, signInWithRedirect() {}, fbSignOut() {} });
  el('socialTabs').dataset.page = 'duel';
  const G = { state, synced: true, touch() {}, save() {}, hud() {}, cue() {}, toast() {}, stake(n) { const m = Math.max(n, Math.min(0, 20 - state.rep)); state.rep += m; return m; } };
  const page = c.RIFT_DUEL.create({ G, H: c.RIFT_HONORS, user: () => ({ uid }), raw: x => x, esc: x => x, api: () => c.RiftCloud.duel, friends: () => [], who: () => ({ uid, code: uid.toUpperCase().padEnd(8, 'X'), name: uid, look: 8, frame: '' }), shop: async id => { const s = await c.RiftCloud.social.shop(id); return s && { uid: id, name: s.name, rep: s.rep, bossSprite: 8 }; }, mail: (...x) => log.push(x.slice(0, 2).join(' ')), show() {}, leave() {} });
  return players[uid] = { uid, state, page, T: page._test, log, html: () => el('socialBody').innerHTML, card: () => F.setDoc(F.doc(db, 'shops', uid), { uid, code: 'ABCD2345', name: uid, rep: state.rep, cardJson: '{}' }) };
}
const until = async (what, f) => { for (let i = 0; i < 400; i++) { if (f()) return; await new Promise(r => setTimeout(r, 20)); } throw new Error('never: ' + what); };
const arm = async (p, c, t) => { p.T.edit('keep'); p.T.kit = { c: Array(9).fill(c), t: Array(9).fill(t) }; p.T.pick(0); p.T.place(); await until('set stored', () => p.html().includes('守馆已经设好')); };
const duel = async (p, to, stake, c, t) => { await p.page.choose(to, ''); assert(p.html().includes('押多少名声'), p.html()); p.T.stake = stake; p.T.edit('fight'); p.T.kit = { c: [c, c, c], t: [t, t, t] }; p.T.pick(0); p.T.place(); await until('card', () => p.html().includes('duel-end')); p.page.back(); };
const mid = [0, 1800], rim = [0, 640, 0], a = player('ann', 5000), b = player('bob', 5000); await a.card(); await b.card();
const admin = async p => { let d; await env.withSecurityRulesDisabled(async x => { d = (await F.getDoc(F.doc(x.firestore(), p))).data(); }); return d; };
await arm(a, mid, rim); await arm(b, mid, [0, 0, 0]);
await a.T.load(); assert(a.html().includes('data-dfoe="bob"') && !a.html().includes('data-dfoe="ann"'), 'the list shows the other diner');
await duel(a, 'bob', 200, mid, rim); assert.equal(a.state.rep, 5200); await b.page.rest(); assert.equal(b.state.rep, 4800); assert.equal(b.log.length, 1); await b.page.rest(); await a.page.rest(); assert.deepEqual([a.state.rep, b.state.rep], [5200, 4800]);
// The win is told: the gate counts 200 of the 500 bob can lose today (a tenth of 5000, the fame on the card at the first challenge).
{ const g = await admin('gates/bob'), p = await admin('passes/ann'); assert.deepEqual([g.n, g.base, g.lost, p.told], [1, 5000, 200, true]); assert.equal(a.state.duel.owe, 0); }
await b.card(); await arm(b, mid, rim); await duel(a, 'bob', 100, [350, 1450], [0, 0, 0]); assert.equal(a.state.rep, 5100); await b.page.rest(); assert.equal(b.state.rep, 4900);
{ const g = await admin('gates/bob'); assert.deepEqual([g.n, g.base, g.lost], [2, 5000, 200], 'a hold is not told'); }
await duel(b, 'ann', 200, [350, 1450], [0, 0, 0]); assert.equal(b.state.rep, 4700); await a.page.rest(); assert.equal(a.state.rep, 5300);
await a.page.choose('bob', ''); assert(a.html().includes('这套守馆你已经踢过了')); const c = player('cid', 1000); await c.card(); await b.page.rest(); c.T.goAuto(); await c.T.hang(); await b.card(); const all = b.state.rep + c.state.rep; await duel(b, 'cid', 100, mid, rim); await c.page.rest(); assert.equal(c.log.length, 1); assert.equal(b.state.rep + c.state.rep, all, 'an automatic door: both games work out the same'); console.log('Two games passed', a.log, b.log); await env.cleanup(); process.exit(0);
