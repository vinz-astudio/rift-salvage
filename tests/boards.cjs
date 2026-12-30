// Run from the game root: node tests/boards.cjs
// The permanent boards: what is sent, who is shown, ties, places beyond the list, the switch, GM saves and the block list.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = 1.8e12, uid = 'uid-me', synced = true, fails = false; const els = {}, db = {}, calls = [];
const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, confirm: () => true, document: { getElementById: get, createElement: get, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
  localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
vm.runInContext('Date.now = () => wall()', c);
const server = { ranks: {}, shops: {}, blocked: [] }, list = () => Object.values(server.ranks);
const say = (name, f) => async (...a) => { calls.push(name); if (fails) throw new Error('offline'); return f(...a); };
c.window.RiftCloud = { user: { uid }, social: { shop: say('shop', async id => server.shops[id] || null), inbox: async () => [], notices: async () => [] }, ranks: {
  put: say('put', row => { if (row) server.ranks[row.uid] = JSON.parse(JSON.stringify({ ...row, ...Object.fromEntries(['codex', 'fame', 'fans', 'bossh'].map(k => [k + 'At', now])) })); else delete server.ranks[uid]; }),
  top: say('top', (k, low, n) => list().filter(r => r[k]).sort((a, b) => low ? a[k] - b[k] : b[k] - a[k]).slice(0, n)), of: say('of', ids => list().filter(r => ids.includes(r.uid))),
  above: say('above', (k, low, v) => list().filter(r => low ? r[k] < v : r[k] > v).length), eventPut: async () => {}, blocked: say('blocked', () => server.blocked) } };
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
const G = c.window.RIFT_GAME, wrapped = Object.create(G, { synced: { get: () => synced } }); c.window.RIFT_GAME = wrapped;
vm.runInContext(fs.readFileSync('social.js', 'utf8'), c, { filename: 'social.js' });
const { RIFT_HONORS: H, RIFT_BOARDS: B, RIFT_SOCIAL } = c.window, s = G.state, D = G.D, T = RIFT_SOCIAL._test, boards = T.boards, page = () => get('socialBody').innerHTML, total = G.codexBook(true).total;
G.account().nickname = '废土店长';
const other = (id, o) => { server.ranks[id] = { uid: id, code: 'ABCD2345', name: '店 ' + id, look: 9, frame: '', medals: [], ...o }; };
const see = async (b, all, k) => { boards._test.pick(b, all, k); get('socialTabs').dataset.page = 'board'; await boards._test.load(); return page(); };
const names = html => [...html.matchAll(/class="rank-no n(\d+)".*?<b>(.*?)<\/b>/gs)].map(m => m[1] + ':' + m[2].replace(/<[^>]*>/g, ''));

(async () => {
  // The rules know the size of the codex and the fastest boss times. A new entry in the game changes the number there too, and the rules go out first.
  const rules = fs.readFileSync('firestore.rules', 'utf8');
  // - 2: ur_22 and ur_25 left the collection (D.COLLECTION). The three recipes that became ultra-rare are still one entry each. + 9: the new rugs. + 4: the four dark decor furniture pieces.
  assert.equal(total, 489 - 32 + 108 - 4 + 10 + 15 + 18 + 4 - 2 + 9 + 4);
  // The rules may allow more than there is: 4 entries left the game in v13.51 and the rules on the server stayed as they were.
  const most = Number(/scoreOk\('codex', 1, (\d+)\)/.exec(rules)[1]); assert(most >= total || fs.readFileSync('boards.js', 'utf8').includes(`CODEX_MOST = ${most};`), 'more than the server takes must not be sent: ' + total);
  for (const [k, v] of Object.entries(B.LEAST)) if (k !== 'score') { assert(rules.includes(`scoreOk('${k}', ${v}, 3600)`), k); assert(v < H.bossTime(k.replace(/h$/, '')) / 2); }
  const cloud = fs.readFileSync('cloud-sync.js', 'utf8'); for (const k of B.KEYS) { assert(cloud.match(/SCORES = \[(.*?)\]/)[1].includes(`'${k}'`), k); assert(rules.includes(`'${k}', '${k}At'`), k); }

  // Before the main line ends nothing is sent.
  await boards.rest(); assert.deepEqual(calls, []);
  // The event is open earlier, so its page can take a new player off the lists.
  assert(boards.toggle().includes('id="rankOn"')); get('rankOn').checked = false; boards.bindToggle(() => {}); get('rankOn').onchange(); await new Promise(r => setImmediate(r)); assert.equal(boards.hidden(), 'off'); assert(calls.length > 0 && !server.ranks[uid]);
  get('rankOn').checked = true; get('rankOn').onchange(); await new Promise(r => setImmediate(r)); assert.equal(boards.hidden(), ''); assert(!server.ranks[uid], 'not on the boards before the last floor'); calls.length = 0;
  s.floor = D.FLOORS.length - 1; s.rep = 5000.7; G.save(); synced = false; await boards.rest(); assert.deepEqual(calls, []); synced = true;   // nor while it is open which save counts
  await boards.rest(); assert.deepEqual(calls, ['put']); let mine = server.ranks[uid];
  assert.equal(mine.fame, 5000); assert(mine.codex > 0); assert(!('fans' in mine) && !('bossh' in mine), 'no score, no line'); assert.equal(mine.code, T.codeOf(uid));
  now += 1700000; await boards.rest(); assert.equal(calls.length, 1); now += 200000; await boards.rest(); assert.equal(calls.length, 2, 'every half hour at most');

  // Friends first. Equal scores: the earlier one is ahead. Our own line is always the one of now.
  other('f1', { fame: 9000, fameAt: 5, codex: 9999, codexAt: 9 }); other('f2', { fame: 9000, fameAt: 3 }); other('x1', { fame: 7000, fameAt: 1 });
  T.S().friends = [{ uid: 'f1', name: 'f1' }, { uid: 'f2', name: 'f2' }, { uid: 'f3', name: 'f3' }]; s.rep = 8000; calls.length = 0;
  let html = await see('fame', false); assert.deepEqual(names(html), ['1:店 f2', '2:店 f1', '3:废土店长']); assert(html.includes('名声再涨 1,000 追上第 2 名')); assert(html.includes('还有 1 位好友没有上榜'));
  assert.equal(calls.filter(x => x === 'of').length, 1); assert(!calls.includes('top'));
  s.rep = 9000; html = await see('fame', false); assert.deepEqual(names(html)[2], '3:废土店长'); assert(html.includes('和第 2 名同分')); assert(html.includes('<small>我的名次</small><b>3</b>'), 'our place at the bottom'); assert.equal(calls.filter(x => x === 'of').length, 1, 'kept for ten minutes');
  html = await see('codex', false); assert(html.includes(`<em>${total}</em>`), 'never more than there is'); 
  html = await see('fame', true); assert.equal(names(html).length, 4);

  // Bosses: the fastest first, impossible times are not shown, nor those from before the grades (b4).
  other('b1', { bossh: 70, bosshAt: 1 }); other('b2', { bossh: 65.5, bosshAt: 1 }); other('b3', { bossh: 3, bosshAt: 1 }); other('b4', { boss: 20, bossAt: 1 }); H.bossWon(s, 'boss', 68.04);
  html = await see('boss', true, 'boss'); assert.deepEqual(names(html), ['1:店 b2', '2:废土店长', '3:店 b1']); assert(html.includes('再快 2.5 秒追上第 1 名'));

  // Outside the first 50 the server counts the place.
  for (let i = 0; i < 70; i++) other('m' + i, { fame: 20000 + i, fameAt: i }); boards._test.forget();
  html = await see('fame', true); assert.equal(names(html).length, 50); assert(html.includes('<small>我的名次</small><b>71</b>')); assert(/id="rankMine" disabled/.test(html), 'no line of ours to go to'); assert.equal(calls.filter(x => x === 'above').length, 1);
  calls.length = 0; await see('fame', true); assert(!calls.includes('above'));

  // Popularity: only guests with the last floor, each once.
  const card = floor => ({ uid: 'g', code: 'ABCD2345', name: 'g', rep: 1, cardJson: JSON.stringify({ floor, layout: [{ id: 'f_counter', x: 1, y: 1 }] }) });
  server.shops.g1 = card(D.FLOORS.length - 1); server.shops.g2 = card(2); T.S().paid = { 'g1:1': 2, 'g1:2': 1, 'g2:1': 1 };
  await T.checkGuests(); await T.checkGuests(); assert.equal(JSON.stringify(T.S().grads), JSON.stringify([T.codeOf('g1')])); assert.equal(calls.filter(x => x === 'shop').length, 2, 'each guest is asked for once');
  assert.equal(B.mine(s, { uid }, G.codexBook()).fans, 1);

  // Taken off by hand: gone for everyone, and told to the player.
  server.blocked = ['m69', uid]; boards._test.forget(); html = await see('fame', true); assert(!html.includes('店 m69<')); assert(!names(html).some(x => x.includes('废土店长'))); assert(html.includes('已被移出排行榜')); server.blocked = [];

  // The switch and GM gifts take the line away; the rewards stay.
  H.of(s).off = true; boards._test.forget(); html = await see('fame', true); assert(!server.ranks[uid]); assert(!names(html).some(x => x.includes('废土店长'))); assert(html.includes('id="rankOn" >'));
  H.of(s).off = false; H.of(s).gm = true; boards._test.forget(); html = await see('fame', true); assert(!server.ranks[uid]); assert(html.includes('用过 GM 功能') && !html.includes('rankOn')); assert(H.look(s, G.codexBook()).some(m => m.ready));
  assert(H.normalize(JSON.parse(JSON.stringify(s.honors))).gm, 'the note survives a reload'); H.of(s).gm = false;

  // No connection or rules not there yet: a plain sentence. Without an account: the way in.
  fails = true; boards._test.forget(); assert((await see('fame', true)).includes('暂时打不开')); fails = false;
  c.window.RiftCloud.user = null; boards.open(); assert(page().includes('登录 Google 游戏账户后')); c.window.RiftCloud.user = { uid };

  // Names are text, never markup.
  other('evil', { name: '<img src=x>', fame: 9e8, frame: '"><b>', medals: ['<i>'] }); boards._test.forget(); html = await see('fame', true); assert(!html.includes('<img')); assert(html.includes('&lt;img'));
  console.log('Boards passed: sending, order, ties, far places, guests, block list, switch, GM saves');
})().catch(e => { console.error(e); process.exit(1); });
