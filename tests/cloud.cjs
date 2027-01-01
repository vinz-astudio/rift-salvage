// Run from the game root: node tests/cloud.cjs
// Cloud saves: several devices on one fake account server. No progress a player made may vanish without a question or a backup.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, SAVE = 'rift_bistro_v7';
let now = new Date(2026, 11, 22, 12).getTime(), offline = false, lostAnswer = false;
const server = {};                                     // path -> document
const flush = async () => { for (let i = 0; i < 40; i++) await new Promise(r => setImmediate(r)); };
const firebase = () => ({
  initializeApp: noop, getFirestore: () => 'db', GoogleAuthProvider: class { setCustomParameters() {} }, getRedirectResult: async () => null, signInWithRedirect: noop, onAuthStateChanged: noop,
  doc: (base, ...path) => (base === 'db' ? path : [base, ...path]).join('/'), collection: (_db, ...path) => path.join('/'), query: noop, where: noop, orderBy: noop, limit: noop, getDocs: noop, addDoc: noop, deleteDoc: async path => { delete server[path]; }, getDoc: noop, serverTimestamp: () => now,
  setDoc: async (path, data) => { server[path] = { ...server[path], ...data }; },
  runTransaction: async (_db, fn) => {
    if (offline) throw new Error('offline');
    let write = null;
    const out = await fn({ get: async path => ({ exists: () => !!server[path], data: () => ({ ...server[path] }) }), set: (path, data) => { write = [path, data]; } });
    if (write) server[write[0]] = { ...server[write[0]], ...JSON.parse(JSON.stringify(write[1])) };
    if (lostAnswer) throw new Error('answer lost');
    return out;
  }
});
function device(db = {}, agent = 'Windows') {
  const els = {}, on = {}, timers = [], store = new Proxy({}, { ownKeys: () => Object.keys(db), getOwnPropertyDescriptor: (_, k) => k in db ? { enumerable: true, configurable: true, value: db[k] } : undefined,
    get: (_, k) => k === 'getItem' ? id => db[id] ?? null : k === 'setItem' ? (id, v) => { if (d.full?.(id, v)) throw new Error('quota'); db[id] = String(v); } : k === 'removeItem' ? id => { delete db[id]; } : db[k] });
  const canvas = new Proxy({}, { get: (o, k) => k in o ? o[k] : noop, set: (o, k, v) => (o[k] = v, true) });
  const get = id => { if (els[id]) return els[id]; const cls = new Set(); return els[id] = { id, classList: { contains: k => cls.has(k), toggle: (k, v = !cls.has(k)) => { v ? cls.add(k) : cls.delete(k); }, add: k => cls.add(k), remove: k => cls.delete(k) }, style: { setProperty: noop }, dataset: {}, innerHTML: '', querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop, getContext: () => canvas, getBoundingClientRect: () => ({ left: 0, top: 0, bottom: 600, width: 360, height: 600 }) }; };
  const listen = (k, f) => { (on[k] ??= []).push(f); }, fire = (k, e = {}) => (on[k] || []).forEach(f => f({ type: k, ...e }));
  const d = { db, on, get, fire, timers, reloads: 0, answer: true };
  const c = vm.createContext({ window: { addEventListener: listen, dispatchEvent: e => fire(e.type, e) }, navigator: { userAgent: agent }, performance: { now: () => 0 }, console, Image: class {}, CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    location: { reload: () => { d.reloads++; }, href: '' }, confirm: () => d.answer, FileReader: class { readAsText(t) { this.result = t; this.onload(); } },
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: listen, activeElement: null, hidden: false, title: '' },
    localStorage: store, setTimeout: (f, ms) => { timers.push([f, now + (ms || 0)]); return timers.length; }, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
  vm.runInContext('Date.now = () => wall()', c);
  c.askStub = { sure: async () => d.answer, text: async () => null };
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let s = fs.readFileSync(f + '.js', 'utf8');
    // The game's question card needs a real page: here it answers what d.answer says, like confirm() does.
    if (f === 'app') s = s.replace('const ASK = (() => {', 'const ASK = globalThis.askStub || (() => {');
    if (f === 'app') s = s.replace(/\}\)\(\);\s*$/, 'globalThis.game = { get state() { return state; }, saveState, sync, backups, importSave, syncNow, get asking() { return pendingCloudConflict; }, get stopped() { return otherTab; }, due() { lastPush = 0; } };})();');
    vm.runInContext(s, c, { filename: f + '.js' });
  }
  const auth = { currentUser: null };
  Object.assign(c, firebase(), { getAuth: () => auth, signInWithPopup: async () => { auth.currentUser = { uid: d.who }; return { user: auth.currentUser }; }, fbSignOut: async () => { auth.currentUser = null; } });
  vm.runInContext(fs.readFileSync('cloud-sync.js', 'utf8').replace(/^import [\s\S]*?;$/gm, ''), c, { filename: 'cloud-sync.js' });
  return Object.assign(d, { g: c.game, cloud: c.window.RiftCloud, document: c.document,
    async settle() { await flush(); now += 500; for (const t of timers.splice(0)) t[1] <= now ? t[0]() : timers.push(t); await flush(); },
    async login(who) { d.who = who; get('btnCoverGoogle').onclick(); await d.settle(); },
    enter() { get('coverScreen').classList.add('hidden'); },
    play(gold) { d.enter(); fire('pointerdown', { target: null }); d.g.state.gold = gold; d.g.saveState(); },
    async wait(ms = 90000, due = true) { if (due) d.g.due();      /* the next write of what was played is due */ now += ms; for (const t of timers.splice(0)) t[1] <= now ? t[0]() : timers.push(t); await d.settle(); },
    async away() { c.document.hidden = true; fire('visibilitychange'); await flush(); },
    async back() { c.document.hidden = false; fire('visibilitychange'); await d.settle(); },
    async pick(id) { get(id).onclick(); await d.settle(); },
    again: () => device({ ...db }, agent), gold: () => JSON.parse(db[SAVE]).gold });
}
const cloudGold = who => JSON.parse(server['saves/' + who].stateJson).gold;
// What a client before v13.31 does: it writes without looking.
const oldPush = (who, gold) => { const s = server['saves/' + who]; Object.assign(s, { stateJson: JSON.stringify({ ...JSON.parse(s.stateJson), gold }), updatedAt: now, summary: { gold, rep: 0, exploreLv: 1 } }); };
async function pair(who, gold = 1000) {                 // a PC with progress and a phone that follows it
  const pc = device(); pc.play(gold); await pc.login(who); assert.equal(cloudGold(who), gold);
  let phone = device({}, 'iPhone'); await phone.login(who); assert.equal(phone.reloads, 1, 'an untouched device takes the account copy without asking');
  phone = phone.again(); await phone.login(who); phone.enter(); await flush(); assert.equal(phone.g.state.gold, gold);
  return { pc, phone };
}

(async () => {
  // 1. A new device with guest progress signs in: nothing is written before the player chose.
  {
    const pc = device(); pc.play(88888); await pc.login('a');
    const fresh = device({}, 'iPhone'); fresh.play(123); await fresh.login('a');
    assert(fresh.g.asking); fresh.g.saveState(); await fresh.wait(); await fresh.away(); await fresh.back();
    assert.equal(cloudGold('a'), 88888, 'the open question writes nothing');
    assert(fresh.get('cloudSyncInner').innerHTML.includes('88,888') && fresh.get('cloudSyncInner').innerHTML.includes('Windows'));
    // Closing the game without an answer asks again.
    const later = fresh.again(); await later.login('a'); assert(later.g.asking); assert.equal(cloudGold('a'), 88888);
    await later.pick('btnUseCloudSave'); assert.equal(later.gold(), 88888); assert.equal(later.reloads, 1);
    later.g.saveState(); assert.equal(later.gold(), 88888, 'nothing is saved between the switch and the reload');
    // The guest progress can be taken back, and then the account copy is the backup.
    const next = later.again(), guest = next.g.backups().find(b => b.why === 'device'); assert.equal(guest.gold, 123);
    assert.equal(JSON.parse(guest.data).gold, 123);
    // The other answer keeps the account copy as a backup.
    await fresh.pick('btnKeepLocalSave'); assert.equal(cloudGold('a'), 123); assert.equal(fresh.g.backups()[0].gold, 88888); assert.equal(fresh.g.asking, null);
    // The PC did nothing since, so it follows, with a backup.
    await pc.back(); assert.equal(pc.gold(), 123); assert.equal(pc.g.backups()[0].gold, 88888);
  }
  // The account copy changed while the question was open: ask again instead of replacing the newer one.
  {
    const pc = device(); pc.play(500); await pc.login('b'); const fresh = device(); fresh.play(7); await fresh.login('b');
    pc.play(900); await pc.wait(); assert.equal(cloudGold('b'), 900);
    await fresh.pick('btnKeepLocalSave'); assert.equal(cloudGold('b'), 900); assert.equal(fresh.g.asking.state.gold, 900);
  }
  // 2. Taking turns. The device in the background looks first and follows; it does not write its old progress.
  {
    const { pc, phone } = await pair('c'); await phone.away();
    pc.play(50000); await pc.wait(); assert.equal(cloudGold('c'), 50000);
    phone.g.saveState(); await phone.wait(); assert.equal(cloudGold('c'), 50000); assert.equal(phone.gold(), 50000); assert.equal(phone.reloads, 1);
  }
  // Both played: ask on the one that comes second, whichever is newer.
  {
    const { pc, phone } = await pair('d'); pc.play(50000); await pc.wait(); phone.play(1100); await phone.wait();
    assert.equal(cloudGold('d'), 50000); assert(phone.g.asking); assert.equal(phone.gold(), 1100);
    // Played without a network, then the network comes back.
    offline = true; pc.play(60000); await pc.wait(); assert.equal(cloudGold('d'), 50000); offline = false;
    pc.fire('online'); await flush(); assert.equal(cloudGold('d'), 60000);
  }
  // A device that only stands open does not disturb the one that is played.
  {
    const { pc, phone } = await pair('e'); 
    // By itself the diner writes every 5 minutes only: each write counts against the free amount of all players.
    for (let n = 0; n < 3; n++) { pc.g.state.gold += 5; pc.g.saveState(); await pc.wait(90000, false); } assert.equal(cloudGold('e'), 1000, 'the idle diner waits');
    for (let n = 0; n < 3; n++) { pc.g.saveState(); await pc.wait(90000, false); } assert.equal(cloudGold('e'), 1015);
    phone.play(2000); await phone.wait(); assert.equal(phone.g.asking, null); assert.equal(cloudGold('e'), 2000);
    pc.g.saveState(); await pc.wait(); assert.equal(pc.gold(), 2000);
  }
  // While the game stays open, what is played goes up every third minute; leaving and coming back send it at once.
  {
    const { pc, phone } = await pair('m'), play = async gold => { pc.play(gold); await pc.wait(90000, false); };
    pc.play(1999); await pc.wait(); now += 400000; await play(2000); assert.equal(cloudGold('m'), 2000, 'the first change after a quiet time goes up at once');
    await play(2001); assert.equal(cloudGold('m'), 2000, 'the next one waits'); await play(2002); assert.equal(cloudGold('m'), 2002);
    pc.play(2003); await pc.away(); assert.equal(cloudGold('m'), 2003, 'leaving does not wait'); await pc.back();
    pc.play(2004); await pc.back(); assert.equal(cloudGold('m'), 2004, 'coming back does not wait');
    // Leaving while the look of the timer is still on its way: that one would keep it for later, so it is sent after it.
    pc.play(2005); now += 90000; for (const t of pc.timers.splice(0)) t[1] <= now ? t[0]() : pc.timers.push(t); await pc.away(); assert.equal(cloudGold('m'), 2005);
    // The last change of a phone that never got out is not lost, and nothing is replaced without asking.
    await phone.back(); assert.equal(phone.gold(), 2005); const p = phone.again(); await p.login('m'); p.play(3000); offline = true; await p.away(); offline = false; assert.equal(cloudGold('m'), 2005);
    pc.play(4000); await pc.away(); assert.equal(cloudGold('m'), 4000); await p.back(); assert(p.g.asking); assert.equal(p.gold(), 3000);
  }
  // A clock that is ten minutes slow does not hide a write.
  {
    const { pc, phone } = await pair('f'); pc.play(3000); await pc.wait(); const real = now; now -= 600000; await phone.back(); assert.equal(phone.gold(), 3000);
    const p2 = phone.again(); await p2.login('f'); p2.play(4000); await p2.wait(); assert.equal(cloudGold('f'), 4000); now = real; await pc.back(); assert.equal(pc.gold(), 4000);
  }
  // The write arrived and its answer did not (a phone locked in the middle): no question about our own copy.
  {
    const { phone } = await pair('g'); lostAnswer = true; phone.play(1500); await phone.away(); lostAnswer = false; assert.equal(cloudGold('g'), 1500);
    const next = phone.again(); await next.login('g'); assert.equal(next.g.asking, null); assert.equal(next.reloads, 0); next.play(1600); await next.wait(); assert.equal(cloudGold('g'), 1600);
  }
  // 3. A client before v13.31 wrote over newer progress: the device that still has it asks, also after another device updated.
  {
    const near = gold => gold >= 50000 && gold < 51000;      // its own progress, plus what the diner may have sold meanwhile
    const { pc, phone } = await pair('h'); pc.play(50000); await pc.wait(); now += 5000; oldPush('h', 1000);
    await pc.back(); assert(pc.g.asking, 'not replaced silently'); assert(near(pc.gold()));
    const third = device(); await third.login('h'); const t2 = third.again(); await t2.login('h'); t2.play(1200); await t2.wait(); assert.equal(cloudGold('h'), 1200);
    const pc2 = pc.again(); await pc2.login('h'); assert(pc2.g.asking); assert(near(pc2.gold()));
    await pc2.pick('btnKeepLocalSave'); assert(near(cloudGold('h'))); assert.equal(pc2.g.backups()[0].gold, 1200); void phone;
  }
  // First start of this version on a device with an old save and an old mark.
  {
    const { pc } = await pair('i'), up = server['saves/i'].updatedAt, old = mark => { const db = { ...pc.db, ['rift_sync_i']: JSON.stringify({ at: mark }) }; delete db.rift_cloud_v2; return device(db); };
    const same = old(up); await same.login('i'); assert.equal(same.g.asking, null); assert.equal(same.g.sync.at, server['saves/i'].updatedAt);
    const behind = old(up - 5000); await behind.login('i'); assert(behind.g.asking);
  }
  // Two accounts on one device: the progress of one never lands on the other unasked.
  {
    const x = device(); x.play(10); await x.login('x1'); const y = device(); y.play(77777); await y.login('y1');
    x.get('btnAccount').onclick(); await x.pick('btnGoogleSignOut'); await x.login('y1'); assert.equal(cloudGold('y1'), 77777); assert.equal(x.gold(), 77777, 'x1 is safe in its account, so y1 loads'); assert.equal(cloudGold('x1'), 10);
    const z = device(); z.play(5); await z.login('x2'); z.get('btnAccount').onclick(); await z.pick('btnGoogleSignOut'); z.play(6); await z.login('y1'); assert(z.g.asking); assert.equal(cloudGold('y1'), 77777);
  }
  // Unreadable copies are never written over silently.
  {
    const { pc, phone } = await pair('j'); server['saves/j'].stateJson = '{broken'; server['saves/j'].updatedAt += 5000;
    await phone.back(); phone.play(3); await phone.wait(); assert.equal(server['saves/j'].stateJson, '{broken'); void pc;
    const { pc: p } = await pair('k'); const bad = device({ ...p.db, [SAVE]: '{half a save' }); assert.equal(bad.g.backups()[0].data, '{half a save');
    await bad.login('k'); bad.enter(); bad.g.saveState(); await bad.wait(); assert(bad.g.asking); assert.equal(cloudGold('k'), 1000);
  }
  // No room for a backup: nothing is replaced by itself, and the player may still say no.
  {
    const { pc, phone } = await pair('l'); pc.play(2000); await pc.wait(); phone.full = id => id === 'rift_backup_v1'; await phone.back();
    assert(phone.g.asking); assert.equal(phone.gold(), 1000); phone.answer = false; await phone.pick('btnUseCloudSave'); assert.equal(phone.gold(), 1000); assert.equal(phone.reloads, 0);
    // No room for the save itself: the sync record stays with the old progress.
    phone.full = id => id === SAVE; phone.answer = true; const at = phone.g.sync.at; await phone.pick('btnUseCloudSave'); assert.equal(phone.g.sync.at, at); assert.equal(phone.gold(), 1000); assert.equal(cloudGold('l'), 2000);
  }
  // The same game in two windows of one browser: the older window stops saving and reloads when used.
  {
    const db = {}, one = device(db); one.play(100); const two = device(db); two.play(900); one.g.state.gold = 101; one.g.saveState();
    assert.equal(two.gold(), 900); assert(one.g.stopped); one.fire('focus'); assert.equal(one.reloads, 1);
  }
  // Progress from the browser comes over only into a game that has not begun. A bad text changes nothing. Reset keeps a copy.
  // Settings have no page for copies, files or pasting: progress belongs to the account.
  {
    const from = device(); from.play(4321); const text = JSON.stringify({ state: JSON.parse(from.db[SAVE]) });
    const d = device(), was = d.g.state.gold; d.g.importSave('{oops'); d.g.importSave(JSON.stringify({ state: { boxes: [[]], dishes: 5 } })); assert.equal(d.g.state.gold, was);
    d.g.importSave(text); assert.equal(d.g.state.gold, 4321); d.play(9); d.answer = false; await d.g.importSave(text); assert.equal(d.g.state.gold, 9, 'a game that has begun is only replaced after a yes');
    d.answer = true; await d.g.importSave(text); assert.equal(d.g.state.gold, 4321); d.play(9);
    try { d.get('btnReset').onclick(); } catch {}         // drawing the workshop needs a real page
    assert.equal(d.g.backups()[0].gold, 9);
    const app = fs.readFileSync('app.js', 'utf8'), page = fs.readFileSync('index.html', 'utf8'); for (const word of ['存档备份', '导出存档', '导入存档', 'backupCard', 'importSaveInput']) assert(!app.includes(word) && !page.includes(word), word);
  }
  // ranks.put respects the 20s server cooldown (+5s margin) and ranks.eventPut skips equal/lower scores to avoid rule denies.
  {
    const d = device(); d.play(100); await d.login('rk');
    const row = fame => ({ code: 'ABCD2345', name: 'A', look: 1, frame: '', medals: [], fame });
    await d.cloud.ranks.put(row(100)); assert.equal(server['ranks/rk'].fame, 100);
    now += 10000; await d.cloud.ranks.put(row(200)); assert.equal(server['ranks/rk'].fame, 100, 'skip within 25s cooldown');
    now += 16000; await d.cloud.ranks.put(row(200)); assert.equal(server['ranks/rk'].fame, 200, 'write once cooldown passed');
    // Firestore Timestamp object form with badly slow client clock (age < -5000) still writes.
    const t0 = now; server['ranks/rk'].at = { toMillis: () => t0 + 10000 };
    await d.cloud.ranks.put(row(300)); assert.equal(server['ranks/rk'].fame, 300, 'slow clock beyond margin does not block');
    // null still deletes immediately regardless of cooldown.
    await d.cloud.ranks.put(null); assert.equal(server['ranks/rk'], undefined);
    // eventPut skips equal or lower score and writes strictly higher score.
    await d.cloud.ranks.eventPut(2973, { code: 'ABCD2345', name: 'A', look: 1, frame: '', medals: [], score: 500 });
    assert.equal(server['weeks/2973/damage/rk'].score, 500);
    const prevAt = server['weeks/2973/damage/rk'].scoreAt; now += 1000;
    await d.cloud.ranks.eventPut(2973, { code: 'ABCD2345', name: 'A', look: 1, frame: '', medals: [], score: 500 });
    assert.equal(server['weeks/2973/damage/rk'].scoreAt, prevAt, 'skip equal score');
    await d.cloud.ranks.eventPut(2973, { code: 'ABCD2345', name: 'A', look: 1, frame: '', medals: [], score: 400 });
    assert.equal(server['weeks/2973/damage/rk'].score, 500, 'skip lower score');
    await d.cloud.ranks.eventPut(2973, { code: 'ABCD2345', name: 'A', look: 1, frame: '', medals: [], score: 600 });
    assert.equal(server['weeks/2973/damage/rk'].score, 600, 'write higher score');
    await d.cloud.ranks.eventPut(2973, null); assert.equal(server['weeks/2973/damage/rk'], undefined);
  }
  const rules = fs.readFileSync('firestore.rules', 'utf8'); assert(rules.includes('request.resource.data.baseAt == resource.data.updatedAt'));
  console.log('Cloud passed: new device, turns, offline, lost answer, old clients, two accounts, two windows, backups');
})().catch(err => { console.error(err); process.exit(1); });
