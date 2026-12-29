// The database rules on the Firestore emulator, never on the live data. Not part of tools/check.mjs: it needs Java and two packages.
//   In an empty folder:  npm i firebase-tools firebase@10.14.1 @firebase/rules-unit-testing@3   then, from that folder:
//   npx firebase emulators:exec --only firestore --project demo-rift "node duel.mjs <game root>"     (with this file copied there)
import fs from 'node:fs'; import path from 'node:path';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, deleteDoc, updateDoc, collection, query, where, orderBy, limit, writeBatch, addDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
const root = process.argv[2] || '.', rules = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
const env = await initializeTestEnvironment({ projectId: 'demo-rift', firestore: { rules, host: '127.0.0.1', port: 8080 } });
const as = uid => env.authenticatedContext(uid).firestore(), nobody = env.unauthenticatedContext().firestore(), admin = f => env.withSecurityRulesDisabled(c => f(c.firestore()));
let n = 0; const yes = async (what, p) => { try { await assertSucceeds(p); n++; } catch (e) { throw new Error('should be allowed: ' + what + '\n' + e.message); } };
const no = async (what, p) => { try { await assertFails(p); n++; } catch { throw new Error('should be refused: ' + what); } };
const DAY = 86400000, today = Math.floor((Date.now() + 28800000) / DAY), code = 'ABCD2345';
const sign = (uid, v) => ({ uid, code, name: uid, look: 8, frame: '', v }), parts = [...Array(9).keys()].flatMap(i => ['c' + i, 't' + i]);
const keep = (db, uid, v) => { const b = writeBatch(db); b.set(doc(db, 'duels', uid), sign(uid, v)); for (const p of parts) b.set(doc(db, 'duels', uid, 'parts', p), { v, p: p[0] === 'c' ? [10, 1800] : [100, 0, 45] }); return b.commit(); };
// What the game writes for one challenge. bend: changes for a cheat. The gate: base is the keeper's fame at the first challenge of the day, lost what was told since.
async function go(uid, to, { stake = 100, list, day = today, id, gate, base, lost, old: before, v, auto, bend = {}, skip = [] } = {}) {
  const db = as(uid), old = (await getDoc(doc(db, 'passes', uid))).data(), g = (await getDoc(doc(db, 'gates', to))).data(), now = g?.day === today;
  v ??= (await getDoc(doc(db, 'duels', to))).data()?.v ?? 1; list ??= [...(old?.day === today ? old.list : []), to];
  base ??= now && 'base' in g ? g.base : (await getDoc(doc(db, 'shops', to))).data()?.rep; lost ??= now ? g.lost || 0 : 0;
  const b = writeBatch(db), at = serverTimestamp(); auto ??= !!(await getDoc(doc(db, 'duels', to))).data()?.auto; id ??= auto ? `${uid}_${day}_${list.length}` : `${uid}_v${v}`;
  if (!skip.includes('match')) b.set(doc(db, 'duels', to, 'matches', id), { from: uid, fromName: uid, fromCode: code, look: 8, frame: '', stake, v, auto, set: '[]', at, ...bend });
  if (!skip.includes('pass')) b.set(doc(db, 'passes', uid), { day, list, to, v, auto, at });
  if (!skip.includes('gate')) b.set(doc(db, 'gates', to), before ? { day, n: gate ?? (now ? g.n : 0) + 1, sum: (now ? g.sum || 0 : 0) + stake, at } : { day, n: gate ?? (now ? g.n : 0) + 1, base, lost, at });
  return b.commit();
}
// What the game writes after a won challenge: told on the own pass, the stake of that match added to the keeper's lost. pass: whose pass is marked.
async function tell(uid, { to, add, pass = uid, gate = {}, skip = [] } = {}) {
  const db = as(uid), p = (await getDoc(doc(as(pass), 'passes', pass))).data(); to ??= p.to;
  const g = (await getDoc(doc(db, 'gates', to))).data(), m = (await getDoc(doc(as(pass), 'duels', p.to, 'matches', p.auto ? `${pass}_${p.day}_${p.list.length}` : `${pass}_v${p.v}`))).data();
  const base = 'base' in g ? g.base : (await getDoc(doc(db, 'shops', to))).data().rep, b = writeBatch(db);
  if (!skip.includes('pass')) b.update(doc(db, 'passes', pass), { told: true });
  if (!skip.includes('gate')) b.set(doc(db, 'gates', to), { day: g.day, n: g.n, base, lost: (g.lost || 0) + (add ?? m.stake), at: g.at, ...gate });
  return b.commit();
}
const gateOf = async to => (await getDoc(doc(as('ann'), 'gates', to))).data();
const drawn = ms => [0, 1, 2, 3, 4, 5].map(k => 'ccc' [k] ? 'c' + (k * 3 + Math.floor(ms / 3 ** k) % 3) : 't' + ((k - 3) * 3 + Math.floor(ms / 3 ** k) % 3));

// ---- What the game did before must go on.
const a = as('ann'), b = as('bob');
const save = at => ({ stateJson: '{}', updatedAt: at, rev: 'r', revAt: at, baseAt: 0 }), shop = (uid, rep) => ({ uid, code, name: uid, rep, cardJson: '{}', at: 1 });
await yes('own save', setDoc(doc(a, 'saves', 'ann'), save(1000))); await yes('own save again', setDoc(doc(a, 'saves', 'ann'), { ...save(3000), baseAt: 1000 }, { merge: true }));
await no('blind save', setDoc(doc(a, 'saves', 'ann'), save(4000), { merge: true })); await no('save of another', getDoc(doc(b, 'saves', 'ann')));
for (const [uid, rep] of [['ann', 1000], ['bob', 1000], ['cat', 1000], ['dan', 1000], ['eve', 1000], ['gus', 1000], ['hal', 1000], ['ivy', 1000], ['poor', 60]]) await yes('shop card', setDoc(doc(as(uid), 'shops', uid), shop(uid, rep)));
await yes('visit', getDoc(doc(b, 'shops', 'ann'))); await yes('stroll', getDocs(query(collection(b, 'shops'), where('code', '>=', 'A'), orderBy('code'), limit(20)))); await no('card of another', setDoc(doc(b, 'shops', 'ann'), shop('ann', 5)));
await yes('order', addDoc(collection(b, 'inbox', 'ann', 'msgs'), { type: 'order', from: 'bob', fromName: 'b', fromCode: code, dish: 'x', amount: 50, at: Date.now() }));
await yes('friend', addDoc(collection(b, 'inbox', 'ann', 'msgs'), { type: 'friend_req', from: 'bob', fromName: 'b', fromCode: code, at: Date.now() }));
await yes('read the inbox', getDocs(query(collection(a, 'inbox', 'ann', 'msgs'), limit(100)))); await no('inbox of another', getDocs(collection(b, 'inbox', 'ann', 'msgs')));
const line = { uid: 'ann', code, name: 'a', look: 8, frame: '', medals: [], at: serverTimestamp(), fame: 1000, fameAt: serverTimestamp() };
await yes('board line', setDoc(doc(a, 'ranks', 'ann'), line)); await no('board line of another', setDoc(doc(b, 'ranks', 'ann'), line)); await yes('boards', getDocs(query(collection(b, 'ranks'), orderBy('fame', 'desc'), limit(50))));
await yes('notices without signing in', getDocs(collection(nobody, 'notices')));

// ---- The keeper's set.
for (const uid of ['ann', 'bob', 'cat', 'dan', 'eve', 'gus', 'hal', 'ivy']) await yes('hang out the sign', keep(as(uid), uid, 5));
await no('a sign for another', setDoc(doc(b, 'duels', 'ann'), sign('ann', 9))); await no('an older set', setDoc(doc(a, 'duels', 'ann'), sign('ann', 4))); await no('without signing in', getDoc(doc(nobody, 'duels', 'ann')));
await yes('own set', getDoc(doc(a, 'duels', 'ann', 'parts', 'c0'))); await yes('sign', getDoc(doc(b, 'duels', 'ann')));
for (const p of parts) await no('peek before the challenge ' + p, getDoc(doc(b, 'duels', 'ann', 'parts', p)));
await no('list the pieces', getDocs(collection(b, 'duels', 'ann', 'parts'))); await no('write a piece of another', setDoc(doc(b, 'duels', 'ann', 'parts', 'c0'), { v: 5, p: [1, 2] }));

// ---- Half a challenge or a false one.
for (const part of ['match', 'pass', 'gate']) await no('without the ' + part, go('bob', 'ann', { skip: [part] }));
await no('stake too high', go('bob', 'ann', { stake: 501 })); await no('stake too low', go('bob', 'ann', { stake: 9 })); await no('stake with a fraction', go('bob', 'ann', { stake: 20.5 }));
await no('the keeper has too little', (async () => { await keep(as('poor'), 'poor', 1); return go('bob', 'poor', { stake: 50 }); })());
await no('no own set', (async () => { await setDoc(doc(as('zed'), 'shops', 'zed'), shop('zed', 900)); return go('zed', 'ann'); })());
await no('own diner', go('ann', 'ann')); await no('as somebody else', go('bob', 'ann', { bend: { from: 'cat' } })); await no('own time', go('bob', 'ann', { bend: { at: Timestamp.fromMillis(Date.now()) } }));
await no('an old set', go('bob', 'ann', { v: 4 })); await no('another day', go('bob', 'ann', { day: today - 1 })); await no('gate not moved', go('bob', 'ann', { gate: 0 })); await no('extra field', go('bob', 'ann', { bend: { win: true } }));

// ---- A real one: exactly the six drawn pieces open, to this player alone.
await no('a loss that lies', go('bob', 'ann', { stake: 10, lost: 5 })); await no('a base that lies', go('bob', 'ann', { base: 5000 })); await no('the gate as the game wrote it before (sum)', go('bob', 'ann', { stake: 10, old: true }));
await no('the old name of a match', go('bob', 'ann', { id: `bob_${today}_1` })); await yes('asks whether there was a match', getDoc(doc(b, 'duels', 'ann', 'matches', 'bob_v5')));
await no('more than a tenth of the keeper\'s fame', go('bob', 'ann', { stake: 101 }));
await yes('challenge', go('bob', 'ann', { stake: 100 })); await no('the same set again', go('bob', 'ann', { stake: 10 }));
{ const g = await gateOf('ann'); if (g.n !== 1 || g.base !== 1000 || g.lost !== 0) throw new Error('gate ' + JSON.stringify(g)); }
const pass = (await getDoc(doc(b, 'passes', 'bob'))).data(), open = drawn(pass.at.toMillis()), id = 'bob_v5';
for (const p of parts) await (open.includes(p) ? yes : no)('piece ' + p, getDoc(doc(b, 'duels', 'ann', 'parts', p)));
await no('a drawn piece, by a third player', getDoc(doc(as('cat'), 'duels', 'ann', 'parts', open[0])));
await no('change the match', updateDoc(doc(b, 'duels', 'ann', 'matches', id), { set: '[1]' })); await no('take it back', deleteDoc(doc(b, 'duels', 'ann', 'matches', id))); await no('take the pass back', deleteDoc(doc(b, 'passes', 'bob')));
await yes('own match', getDoc(doc(b, 'duels', 'ann', 'matches', id))); await no('match of others', getDoc(doc(as('cat'), 'duels', 'ann', 'matches', id)));
await yes('the keeper looks for matches', getDocs(query(collection(a, 'duels', 'ann', 'matches'), where('at', '>', Timestamp.fromMillis(0)), orderBy('at'), limit(20)))); await no('a player lists them', getDocs(collection(b, 'duels', 'ann', 'matches')));
await no('two matches on one pass', (async () => { const w = writeBatch(b); w.set(doc(b, 'duels', 'ann', 'matches', `bob_${today}_9`), { from: 'bob', fromName: 'b', fromCode: code, look: 8, frame: '', stake: 100, v: 5, set: '[]', at: serverTimestamp() }); return w.commit(); })());
await yes('the keeper changes the set', keep(a, 'ann', 6)); for (const p of open) await no('the new set stays closed', getDoc(doc(b, 'duels', 'ann', 'parts', p)));

// ---- Limits: 2 at one diner, 3 a day, 6 at one keeper.
await yes('second at the same diner, a new set', go('bob', 'ann', { stake: 50 })); await keep(a, 'ann', 7); await no('third at the same diner', go('bob', 'ann', { stake: 10 })); await no('a list that forgets', go('bob', 'cat', { list: ['cat'] }));
await yes('third of the day elsewhere', go('bob', 'cat')); await no('fourth of the day', go('bob', 'dan'));
await yes('third at this keeper', go('cat', 'ann', { stake: 10 })); for (const uid of ['gus', 'hal', 'ivy']) await yes(uid + ' at this keeper', go(uid, 'ann', { stake: 10 }));
await no('seventh at this keeper', go('eve', 'ann', { stake: 10 })); await no('a count that lies', go('eve', 'ann', { stake: 10, gate: 6 }));
await no('a gate pushed for nothing', setDoc(doc(as('dan'), 'gates', 'eve'), { day: today, n: 1, base: 1000, lost: 0, at: serverTimestamp() }));
{ const g = await gateOf('ann'); if (g.n !== 6 || g.lost !== 0) throw new Error('holds and ties are never told: ' + JSON.stringify(g)); }

// ---- A won challenge is told: once, by the challenger, for the own last match, with its stake, the same day. bob's last one: 100 at cat.
await no('told without the gate', tell('bob', { skip: ['gate'] })); await no('a gate moved without the pass', tell('bob', { skip: ['pass'] }));
await no('told with more than the stake', tell('bob', { add: 150 })); await no('told with less than the stake', tell('bob', { add: 10 }));
await no('told and counted as a challenge', tell('bob', { gate: { n: 2 } })); await no('told with a new time', tell('bob', { gate: { at: serverTimestamp() } }));
await no('told to another gate', tell('bob', { to: 'ann', add: 100 })); await no('the match of another, told by cat', tell('cat', { pass: 'bob' }));
await no('cat tells its own match with the stake of bob', tell('cat', { add: 100 }));
await yes('told', tell('bob')); await no('told twice', tell('bob', { add: 100 })); await no('told taken back', updateDoc(doc(b, 'passes', 'bob'), { told: false }));
{ const g = await gateOf('cat'); if (g.lost !== 100 || g.n !== 1 || g.base !== 1000) throw new Error('told ' + JSON.stringify(g)); }
await no('cat has lost a tenth of its fame today: not even 10', go('dan', 'cat', { stake: 10 }));
await admin(db => setDoc(doc(db, 'passes', 'gus'), { day: today - 1, list: ['ann'], to: 'ann', v: 7, auto: false, at: Timestamp.fromMillis(Date.now() - DAY) })); await no('told a day later', tell('gus'));
// What is left: 1000 had, 95 lost, so 5 is left; the smallest stake, 10, can always be made, 50 cannot.
await admin(db => setDoc(doc(db, 'gates', 'eve'), { day: today, n: 1, base: 1000, lost: 95, at: Timestamp.fromMillis(Date.now() - 1000) }));
await no('more than is left', go('hal', 'eve', { stake: 50 })); await yes('the smallest stake while anything is left', go('hal', 'eve', { stake: 10 }));
{ const g = await gateOf('eve'); if (g.n !== 2 || g.base !== 1000 || g.lost !== 95) throw new Error('the day goes on ' + JSON.stringify(g)); }
// A gate written by the game before: { day, n, sum, at }. n goes on, lost counts as 0 and base is the fame now, whatever the sum.
await admin(db => setDoc(doc(db, 'gates', 'dan'), { day: today, n: 5, sum: 500, at: Timestamp.fromMillis(Date.now() - 1000) }));
await no('an old gate with a base that lies', go('ivy', 'dan', { stake: 100, base: 2000 })); await no('an old gate with a count that starts again', go('ivy', 'dan', { stake: 100, gate: 1 }));
await yes('an old gate goes on', go('ivy', 'dan', { stake: 100 })); await no('and stops at 6', go('hal', 'dan', { stake: 10 }));
{ const g = await gateOf('dan'); await admin(db => setDoc(doc(db, 'gates', 'dan'), { day: today, n: g.n, sum: 600, at: g.at })); }
await yes('a win told to an old gate', tell('ivy')); { const g = await gateOf('dan'); if (g.lost !== 100 || g.base !== 1000 || 'sum' in g) throw new Error('old gate told ' + JSON.stringify(g)); }

await admin(async db => { await setDoc(doc(db, 'passes', 'bob'), { day: today - 1, list: ['ann', 'ann', 'cat'], to: 'cat', v: 5, at: Timestamp.fromMillis(Date.now() - DAY) }); await setDoc(doc(db, 'gates', 'ann'), { day: today - 1, n: 6, base: 1000, lost: 100, at: Timestamp.fromMillis(Date.now() - DAY) }); await deleteDoc(doc(db, 'duels', 'ann', 'matches', `bob_${today}_1`)); });
await no('a new day, but the loss of yesterday', go('bob', 'ann', { lost: 100 })); await yes('a new day', go('bob', 'ann'));
// ---- A door on automatic: no pieces to read, and the same player may come twice a day.
const fay = as('fay'); await setDoc(doc(fay, 'shops', 'fay'), shop('fay', 1000)); await yes('an automatic door', setDoc(doc(fay, 'duels', 'fay'), { ...sign('fay', 5), auto: true })); await no('automatic is yes or no', setDoc(doc(fay, 'duels', 'fay'), { ...sign('fay', 6), auto: 'x' })); await no('another kind of door under the same version', setDoc(doc(fay, 'duels', 'fay'), sign('fay', 5)));
await yes('a door needs no set to challenge', go('fay', 'eve', { stake: 10 })); await no('says there is a set', go('eve', 'fay', { stake: 10, auto: false })); await no('says automatic where there is a set', go('eve', 'cat', { stake: 10, auto: true }));
await yes('challenge', go('eve', 'fay', { stake: 100 })); await no('the name of a set match', go('eve', 'fay', { stake: 10, id: 'eve_v5' })); await yes('once more', go('eve', 'fay', { stake: 100 })); await no('no third', go('eve', 'fay', { stake: 10 }));
await keep(fay, 'fay', 7); for (const p of parts) await no('a set hung later stays closed', getDoc(doc(as('eve'), 'duels', 'fay', 'parts', p)));
// What v13.94 to v13.96 write: hanging the sign goes on, a challenge is refused as a whole and nothing is staked.
await yes('an old game hangs its sign', keep(as('dan'), 'dan', 9));
await no('an old game challenges', (async () => { const db = as('dan'), at = serverTimestamp(), w = writeBatch(db); w.set(doc(db, 'duels', 'eve', 'matches', `dan_${today}_1`), { from: 'dan', fromName: 'dan', fromCode: code, look: 8, frame: '', stake: 10, v: 5, set: '[]', at }); w.set(doc(db, 'passes', 'dan'), { day: today, list: ['eve'], to: 'eve', v: 5, at }); const g = (await getDoc(doc(db, 'gates', 'eve'))).data(); w.set(doc(db, 'gates', 'eve'), { day: today, n: (g?.n || 0) + 1, at }); return w.commit(); })());
if ((await getDoc(doc(as('dan'), 'passes', 'dan'))).exists()) throw new Error('the refused challenge used up a try');
await admin(db => setDoc(doc(db, 'boards', 'blocked'), { uids: ['dan'] })); await no('a blocked player', go('dan', 'eve'));
// ---- The draw is fair and the rules agree with the game on it.
const seen = {}; for (let ms = 1.8e12; ms < 1.8e12 + 729; ms++) for (const p of drawn(ms)) seen[p] = (seen[p] || 0) + 1; for (const p of parts) if (seen[p] !== 243) throw new Error('uneven draw ' + p);
for (let i = 0; i < 25; i++) {
  const ms = Date.now() - Math.floor(Math.random() * 1e9), want = drawn(ms);
  await admin(db => setDoc(doc(db, 'passes', 'eve'), { day: 1, list: ['cat'], to: 'cat', v: 5, at: Timestamp.fromMillis(ms) }));
  for (const p of parts) await (want.includes(p) ? yes : no)(`draw ${ms} ${p}`, getDoc(doc(as('eve'), 'duels', 'cat', 'parts', p)));
}
console.log(`Rules passed: ${n} checks`); await env.cleanup(); process.exit(0);
