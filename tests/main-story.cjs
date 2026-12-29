// Run from the game root: node tests/main-story.cjs
// The story of the diner (story.js): whole sentences that fit the card, real pictures, each scene told once and in order, never in the way,
// the closing card of the tutorial after its story, the gift of the last scene, old saves, merging saves, English for every text.
// Values of the game come from another vm: they are compared as JSON text.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, KEY = 'rift_bistro_v7', read = f => fs.readFileSync(f, 'utf8'), plain = x => JSON.parse(JSON.stringify(x));
function boot(db = {}) {
  const els = {}, list = () => [];
  const make = () => ({ hidden: false, innerHTML: '', textContent: '', scrollTop: 0, classList: { contains: () => true, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: list, setAttribute: noop, addEventListener: noop, appendChild: noop, append: noop, insertAdjacentHTML: noop, getContext: () => null, remove: noop, focus: noop, click: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
  const get = id => els[id] ??= make();
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, Image: function () {}, document: { getElementById: get, createElement: make, querySelector: () => null, querySelectorAll: list, addEventListener: noop, activeElement: null, body: make(), documentElement: make() },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'events', 'duel', 'app', 'guide', 'story']) vm.runInContext(read(f + '.js'), c, { filename: f + '.js' });
  // The diner is calm: nothing open that the player has to answer first.
  for (const id of ['awayCard', 'advCard', 'farmSheet', 'duelStage', 'traderCall', 'guideTalk']) get(id).hidden = true;
  return { s: c.window.__RIFT_TEST__.getState(), D: c.window.RIFT_DATA, G: c.window.RIFT_GAME, T: c.window.RIFT_STORY, els, db };
}
// Play whatever waits, one scene after another: skipped (close) or read to the end (next). Returns the ids in the order they were told.
function drain(b, how = 'skip') {
  const told = [];
  for (let i = 0; i < 60; i++) {
    b.T._test.tick();
    const cur = b.T._test.cur; if (!cur) break;
    told.push(cur.s.id);
    if (how === 'skip') b.T._test.close();
    else { for (let n = 0; n < 99 && b.T._test.cur; n++) b.T._test.next(); }
  }
  return told;
}
const lastFloor = b => b.D.FLOORS.length - 1;
const rich = b => { const s = b.s; s.floor = lastFloor(b); s.guide.at = [99, 99, 99, 99]; s.urUnlocked = [...new Set([...s.urUnlocked, ...b.D.UR_RECIPES.map(r => r.id)])]; };
const oldSave = patch => { const a = boot(), sv = plain(a.s); delete sv.story; Object.assign(sv, patch(a)); return boot({ [KEY]: JSON.stringify(sv) }); };

const first = boot(), SCENES = first.T._test.SCENES, ids = plain(SCENES.map(s => s.id));
const scenes = plain(SCENES.map(s => ({ id: s.id, title: s.title, when: s.when, pics: s.pics, gift: s.gift })));
const WHO = plain(first.T._test.WHO), story = read('story.js');

// ---- The script: ids, lines, pictures.
assert(ids.length >= 19 && new Set(ids).size === ids.length, 'ids are unique');
assert.equal(new Set(scenes.map(s => s.title)).size, scenes.length, 'titles are unique');
const pics = [];
for (const s of scenes) {
  assert(s.title && s.when, s.id + ': title and when'); assert(s.pics.length >= 1);
  for (const [name, lines] of s.pics) {
    pics.push(name); assert(lines.length >= 1 && lines.length <= 6, s.id + '/' + name + ': lines');
    for (const [who, text] of lines) { assert(who === '' || WHO[who], s.id + ': nobody called ' + who); assert(text.length <= 42, s.id + ': too long (' + text.length + '): ' + text); }
    // Whole sentences that say what happened and why: the owner sent back lines that were cut to a riddle.
    const mean = lines.reduce((a, l) => a + l[1].length, 0) / lines.length; assert(mean >= 24, s.id + '/' + name + ': lines cut too short (' + mean + ')');
  }
}
assert.equal(new Set(pics).size, pics.length, 'each picture is told once');
for (const name of pics) assert(fs.existsSync(`art/story/${name}.webp`), 'no picture art/story/' + name + '.webp');
assert.deepEqual(fs.readdirSync('art/story').filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).sort(), [...pics].sort(), 'no picture without a scene');
for (const [, id] of story.matchAll(/learned\('([\w]+)'\)/g)) assert(first.D.UR_RECIPES.some(r => r.id === id), 'no recipe ' + id);
assert(scenes.find(s => s.id === 'f26').gift === 'ur_rice' && first.D.RARES.some(r => r.id === 'ur_rice'), 'the gift is a Marvel of the game');
assert.equal(plain(first.T._test.SET_ID).length, 4);
for (const id of first.T._test.SET_ID.slice(1)) assert(ids.includes(id), 'no scene for the set ' + id);

// ---- The twist (owner, 2026-12-28): until the recipe of the rice is found, the legend says that the adventurer only passed by. Whose child was
// left behind is told by the scene that gives the recipe, f26, and by nothing before them.
{ const TOLD = ['f26'], SECRET = /妈妈|母亲|他娘|小男孩|那个孩子/, all = s => [s.title, s.when, ...s.pics.flatMap(p => p[1].map(l => l[1]))];
  for (const s of scenes) if (!TOLD.includes(s.id)) { for (const x of all(s)) assert(!SECRET.test(x), s.id + ' tells the secret: ' + x); for (const [name] of s.pics) assert(!['taken', 'mom'].includes(name), s.id + ' shows the secret: ' + name); }
  for (const s of scenes) if (ids.indexOf(s.id) < ids.indexOf('f23')) for (const x of all(s)) assert(!/儿子|蛋炒饭/.test(x), s.id + ' hints too early: ' + x);
  for (const id of TOLD) assert(all(scenes.find(s => s.id === id)).some(x => /那个被留下来的孩子/.test(x)), id + ' tells it');
  assert(all(scenes[0]).some(x => x.includes('路过')) && scenes[0].pics[0][0] === 'rumor', 'the opening is the legend');
  const w = { RIFT_DATA: {} }; vm.runInNewContext(read('dish-notes.js'), { window: w, _t: x => x }); const notes = Object.entries(w.RIFT_DATA.DISH_NOTES); assert.equal(notes.length, 103);
  for (const [id, x] of notes) assert(!/妈妈|母亲/.test(x), 'the note of ' + id + ' tells the secret: ' + x); }

// ---- A new game: only the opening waits.
{ const b = boot(); assert.deepEqual(plain(b.s.story), { seen: [] }); assert.deepEqual(plain(b.T.unread()), ['open']); assert(b.T.waiting());
  assert.deepEqual(drain(b), ['open']); assert.deepEqual(plain(b.s.story.seen), ['open']); assert(!b.T.waiting()); assert.deepEqual(drain(b), [], 'once');
  assert.deepEqual(plain(boot(b.db).s.story.seen), ['open'], 'kept in the save'); }
// Read to the end: every line takes one tap, and the last one closes the card.
for (const s of scenes) {
  const b = boot(), n = s.pics.reduce((a, p) => a + p[1].length, 0); assert(b.T._test.play(s.id)); assert(b.T._test.cur);
  for (let i = 1; i < n; i++) { b.T._test.next(); assert(b.T._test.cur, s.id + ': still open at line ' + (i + 1)); }
  b.T._test.next(); assert(!b.T._test.cur, s.id + ': closed after ' + n + ' lines'); assert(plain(b.s.story.seen).includes(s.id));
}

// ---- Each trigger fires once, and only its own scene.
{ const b = boot(), s = b.s; s.story.seen = ['open'];
  assert.deepEqual(drain(b), [], 'nothing waits in a new game after the opening');
  const stages = [['diner', () => { s.guide.at[1] = 99; }], ['trip', () => { s.guide.at[2] = 99; }], ['farm', () => { s.guide.at[3] = 99; }]];
  for (const id of ids.filter(x => /^f\d+$/.test(x))) stages.push([id, () => { s.floor = Number(id.slice(1)) - 1; }]);
  for (const [id, ur] of [['r_lobster', 'ur_04'], ['r_soup', 'ur_03'], ['r_cure', 'ur_30'], ['r_cake', 'ur_cake']]) stages.push([id, () => { s.urUnlocked.push(ur); }]);
  stages.push(['all', () => { s.urUnlocked = [...new Set([...s.urUnlocked, ...b.D.UR_RECIPES.map(r => r.id)])]; }]);
  for (const [id, set] of stages) { assert.deepEqual(drain(b), [], 'too early: ' + id); set(); assert.deepEqual(drain(b), [id], 'its moment: ' + id); assert.deepEqual(drain(b), [], 'once: ' + id); }
  assert.deepEqual(plain(b.T.unread()), [], 'everything is read'); }
// A scene of a floor is not told below it.
{ const b = boot(), s = b.s; s.story.seen = ['open']; s.floor = 4; assert.deepEqual(drain(b), ['f3', 'f5'], 'level 5 has told level 3 and 5'); }

// ---- Several wait: one after another, in the order of the script.
for (const how of ['skip', 'read']) { const b = boot(); rich(b); b.s.story.seen = ['open'];
  assert.deepEqual(drain(b, how), ids.filter(x => x !== 'open'), 'script order (' + how + ')'); assert.deepEqual(drain(b, how), []); }
{ const b = boot(); rich(b); assert.deepEqual(drain(b)[0], 'open', 'the opening comes first'); }

// ---- Not while something else is in the way.
{ const b = boot(), T = b.T._test; b.s.story.seen = [];
  for (const id of ['awayCard', 'advCard', 'farmSheet', 'duelStage', 'traderCall', 'guideTalk']) { b.els[id].hidden = false; T.tick(); assert(!T.cur, id + ' is open'); assert(!b.T.busy(), 'a quest is not held back by ' + id + ': nothing is calm'); b.els[id].hidden = true; }
  assert(b.T.waiting()); assert(b.T.busy(), 'calm and one waiting: busy');
  T.tick(); assert(T.cur && b.T.busy()); assert(!T.play('diner'), 'one card at a time'); T.tick(); assert.equal(T.cur.s.id, 'open');
  T.close(); assert(!b.T.busy(), 'no story waits: free'); }

// ---- The closing card of the tutorial follows its story.
{ const b = boot(), T = b.T._test; b.s.story.seen = ['open']; b.s.guide.at[1] = 99; let n = 0;
  assert(b.T.before(1, () => n++), 'a story waits for this set'); assert.equal(n, 0); assert.equal(drain(b).join(), 'diner'); assert.equal(n, 1, 'the card follows its story, once');
  assert(!b.T.before(1, () => n++), 'told already: the card comes at once'); assert.equal(n, 1); assert(!b.T.before(0, () => n++), 'the opening has no set'); assert(!b.T.before(9, () => n++));
  assert(T.play('diner', () => n++)); T.close(); assert.equal(n, 2, 'read again: its own then'); }
{ const b = boot(), T = b.T._test; b.s.guide.at[1] = 99; let n = 0; assert(b.T.before(1, () => n++));
  T.tick(); assert.equal(T.cur.s.id, 'open'); T.close(); assert.equal(n, 0, 'not after the opening'); T.tick(); assert.equal(T.cur.s.id, 'diner'); T.close(); assert.equal(n, 1); }

// ---- A diner that has just grown tells the scene of its level at once, and the card of what it opens follows.
{ const b = boot(), T = b.T._test; b.s.story.seen = ['open']; let n = 0; b.s.floor = 2;
  assert(b.T.grown(3, () => n++), 'told at once'); assert.equal(T.cur.s.id, 'f3'); assert.equal(n, 0); T.close(); assert.equal(n, 1, 'then the card');
  assert(!b.T.grown(3, () => n++), 'read: no second time'); b.s.floor = 3; assert(!b.T.grown(4, () => n++), 'no scene at level 4'); assert.equal(n, 1); }
{ const b = oldSave(a => ({ floor: 4 })), T = b.T._test; T.tick(); T.close(); b.s.floor = 6; assert(b.T.grown(7)); assert.equal(T.cur.s.id, 'f7', 'the new one, not the ones an old save had reached'); T.close(); assert.deepEqual(drain(b), []); }
{ const b = boot(); b.s.story.seen = ['open']; b.s.floor = 2; b.G.save(); b.T.grown(3); assert.deepEqual(drain(boot(b.db)), ['f3'], 'left before the end: told again'); }
assert(read('src/app/20-helpers-daily.js').includes('RIFT_STORY?.grown(lv, card)'), 'the expansion tells it');

// ---- A rare recipe tells its story as soon as the news of it is closed, over a page too, and after any scene of the diner that waits.
{ const b = boot(), T = b.T._test; b.s.story.seen = ['open']; b.s.urUnlocked.push('ur_04'); b.T.holdDish('ur_04'); T.tick(); assert(!T.cur, 'not under its own news');
  b.T.foundDish('ur_04'); assert.equal(T.cur.s.id, 'r_lobster'); T.close(); assert.deepEqual(drain(b), []); }
{ const b = boot(), T = b.T._test; b.s.story.seen = ['open']; b.s.floor = 2; b.s.urUnlocked.push('ur_03'); b.T.foundDish('ur_03'); assert.equal(T.cur.s.id, 'f3', 'the diner first'); T.close(); T.tick(); assert.equal(T.cur.s.id, 'r_soup'); T.close(); }
assert(read('src/app/20-helpers-daily.js').includes('RIFT_STORY?.foundDish(r.id)'), 'a rare find tells it');

// ---- The gift of the last scene: once, when skipped too, nothing if owned.
{ const b = boot(); b.s.floor = lastFloor(b); assert(plain(b.T._test.SCENES.find(s => s.id === 'f26').reach()), 'the last floor tells it');
  assert(b.T._test.play('f26')); b.T._test.close(); assert.equal(b.s.rares.filter(x => x === 'ur_rice').length, 1, 'skipped: the gift is there'); assert(b.s.urUnlocked.includes('ur_rice'));
  assert(b.T._test.play('f26')); b.T._test.close(); assert.equal(b.s.rares.filter(x => x === 'ur_rice').length, 1, 'read again: no second gift'); }
{ const b = boot(); b.s.floor = lastFloor(b); b.T._test.play('f26'); for (let i = 0; i < 20; i++) b.T._test.next(); assert(!b.T._test.cur); assert(b.s.rares.includes('ur_rice'), 'read to the end: the gift is there'); }
{ const b = boot(); b.s.floor = lastFloor(b); b.s.urUnlocked.push('ur_rice'); b.T._test.play('f26'); b.T._test.close(); assert(!b.s.rares.includes('ur_rice'), 'owned: nothing is given'); assert.equal(b.s.urUnlocked.filter(x => x === 'ur_rice').length, 1); assert(plain(b.s.story.seen).includes('f26')); }

// ---- Who found the rice by luck in an old version is told nothing early: the end comes at the last floor, without a second gift.
{ const b = boot(), T = b.T._test; b.s.story.seen = ['open']; b.s.urUnlocked.push('ur_rice'); assert.deepEqual(drain(b), []); assert.equal(b.T.sceneOf('ur_rice'), null); assert(!ids.includes('r_rice')); }

// ---- An old save: the opening plays, what its progress has reached waits in the list.
{ const b = oldSave(a => ({ floor: 10, guide: { ...plain(a.s.guide), at: [99, 99, 99, 99] } })), st = plain(b.s.story);
  assert(!st.old, 'sorted out at once'); assert(st.held.includes('f11') && st.held.includes('diner') && !st.held.includes('open') && !st.held.includes('f13'), JSON.stringify(st));
  assert(b.T.unread().length > 3, 'the list shows them'); assert.deepEqual(drain(b), ['open'], 'only the opening'); assert(b.T.unread().includes('f11'));
  assert.deepEqual(plain(boot(b.db).s.story.seen), ['open']);
  b.T._test.play('f11'); b.T._test.close(); assert(!plain(b.s.story.held).includes('f11') && plain(b.s.story.seen).includes('f11'), 'read from the list'); }
{ const b = oldSave(a => ({ floor: lastFloor(a), guide: { ...plain(a.s.guide), at: [99, 99, 99, 99] } })); assert.deepEqual(drain(b), ['open', 'f26'], 'the opening, and the gift');
  assert(b.s.rares.includes('ur_rice')); assert(!plain(b.s.story.held || []).includes('f26'), 'f26 is read'); assert.deepEqual(drain(b), []); }
{ const b = oldSave(a => ({ floor: lastFloor(a), urUnlocked: ['ur_rice'], rares: ['ur_rice'] })); assert.deepEqual(drain(b), ['open', 'f26'], 'owned: the scene, no gift'); assert.equal(b.s.rares.filter(x => x === 'ur_rice').length, 1); }
{ const b = oldSave(() => ({ floor: 0 })); assert.deepEqual(drain(b), ['open']); assert.equal(b.T.unread().length, 0); }

// ---- Two saves put together: what was read on either side stays read.
{ const { T } = first, a = { seen: ['open', 'diner'], held: ['trip', 'f3'] }, c = { seen: ['open', 'trip'], held: ['f3', 'farm', 'f5'], old: true }, copy = plain([a, c]);
  const m = plain(T.merge(a, c)); assert.deepEqual([...m.seen].sort(), ['diner', 'open', 'trip']); assert.deepEqual([...m.held].sort(), ['f3', 'f5', 'farm']); assert.equal(m.old, true);
  assert.deepEqual(plain([a, c]), copy, 'the saves are left alone'); assert.deepEqual(plain(T.merge(c, a)).seen.sort(), m.seen.sort(), 'either way');
  assert.deepEqual(plain(T.merge({ seen: ['a', 5, null], held: 'x' }, null)), { seen: ['a'] }); assert.deepEqual(plain(T.merge(undefined, undefined)), { seen: [] });
  assert.deepEqual(plain(T.merge({ seen: ['a'] }, { seen: ['a'], held: ['a'] })), { seen: ['a'] }, 'read is not held'); }
{ const sync = read('src/app/C0-account-gm.js'); assert(sync.includes('RIFT_STORY?.merge'), 'the account merges the story'); }
// A save that is broken does no harm.
for (const bad of [null, 5, 'x', [], { seen: 'a', held: 3 }, { seen: [1, {}, 'open', 'x'.repeat(40)] }]) { const sv = plain(first.s); sv.story = bad; const b = boot({ [KEY]: JSON.stringify(sv) }); assert(Array.isArray(b.s.story.seen) && b.s.story.seen.every(x => typeof x === 'string' && x.length < 20), JSON.stringify(bad)); drain(b); }

// ---- English for every text of the story.
{ const w = {}; vm.runInNewContext(read('lang-en.js'), { window: w }); const EN = w.RIFT_EN, HAN = /[\u3400-\u9fff\uff01-\uff5e\u3001-\u3011]/, keys = new Set();
  for (const [, a, b] of story.matchAll(/_t(?:\('([^']+)'\)|`([^`]+)`)/g)) { const t = a ?? b; let i = -1; keys.add(a ? t : t.replace(/\$\{[^}]*\}/g, () => `{${++i}}`)); }
  for (const s of scenes) { keys.add(s.title); for (const [, lines] of s.pics) for (const [, text] of lines) keys.add(text); }
  for (const k of keys) if (HAN.test(k)) {
    assert(typeof EN[k] === 'string' && EN[k].trim(), 'no English for ' + k);
    assert(!HAN.test(EN[k]), 'Chinese left in English: ' + EN[k]);
    assert.deepEqual((EN[k].match(/\{\d\}/g) || []).sort(), (k.match(/\{\d\}/g) || []).sort(), 'placeholders: ' + k);
  }
  for (const s of scenes) for (const [, lines] of s.pics) for (const [, text] of lines) assert(EN[text].length <= 130, 'English line too long (' + EN[text].length + '): ' + EN[text]);
  assert(keys.size > 120, 'texts found: ' + keys.size);
  for (const k of ['阿禾', '商人', '老人', '信使', '老厨师', '你']) assert(EN[k], 'no name ' + k); assert.equal(EN['阿禾'], 'A-He'); }

// ---- It is wired in: loaded after the quest, cached offline, the page and the dots.
{ const html = read('index.html'), sw = read('sw.js'); assert(html.indexOf('./story.js?v=') > html.indexOf('./guide.js?v=') && /'\.\/story\.js\?v=[\d.]+'/.test(sw));
  assert(html.match(/story\.js\?v=([\d.]+)/)[1] === sw.match(/story\.js\?v=([\d.]+)/)[1], 'same version in both');
  assert(read('src/app/D5-dots-api.js').includes('data-story'), 'the dot on a new story'); }
console.log(`Main story passed: ${scenes.length} scenes, ${pics.length} pictures, order, once, gift, old saves, merge, English`);
