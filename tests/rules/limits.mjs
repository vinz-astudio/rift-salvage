// Size bounds and the daily tally of what is sent to others, on the Firestore emulator. How to run: first lines of duel.mjs.
import fs from 'node:fs'; import path from 'node:path';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, addDoc, collection, writeBatch, runTransaction, serverTimestamp } from 'firebase/firestore';
const root = process.argv[2] || '.', read = f => fs.readFileSync(path.join(root, f), 'utf8');
const rules = read('firestore.rules'), DAY = 86400000, today = Math.floor((Date.now() + 28800000) / DAY);
let n = 0; const yes = async (what, p) => { try { await assertSucceeds(p); n++; } catch (e) { throw new Error('should be allowed: ' + what + '\n' + e.message); } };
const no = async (what, p) => { try { await assertFails(p); n++; } catch { throw new Error('should be refused: ' + what); } };
// The game's own sending, taken from cloud-sync.js.
const source = read('cloud-sync.js'), addCounted = new Function('me', 'doc', 'db', 'collection', 'runTransaction', 'serverTimestamp', 'addDoc',
  'return ' + source.slice(source.indexOf('async function addCounted'), source.indexOf('\n}\n', source.indexOf('async function addCounted')) + 2));
const send = (db, uid) => addCounted(() => ({ uid }), doc, db, collection, runTransaction, serverTimestamp, addDoc);
const mail = (from, more = {}) => ({ type: 'review', from, fromName: 'A', fromCode: 'ABCD2345', dish: 'soup', text: 'ok', at: Date.now(), ...more });
for (const required of [false, true]) {
  const env = await initializeTestEnvironment({ projectId: 'demo-rift', firestore: { rules: required ? rules.replace('function mustTally() { return false; }', 'function mustTally() { return true; }') : rules, host: '127.0.0.1', port: 8080 } });
  await env.clearFirestore();
  const a = env.authenticatedContext('a').firestore(), msgs = (db, to = 'b') => collection(db, 'inbox', to, 'msgs'), tally = doc(a, 'sent', 'a', 'kinds', 'mail');
  await (required ? no : yes)('a message without the tally, as older pages send it', addDoc(msgs(a), mail('a')));
  await yes('the game sends a message', send(a, 'a')('mail', ['inbox', 'b', 'msgs'], mail('a')));
  await yes('and a second one', send(a, 'a')('mail', ['inbox', 'b', 'msgs'], mail('a')));
  await env.withSecurityRulesDisabled(async c => { const t = (await import('firebase/firestore')); const s = (await t.getDoc(t.doc(c.firestore(), 'sent', 'a', 'kinds', 'mail'))).data(); if (s.n !== 2) throw new Error('tally ' + s?.n); });
  await no('a tally that does not count', setDoc(tally, { day: today, n: 1, last: 'x', at: serverTimestamp() }));
  await no('a tally of a kind that is none', setDoc(doc(a, 'sent', 'a', 'kinds', 'other'), { day: today, n: 1, last: 'x', at: serverTimestamp() }));
  await no('the tally of someone else', setDoc(doc(a, 'sent', 'b', 'kinds', 'mail'), { day: today, n: 1, last: 'x', at: serverTimestamp() }));
  if (required) {
    const two = writeBatch(a), one = doc(msgs(a));
    two.set(tally, { day: today, n: 3, last: 'b/' + one.id, at: serverTimestamp() }); two.set(one, mail('a')); two.set(doc(msgs(a)), mail('a'));
    await no('two messages on one count', two.commit());
    const twin = writeBatch(a);
    twin.set(tally, { day: today, n: 3, last: 'b/same', at: serverTimestamp() }); twin.set(doc(a, 'inbox', 'b', 'msgs', 'same'), mail('a')); twin.set(doc(a, 'inbox', 'c', 'msgs', 'same'), mail('a'));
    await no('two diners on one count', twin.commit());
    await env.withSecurityRulesDisabled(async c => { const t = (await import('firebase/firestore')); await t.setDoc(t.doc(c.firestore(), 'sent', 'a', 'kinds', 'mail'), { day: today, n: 100, last: 'x', at: new Date() }); });
    await no('past the day\'s number', send(a, 'a')('mail', ['inbox', 'b', 'msgs'], mail('a')));
    const report = { kind: 'bug', text: 't', from: 'a', fromCode: 'ABCD2345', fromName: 'A', version: '1', lang: 'zh', floor: 1, rep: 1, status: 'new', at: serverTimestamp() };
    await no('feedback without the tally', addDoc(collection(a, 'feedback'), report));
    await yes('feedback from the game', send(a, 'a')('feedback', ['feedback'], report));
  }
  await no('a name longer than any', send(a, 'a')('mail', ['inbox', 'b', 'msgs'], mail('a', { fromName: 'x'.repeat(41) })));
  await no('a code longer than any', send(a, 'a')('mail', ['inbox', 'b', 'msgs'], mail('a', { fromCode: 'x'.repeat(9) })));
  const card = { uid: 'a', code: 'ABCD2345', name: 'A', rep: 5, cardJson: '{}', at: 1 };
  await yes('the diner card as the game writes it', setDoc(doc(a, 'shops', 'a'), card));
  await no('a diner card with more in it', setDoc(doc(a, 'shops', 'a'), { ...card, more: 'x' }));
  await env.cleanup();
}
console.log('Limits passed:', n, 'checks');
process.exit(0);
