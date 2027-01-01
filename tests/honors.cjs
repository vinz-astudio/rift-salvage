// Run from the game root: node tests/honors.cjs
// Frames and medals: when they open, what counts, what stays, and what other players are shown.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}; let now = 1.8e12; const els = {}, db = {};
const get = id => els[id] ??= { hidden: false, innerHTML: '', classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, confirm: () => true, document: { getElementById: get, createElement: get, querySelector: () => null, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
  localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop, wall: () => now });
vm.runInContext('Date.now = () => wall()', c);
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app', 'social']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
const { RIFT_GAME: G, RIFT_HONORS: H, RIFT_SOCIAL, RIFT_ADVENTURE: A } = c.window, s = require("./saves/older.cjs")(G.state, G.D), D = G.D, social = RIFT_SOCIAL._test;
const book = () => G.codexBook(true), mark = id => H.look(s, book()).find(m => m.id === id), json = v => JSON.stringify(v);
const waits = () => [...c.window.__RIFT_TEST__.todoList()].filter(x => x[2] === '#btnMe').map(x => x[0]);

// Every mark can be drawn and each frame looks different.
assert.equal(H.medals.length, 31); assert.equal(H.frames.length, 24); assert.equal(new Set(H.MARKS.map(m => m.id)).size, H.MARKS.length);
assert.equal(new Set(H.frames.map(m => H.face(8, m.frame, 40))).size, 24); for (const m of H.frames) { assert.equal(m.frame, m.id, 'a frame is named after its mark'); assert.notEqual(H.face(8, m.id, 40), H.face(8, '', 40)); }
// Each medal and frame takes its own cell of the painted sheets: the cells are all different and none lies outside the grid.
const cells = (list, html, cols, rows) => list.map(m => { const [, x, y] = html(m).match(/--x:(\d+);--y:(\d+)/); assert(+x < cols && +y < rows, m.id); return x + ',' + y; });
assert.equal(new Set(cells(H.medals, m => H.medal(m.id, 30), 8, 4)).size, 31);
assert.equal(new Set(cells(H.frames, m => H.face(8, m.frame, 40), 6, 4)).size, 24);
for (const m of H.medals) assert(H.medal(m.id, 30).startsWith(`<span class="medal" title="${m.name}" style="--s:30px">`) && !('ico' in m));
assert(!H.face(8, '', 40).includes('frame-pic') && H.face(8, '', 40).includes('<svg') && !H.face(8, 'nope', 40).includes('frame-pic'), 'no frame keeps the thin ring');

// Closed until the last floor: nothing to claim, and boss times before that do not count.
// The player's pages are there from the start; boards say how far away they are, and nothing can be claimed.
const page = () => get('socialBody').innerHTML, visit = v => { get('btnMe').onclick(); assert.equal(get('socialTabs').dataset.page, 'me'); social.openView(v); assert.equal(get('socialTabs').dataset.page, v); return page(); };
assert(get('btnMe').innerHTML.includes('class="face"'), 'the face is drawn with the numbers on top');
// A page that is closed does not open: its key says what opens it in one toast and the player stays on the card.
const shutView = (v, need) => { get('btnMe').onclick(); get('toast').textContent = ''; social.openView(v); assert.equal(get('socialTabs').dataset.page, 'me', v + ' stays closed'); assert(get('toast').textContent.includes(need), v + ': ' + get('toast').textContent); };
shutView('event', '再打败 3 位首领开放'); shutView('friends', `扩建到 ${D.FEATURE_BEFORE.friends} 级开放`);
for (const v of ['marks', 'board']) shutView(v, `扩建到 ${D.FEATURE_BEFORE.rank} 级开放`);
assert(visit('me').includes('id="meLook"'), 'the card, sign-in and settings are always open');
s.floor = D.FEATURE_BEFORE.friends - 1; assert(visit('friends').includes('join-page'), 'friends open at level ' + D.FEATURE_BEFORE.friends + ' and need an account');
G.save(); assert(!H.isOpen(s)); assert.equal(waits().length, 0); social.openCard(); assert.equal(s.social?.mail?.length || 0, 0);
assert.equal(json(['fame1', 'fame2'].map(id => H.MARKS.find(m => m.id === id).need)), '[20000,60000]', 'the reputation medals ask for what a good rating holds');
s.rep = 30000; G.save(); s.rep = 10; H.bossWon(s, 'boss', 20); assert.equal(json(s.honors.best), '{}'); assert.equal(H.claim(s, 'fame1', book()), null);
s.floor = D.FEATURE_BEFORE.rank - 1; G.save(); assert(H.isOpen(s), 'boards open at level ' + D.FEATURE_BEFORE.rank); assert(!waits().includes('[data-claim="story"]'), 'the finished diner is not done yet');
s.floor = D.FLOORS.length - 1; G.save(); assert(H.isOpen(s)); social.openCard(); social.openCard(); assert.equal(s.social.mail.length, 1, 'told once'); assert.equal(get('socialDock').hidden, false, 'guests see strolling, friends and duels too');

// Fame that fell again still counts. A claim gives medal and frame once.
const LEVELS = ['[data-claim="level10"]', '[data-claim="level17"]', '[data-claim="level23"]'];
assert(mark('fame1').ready); assert.deepEqual(waits(), ['[data-claim="story"]', ...LEVELS, '[data-claim="fame1"]']);
assert(H.claim(s, 'story', book())); assert.equal(H.claim(s, 'story', book()), null); assert.equal(s.honors.frame, 'story'); assert.equal(json(s.honors.show), '["story"]'); assert.deepEqual(waits(), [...LEVELS, '[data-claim="fame1"]']);
// The level medals: a medal each and no frame, for the level the diner has now (a save that is there already claims at once), and the how says the level.
for (const [id, lv] of [['level10', 10], ['level17', 17], ['level23', 23]]) { const m = mark(id); assert(m.tier && !m.frame && m.need === lv && m.how.includes('扩建到 ' + lv + ' 级') && m.ready, id); }
{ const was = s.floor; s.floor = 15; assert(mark('level10').ready && !mark('level17').ready && !mark('level23').ready); assert(mark('level17').share < 1); s.floor = was; }
assert(H.claim(s, 'level10', book())); assert.deepEqual(waits(), ['[data-claim="level17"]', '[data-claim="level23"]', '[data-claim="fame1"]']); s.honors.show = ['story']; delete s.honors.got.level10;
assert(H.readBadge({ medals: ['level23'] }).medals.includes('level23'), 'other players see it');

// Bosses: the highest level only, the fastest time stays, and the time needed is the full-speed time of the rating.
for (const b of A.BOSSES) { const t = H.bossTime(b.key); assert(A.rateBattle({ elapsedSec: t - 1, boss: true, level: 3, par: b.grades[2].par }).score > A.rateBattle({ elapsedSec: t + 1, boss: true, level: 3, par: b.grades[2].par }).score); }
H.bossWon(s, 'boss', H.bossTime('boss') + 9); assert(!mark('boss').ready); assert(mark('boss').share < 1);
H.bossWon(s, 'boss', H.bossTime('boss')); H.bossWon(s, 'boss', 900); assert(mark('boss').ready); assert.equal(mark('bosses').now, 1);
for (const k of ['boss2', 'boss3', 'boss4', 'boss5']) H.bossWon(s, k, 50); assert(mark('bosses').ready);

// The codex: what was owned once stays collected after it is gone.
const before = book(), gear = Object.keys(D.EQUIP_ITEMS)[0]; assert(before.total > 400 && before.got > 0);
s.adv.gearInv[gear] = 1; s.adv.tree = { ...s.adv.tree, [Object.keys(A.TREE)[0]]: 1 }; G.save(); const full = book(); assert(full.got > before.got);
delete s.adv.gearInv[gear]; s.adv.tree = {}; G.save(); assert.equal(book().got, full.got);
s.dishes.push({ id: 5, name: 'x', edibleStars: 1, darkStars: 0, materials: {}, reqLevel: 1, steps: 1 }); assert.equal(book().total, full.total, 'own dishes have no end and do not count');
for (const id of Object.keys(D.ITEMS)) if (!s.discoveredItems.includes(id)) s.discoveredItems.push(id); assert(mark('codex50').ready); assert(!mark('codex100').ready);

// Guests: different players, each once.
for (const id of ['a', 'b', 'a', 'c', 'd']) H.addFan(s, id); assert.equal(mark('fans1').now, 4); H.addFan(s, 'e'); assert(mark('fans1').ready);

// At most three medals are shown, only owned things can be worn, and all of it survives a reload.
for (const id of ['codex50', 'fame1', 'boss', 'bosses']) assert(H.claim(s, id, book()), id);
assert.equal(json(s.honors.show), '["story","codex50","fame1"]'); H.show(s, 'boss'); assert.equal(json(s.honors.show), '["codex50","fame1","boss"]'); H.show(s, 'fame1'); H.show(s, 'fame2'); assert.equal(json(s.honors.show), '["codex50","boss"]');
H.wear(s, 'fame2'); assert.equal(s.honors.frame, 'story'); H.wear(s, 'bosses'); assert.equal(s.honors.frame, 'bosses');
assert.equal(json(H.normalize(JSON.parse(json(s.honors)))), json(s.honors));
assert.equal(json(H.normalize({ got: { story: 1, nope: 1, constructor: 1 }, frame: 'boss', show: ['story', 'story', 'nope'], best: { x: 1, boss: 'a' } })), json({ open: false, told: false, gm: false, off: false, rep: 0, got: { story: 1 }, fixed: 2, best: {}, times: {}, event: { week: 0, scale: 0, best: 0, sent: 0, day: 0, used: 0, pay: 0, got: [] }, past: null, prizes: [], before: '', fun: { week: 0, plays: 0, best: 0, sent: 0, paid: 0, won: {}, say: '' }, kit: null, ring: '', owed: [], given: [], engraved: [], frame: '', show: ['story'] }));

// Other players: only known frames and medals are read from their card.
assert.equal(json(H.badge(s)), '{"frame":"bosses","medals":["codex50","boss"]}');
assert.equal(json(H.readBadge({ frame: '"><img>', medals: ['bosses', 'story', 'story', '__proto__', 7] })), '{"frame":"","medals":["story"]}'); assert.equal(json(H.readBadge(null)), '{"frame":"","medals":[]}');

// The card draws every state.
for (const x of ['data-claim="fans1"', 'data-show="boss"', '展示中']) assert(visit('marks').includes(x), x);
assert(visit('me').includes('data-frame="fame2"')); assert(!visit('board').includes('次开放'));
for (const b of A.BOSSES.slice(0, 3)) s.bestTimes[A.bossKey(b.key, 0)] = 60; assert(!visit('event').includes('次开放'), 'three bosses beaten: the event is open');
{ G.hud(); const drawn = get('btnMe').innerHTML; H.wear(s, ''); G.hud(); assert.notEqual(get('btnMe').innerHTML, drawn, 'the frame worn shows on the top bar'); s.bossSprite = 3; const bare = get('btnMe').innerHTML; G.hud(); assert.notEqual(get('btnMe').innerHTML, bare, 'and the look'); }
console.log('Honors passed: opening, marks, codex record, claims, card, other players');
{ // Old boss times: a medal reached under the rules of its day is given, then all times start again, once.
  const old = best => ({ open: true, got: { story: 1 }, best }), h = H.normalize(old({ boss: 90, boss2: 130, boss3: 100 })); assert(h.got.boss && h.got.boss3 && !h.got.boss2 && !h.got.bosses); assert.equal(json(h.best), '{}');
  const one = H.normalize({ ...old({ boss: 50, boss2: 62, boss3: 79 }), fixed: true }); assert(one.got.boss && one.got.boss3 && !one.got.boss2 && !one.got.bosses); assert(H.normalize({ ...old({ boss: 50, boss2: 61, boss3: 79 }), fixed: true }).got.bosses);
  h.best.boss3 = 70; assert.equal(json(H.normalize(h).best), '{"boss3":70}', 'only once');
}
{ // Medals keep their aspect ratio and never get squashed by route-card/span rules or narrowed <i> wrappers.
  const css = fs.readFileSync('styles.css', 'utf8');
  assert(/\.medal\s*,\s*\.medal-pic\s*\{\s*max-width:\s*none\s*!important/.test(css), 'medals cannot be squashed horizontally');
  assert(!/#missions #raidEvent \.raid-medals i\s*\{\s*width:\s*21px/.test(css), 'event medal wrapper must not be narrower than its medal');
}
