// Run from the game root: node tests/main-story.cjs
// The story of the diner (story.js): whole sentences that fit the card, real pictures, one scene for every level, each scene told once and in order,
// never in the way, the closing card of the tutorial after its story, the gift of the last scene, the line of the plan, old saves, merging saves, English for every text.
// Values of the game come from another vm: they are compared as JSON text.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, KEY = 'rift_bistro_v7', read = f => fs.readFileSync(f, 'utf8'), plain = x => JSON.parse(JSON.stringify(x));
function boot(db = {}) {
  const els = {}, list = () => [];
  const make = () => ({ hidden: false, innerHTML: '', textContent: '', scrollTop: 0, classList: { contains: () => true, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: list, setAttribute: noop, addEventListener: noop, appendChild: noop, append: noop, insertAdjacentHTML: noop, getContext: () => null, remove: noop, focus: noop, click: noop, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
  const get = id => els[id] ??= make();
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, Image: function () {}, document: { getElementById: get, createElement: make, querySelector: () => null, querySelectorAll: list, addEventListener: noop, activeElement: null, body: make(), documentElement: make() },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app', 'guide', 'story']) vm.runInContext(read(f + '.js'), c, { filename: f + '.js' });
  // The diner is calm: nothing open that the player has to answer first.
  for (const id of ['awayCard', 'advCard', 'farmSheet', 'duelStage', 'traderCall', 'guideTalk']) get(id).hidden = true;
  return { s: c.window.__RIFT_TEST__.getState(), D: c.window.RIFT_DATA, G: c.window.RIFT_GAME, T: c.window.RIFT_STORY, els, db };
}
// Play whatever waits, one scene after another: skipped (close) or read to the end (next). Returns the ids in the order they were told.
function drain(b, how = 'skip') {
  const told = [];
  for (let i = 0; i < 80; i++) {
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
// A save with this story at a floor (the sets of the quest not finished): written by a version before every level had its scene when it has no v.
const v1Save = (story, floor) => { const a = boot(), sv = plain(a.s); Object.assign(sv, { story, floor }); return boot({ [KEY]: JSON.stringify(sv) }); };

const first = boot(), SCENES = first.T._test.SCENES, ids = plain(SCENES.map(s => s.id));
const scenes = plain(SCENES.map(s => ({ id: s.id, title: s.title, when: s.when, pics: s.pics, gift: s.gift, only: !!s.only })));
const WHO = plain(first.T._test.WHO), story = read('story.js'), D = first.D;
const LEVELS = scenes.filter(s => /^f\d+$/.test(s.id)), byId = id => scenes.find(s => s.id === id);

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
// Each picture belongs to one scene. The one exception: the short card of the plan (for older saves) shows the plan of the opening.
assert.deepEqual(pics.filter((p, i) => pics.indexOf(p) !== i), ['plan'], 'each picture is told once');
assert.deepEqual(scenes.filter(s => s.pics.some(p => p[0] === 'plan')).map(s => s.id), ['open', 'plan']);
const art = [...new Set(pics)];
for (const name of art) assert(fs.existsSync(`art/story/${name}.webp`), 'no picture art/story/' + name + '.webp');
assert.deepEqual(fs.readdirSync('art/story').filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).sort(), [...art].sort(), 'no picture without a scene');
for (const [, id] of story.matchAll(/learned\('([\w]+)'\)/g)) assert(D.UR_RECIPES.some(r => r.id === id), 'no recipe ' + id);
assert(byId('f26').gift === 'ur_rice' && D.RARES.some(r => r.id === 'ur_rice'), 'the gift is a Marvel of the game');
assert.equal(plain(first.T._test.SET_ID).length, 4);
for (const id of first.T._test.SET_ID.slice(1)) assert(ids.includes(id), 'no scene for the set ' + id);

// ---- One scene for every level (owner, 2026-12-29): the opening at level 1, then f2 to f26, in order, each with its own pictures.
assert.equal(D.FLOORS.length, 26);
assert.deepEqual(ids.slice(0, 5), ['open', 'plan', 'diner', 'trip', 'farm'], 'the opening, the short card of the plan, the sets of the quest');
assert.deepEqual(LEVELS.map(s => s.id), Array.from({ length: D.FLOORS.length - 1 }, (_, i) => 'f' + (i + 2)), 'exactly one scene for each level, in order');
for (const s of SCENES) if (/^f\d+$/.test(s.id)) assert.equal(s.reach.lv, Number(s.id.slice(1)), s.id + ' waits for its level');
assert.deepEqual(ids.filter(id => id !== 'trial').slice(5 + LEVELS.length), ['all', 'r_lobster', 'r_soup', 'r_cure', 'r_cake']);
assert.deepEqual(scenes.filter(s => s.only).map(s => s.id), ['plan'], 'only the plan is listed for some saves alone');
{ const PICS = { open: ['rumor', 'road', 'pages', 'offer', 'plan'], plan: ['plan'], f2: ['paint'], f3: ['street'], f4: ['taste'], f5: ['copies'], f6: ['inspector'], f7: ['elder'], f8: ['return'],
    f9: ['crate'], f10: ['feast'], f11: ['seeds'], f12: ['fire'], f13: ['letter'], f14: ['peach'], f15: ['circles'], f16: ['lamp'], f17: ['dayoff'], f18: ['page'], f19: ['water'], f20: ['puffer'],
    f21: ['cloak'], f22: ['helpers'], f23: ['map'], f24: ['gate'], f25: ['rice'], f26: ['halves', 'lid', 'taken', 'mom', 'full'] };
  for (const [id, names] of Object.entries(PICS)) assert.deepEqual(byId(id).pics.map(p => p[0]), names, id + ': its pictures'); }
// Early levels come every few minutes, the late ones every few days: 3-4 lines, then 4-6, then 6-8; each line about 20 to 42 characters.
for (const s of LEVELS) {
  const lv = Number(s.id.slice(1)), n = s.pics.reduce((a, p) => a + p[1].length, 0), [lo, hi] = lv <= 4 ? [3, 4] : lv <= 15 ? [4, 6] : lv <= 25 ? [6, 8] : [20, 32];
  assert(n >= lo && n <= hi, s.id + ': ' + n + ' lines, not ' + lo + ' to ' + hi);
}
for (const s of [byId('open'), byId('plan'), ...LEVELS]) for (const [, lines] of s.pics) for (const [, text] of lines) assert(text.length >= 20, s.id + ': a line cut short: ' + text);
// What a level hands over is named in its scene, as the game names it: the real thing (D.LEVEL_THINGS), a recipe given by name, the two pages of level 2.
{ const text = id => byId(id).pics.flatMap(p => p[1].map(l => l[1])).join('');
  const looks = { item: D.WALL_ITEMS, outdoor: D.OUTDOOR_ITEMS, front: D.FRONT_STYLES };
  for (const [lv, key] of Object.entries(D.LEVEL_THINGS)) { const [kind, id] = key.split(':'), def = (kind === 'furn' ? D.FURNITURE : looks[kind]).find(x => x.id === id); assert(def && text('f' + lv).includes(def.name), 'f' + lv + ' does not name ' + key); }
  D.LEVEL_GIFTS.forEach((g, i) => i && g.forEach(x => { if (typeof x === 'string') { const name = D.UR_RECIPES.find(r => r.id === x).name.replace('【UR】', ''); assert(text('f' + (i + 1)).includes(name), 'f' + (i + 1) + ' does not name ' + name); } }));
  assert.equal(D.LEVEL_GIFTS[1].length, 2); assert(text('f2').includes('两页'), 'the two recipes of level 2');
  // People of a level come to apply: nobody is hired in the story.
  for (const s of LEVELS) assert(!/雇了|雇用|录用/.test(text(s.id)), s.id + ' hires someone'); }

// ---- The twist (owner, 2026-12-28/29): until the recipe of the rice is found, the legend says that the adventurer only passed by. Whose child was
// left behind is told by the scene that gives the recipe, f26, and by nothing before it: no line, title, when or picture.
{ const TOLD = ['f26'], SECRET = /妈妈|母亲|他娘|小男孩|那个孩子|儿子/, all = s => [s.title, s.when, ...s.pics.flatMap(p => p[1].map(l => l[1]))];
  for (const s of scenes) if (!TOLD.includes(s.id)) { for (const x of all(s)) assert(!SECRET.test(x), s.id + ' tells the secret: ' + x); for (const [name] of s.pics) assert(!['taken', 'mom', 'lid', 'halves', 'full'].includes(name), s.id + ' shows the secret: ' + name); }
  // Egg fried rice may hint, at levels 2, 8, 12, 19 and 25 only, and never in a scene that also has the master, mom, a child, a village or his childhood.
  // The name of the dish is told by f26 alone.
  const RICE = ['f2', 'f8', 'f12', 'f19', 'f25'];
  for (const s of scenes) if (!TOLD.includes(s.id)) {
    const text = all(s).join('\n');
    assert(!text.includes('妈妈的蛋炒饭'), s.id + ' names the dish');
    if (!text.includes('蛋炒饭')) continue;
    assert(RICE.includes(s.id), s.id + ' hints at the rice');
    assert(!/师傅|妈妈|孩子|村子|小时候/.test(text), s.id + ' puts the rice beside who he was: ' + (text.match(/师傅|妈妈|孩子|村子|小时候/) || [''])[0]);
  }
  for (const id of RICE) assert(all(byId(id)).some(x => x.includes('蛋炒饭')), id + ' keeps its hint');
  for (const id of TOLD) assert(all(byId(id)).some(x => /那个被留下来的孩子/.test(x)), id + ' tells it');
  assert(all(scenes[0]).some(x => x.includes('路过')) && all(scenes[0]).some(x => x.includes('只留下她的孩子')) && scenes[0].pics[0][0] === 'rumor', 'the opening is the legend');
  // The rescue was for the cooks, not for someone; the auntie ran away (the walls let nobody out then); the master is dead now, and why she kept away is told at the end.
  assert(!all(byId('r_lobster')).some(x => x.includes('到处找人')) && all(byId('r_lobster')).some(x => x.includes('想把被抓的厨师救出来')));
  assert(all(byId('f6')).some(x => x.includes('逃出来')) && !all(byId('f6')).some(x => /放出来|放了出来/.test(x)));
  assert(all(byId('f17')).some(x => x.includes('走了')), 'the master has died');
  for (const w of ['编号', '死在了路上', '一百零八道菜谱', '孩子早就死了', '多盛一碗饭', '她也走了']) assert(all(byId('f26')).some(x => x.includes(w)), 'f26 tells: ' + w);
  const w = { RIFT_DATA: {} }; vm.runInNewContext(read('dish-notes.js'), { window: w, _t: x => x }); const notes = Object.entries(w.RIFT_DATA.DISH_NOTES); assert.equal(notes.length, 103);
  for (const [id, x] of notes) assert(!/妈妈|母亲/.test(x), 'the note of ' + id + ' tells the secret: ' + x); }

// ---- A new game: only the opening waits, and the short card of the plan never comes.
{ const b = boot(); assert.deepEqual(plain(b.s.story), { seen: [], v: 2 }); assert.deepEqual(plain(b.T.unread()), ['open']); assert(b.T.waiting());
  assert.deepEqual(drain(b), ['open']); assert.deepEqual(plain(b.s.story.seen), ['open']); assert(!b.T.waiting()); assert.deepEqual(drain(b), [], 'once');
  assert.deepEqual(plain(boot(b.db).s.story.seen), ['open'], 'kept in the save');
  rich(b);
  assert.deepEqual([...b.T.categories().matchAll(/data-library="(\w+)"/g)].map(m => m[1]), ['main','side','rare','recipe']);
  assert(!drain(b).includes('plan'), 'no plan for a new game'); assert(b.T.row().includes(`/${ids.filter(id => b.T._test.MAIN.test(id) || b.T._test.SET_ID.includes(id) || id === 'trial').length - 1} ›`), 'nor in the count of the list'); }
// Read to the end: every line takes one tap, and the last one closes the card.
for (const s of scenes) {
  const b = boot(), n = s.pics.reduce((a, p) => a + p[1].length, 0); assert(b.T._test.play(s.id)); assert(b.T._test.cur);
  for (let i = 1; i < n; i++) { b.T._test.next(); assert(b.T._test.cur, s.id + ': still open at line ' + (i + 1)); }
  b.T._test.next(); assert(!b.T._test.cur, s.id + ': closed after ' + n + ' lines'); assert(plain(b.s.story.seen).includes(s.id));
}

// ---- The line of the plan under every card of the main story: the cells of the diner now out of those of the last level, and the recipes found. Not under the others.
{ const b = boot(), T = b.T._test, top = b.D.FLOORS[lastFloor(b)]; b.s.floor = 9; b.s.urUnlocked = b.D.COLLECTION.slice(0, 5).map(r => r.id);
  assert.equal(top.cols * top.rows, 252); assert.equal(b.D.COLLECTION.length, 108);
  b.s.story.plan = true;
  for (const id of ['open', 'plan', 'f2', 'f10', 'f26']) { assert(T.play(id)); assert.equal(b.els.storyPlan.hidden, false, id); assert.equal(b.els.storyPlan.textContent, '他的图纸 63/252 格 · 菜谱已收 5/108', id); T.next(); assert.equal(b.els.storyPlan.textContent, '他的图纸 63/252 格 · 菜谱已收 5/108'); b.T._test.cur && T.close(); b.s.urUnlocked = b.D.COLLECTION.slice(0, 5).map(r => r.id); }
  for (const id of ['diner', 'trip', 'farm', 'all', 'r_lobster']) { assert(T.play(id)); assert.equal(b.els.storyPlan.hidden, true, id); T.close(); }
  b.s.floor = 0; T.play('open'); assert.equal(b.els.storyPlan.textContent, '他的图纸 12/252 格 · 菜谱已收 5/108'); T.close();
  assert(/\.story-plan \{[^}]*overflow-wrap:anywhere/.test(read('styles.css')), 'the line wraps instead of widening the card on a narrow phone'); }

// ---- Each trigger fires once, and only its own scene.
{ const b = boot(), s = b.s; s.story.seen = ['open'];
  assert.deepEqual(drain(b), [], 'nothing waits in a new game after the opening');
  const stages = [['diner', () => { s.guide.at[1] = 99; }], ['trip', () => { s.guide.at[2] = 99; }], ['farm', () => { s.guide.at[3] = 99; }]];
  for (const id of ids.filter(x => /^f\d+$/.test(x))) stages.push([id, () => { s.floor = Number(id.slice(1)) - 1; }]);
  stages.push(['trial', () => { s.staff.push({ id: 'c', role: 'chef' }); }]);
  for (const [id, ur] of [['r_lobster', 'ur_04'], ['r_soup', 'ur_03'], ['r_cure', 'ur_30'], ['r_cake', 'ur_cake']]) stages.push([id, () => { s.urUnlocked.push(ur); }]);
  stages.push(['all', () => { s.urUnlocked = [...new Set([...s.urUnlocked, ...b.D.UR_RECIPES.map(r => r.id)])]; }]);
  for (const [id, set] of stages) { assert.deepEqual(drain(b), [], 'too early: ' + id); set(); assert.deepEqual(drain(b), [id], 'its moment: ' + id); assert.deepEqual(drain(b), [], 'once: ' + id); }
  assert.deepEqual(plain(b.T.unread()), [], 'everything is read'); }
// A scene of a floor is not told below it.
{ const b = boot(), s = b.s; s.story.seen = ['open']; s.floor = 4; assert.deepEqual(drain(b), ['f2', 'f3', 'f4', 'f5'], 'level 5 has told the levels up to 5'); }

// ---- Several wait: one after another, in the order of the script.
for (const how of ['skip', 'read']) { const b = boot(); rich(b); b.s.staff.push({ id: 'c', role: 'chef' }); b.s.story.seen = ['open'];
  assert.deepEqual(drain(b, how), ids.filter(x => !['open', 'plan'].includes(x)), 'script order (' + how + ')'); assert.deepEqual(drain(b, how), []); }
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

// ---- The first levels: each story comes with what it tells of. The first harvest, the first chef (it leads to the dish lab), the first boiled dish.
{ const b = boot(), T = b.T._test, s = b.s, one = () => drain(b).join(); b.s.story.seen = ['open']; assert.equal(one(), '', 'nothing yet');
  s.guide.n.harvest = 1; assert.equal(one(), 'farm'); s.guide.at[3] = 99; assert.equal(one(), '', 'not again at the end of the set');
  s.staff = [{ id: 'w', role: 'waiter' }]; assert.equal(one(), ''); b.G.window = 'rest'; s.staff.push({ id: 'c', role: 'chef' }); b.T.soon('trial'); assert.equal(T.cur.s.id, 'trial', 'told at once, over the page of the staff'); T.close(); b.G.window = null;
  s.staff = []; assert(SCENES.find(x => x.id === 'trial').reach.call(null) === false && T.SCENES.find(x => x.id === 'trial').reach(), 'read once, it stays in the list');
  s.guide.at[1] = 5; assert.equal(one(), ''); s.guide.at[1] = 6; assert.equal(one(), 'diner', 'after the soup, not at level 5'); }
// A diner that has dishes of its own needs no invitation: the story waits in the list.
{ const b = boot(); b.s.story.seen = ['open']; b.s.staff = [{ id: 'c', role: 'chef' }]; b.s.dishes.push({ id: 'd', name: 'x' }); assert.equal(drain(b).join(), ''); assert(b.T.unread().includes('trial')); }

// ---- A diner that has just grown tells the scene of its level at once, and the card of what it opens follows.
{ const b = boot(), T = b.T._test; b.s.story.seen = ['open', 'f2']; let n = 0; b.s.floor = 2;
  assert(b.T.grown(3, () => n++), 'told at once'); assert.equal(T.cur.s.id, 'f3'); assert.equal(n, 0); T.close(); assert.equal(n, 1, 'then the card');
  assert(!b.T.grown(3, () => n++), 'read: no second time'); b.s.floor = 3; assert(b.T.grown(4, () => n++), 'level 4 has its scene too'); assert.equal(T.cur.s.id, 'f4'); T.close(); assert.equal(n, 2);
  assert(!b.T.grown(1, () => n++), 'level 1 has no scene of its own: the opening'); assert.equal(n, 2); }
{ const b = oldSave(a => ({ floor: 4 })), T = b.T._test; T.tick(); T.close(); b.s.floor = 5; assert(b.T.grown(6)); assert.equal(T.cur.s.id, 'f6', 'the new one, not the ones an old save had reached'); T.close(); assert.deepEqual(drain(b), []); }
{ const b = boot(); b.s.story.seen = ['open', 'f2']; b.s.floor = 2; b.G.save(); b.T.grown(3); assert.deepEqual(drain(boot(b.db)), ['f3'], 'left before the end: told again'); }
assert(read('src/app/20-helpers-daily.js').includes('RIFT_STORY?.grown(lv, card)'), 'the expansion tells it');

// ---- A rare recipe tells its story as soon as the news of it is closed, over a page too, and after any scene of the diner that waits.
{ const b = boot(), T = b.T._test; b.s.story.seen = ['open']; b.s.urUnlocked.push('ur_04'); b.T.holdDish('ur_04'); T.tick(); assert(!T.cur, 'not under its own news');
  b.T.foundDish('ur_04'); assert.equal(T.cur.s.id, 'r_lobster'); T.close(); assert.deepEqual(drain(b), []); }
{ const b = boot(), T = b.T._test; b.s.story.seen = ['open', 'f2']; b.s.floor = 2; b.s.urUnlocked.push('ur_03'); b.T.foundDish('ur_03'); assert.equal(T.cur.s.id, 'f3', 'the diner first'); T.close(); T.tick(); assert.equal(T.cur.s.id, 'r_soup'); T.close(); }
assert(read('src/app/20-helpers-daily.js').includes('RIFT_STORY?.foundDish(r.id)'), 'a rare find tells it');

// ---- The gift of the last scene: once, when skipped too, nothing if owned.
{ const b = boot(); b.s.floor = lastFloor(b); assert(plain(b.T._test.SCENES.find(s => s.id === 'f26').reach()), 'the last floor tells it');
  assert(b.T._test.play('f26')); b.T._test.close(); assert.equal(b.s.rares.filter(x => x === 'ur_rice').length, 1, 'skipped: the gift is there'); assert(b.s.urUnlocked.includes('ur_rice'));
  assert(b.T._test.play('f26')); b.T._test.close(); assert.equal(b.s.rares.filter(x => x === 'ur_rice').length, 1, 'read again: no second gift'); }
{ const b = boot(); b.s.floor = lastFloor(b); b.T._test.play('f26'); for (let i = 0; i < 40; i++) b.T._test.next(); assert(!b.T._test.cur); assert(b.s.rares.includes('ur_rice'), 'read to the end: the gift is there'); }
{ const b = boot(); b.s.floor = lastFloor(b); b.s.urUnlocked.push('ur_rice'); b.T._test.play('f26'); b.T._test.close(); assert(!b.s.rares.includes('ur_rice'), 'owned: nothing is given'); assert.equal(b.s.urUnlocked.filter(x => x === 'ur_rice').length, 1); assert(plain(b.s.story.seen).includes('f26')); }

// ---- Reviewing from the story list: "End" stays on the last line, alongside "Next" whenever another unlocked story follows.
{ const b = boot(), T = b.T._test, { els } = b;
  b.s.floor = 1; b.s.urUnlocked.push('ur_04', 'ur_30'); // unlocks open and f2, and the rare scenes r_lobster and r_cure (r_soup between them stays locked)
  let closed = 0; T.play('open', () => closed++);
  while (T.cur && !(T.cur.p === T.cur.s.pics.length - 1 && T.cur.i === T.cur.s.pics[T.cur.p][1].length - 1)) {
    assert.equal(els.storyMore.hidden, true);
    T.next();
  }
  assert.equal(els.storyNext.textContent, '完');
  assert.equal(els.storyMore.hidden, true, 'non-review play never shows Next story');
  T.next(); assert.equal(closed, 1);

  T.replay('open');
  assert.equal(els.storyNext.textContent, '下一步');
  assert.equal(els.storyMore.hidden, true, 'hidden before the last line');
  while (T.cur && !(T.cur.p === T.cur.s.pics.length - 1 && T.cur.i === T.cur.s.pics[T.cur.p][1].length - 1)) T.next();
  assert.equal(els.storyNext.textContent, '完');
  assert.equal(els.storyMore.hidden, false);
  assert.equal(els.storyMore.textContent, '下一篇');
  T.more();
  assert.equal(T.cur.s.id, 'f2', 'advances to the next unlocked story in list order');
  while (T.cur && !(T.cur.p === T.cur.s.pics.length - 1 && T.cur.i === T.cur.s.pics[T.cur.p][1].length - 1)) T.next();
  assert.equal(els.storyMore.hidden, true, 'the next story stays on the same page of the list');
  T.next(); assert(!T.cur);
  T.replay('r_lobster'); assert.equal(els.storyMore.hidden, true);
  while (T.cur && !(T.cur.p === T.cur.s.pics.length - 1 && T.cur.i === T.cur.s.pics[T.cur.p][1].length - 1)) T.next();
  assert.equal(els.storyMore.hidden, false);
  T.more();
  assert.equal(T.cur.s.id, 'r_cure', 'skips locked scenes in between');
  while (T.cur && !(T.cur.p === T.cur.s.pics.length - 1 && T.cur.i === T.cur.s.pics[T.cur.p][1].length - 1)) T.next();
  assert.equal(els.storyNext.textContent, '完');
  assert.equal(els.storyMore.hidden, true, 'last unlocked story hides Next story');
  T.next(); assert(!T.cur); }

// ---- Who found the rice by luck in an old version is told nothing early: the end comes at the last floor, without a second gift.
{ const b = boot(); b.s.story.seen = ['open']; b.s.urUnlocked.push('ur_rice'); assert.deepEqual(drain(b), []); assert.equal(b.T.sceneOf('ur_rice'), null); assert(!ids.includes('r_rice')); }

// ---- An old save from before the story: the opening plays, what its progress has reached waits in the list.
{ const b = oldSave(a => ({ floor: 10, guide: { ...plain(a.s.guide), at: [99, 99, 99, 99] } })), st = plain(b.s.story);
  assert(!st.old && !st.fill && !st.plan && st.v === 2, 'sorted out at once'); assert(st.held.includes('f11') && st.held.includes('f2') && st.held.includes('diner') && !st.held.includes('open') && !st.held.includes('f13'), JSON.stringify(st));
  assert(b.T.unread().length > 3, 'the list shows them'); assert.deepEqual(drain(b), ['open'], 'only the opening'); assert(b.T.unread().includes('f11'));
  assert.deepEqual(plain(boot(b.db).s.story.seen), ['open']);
  b.T._test.play('f11'); b.T._test.close(); assert(!plain(b.s.story.held).includes('f11') && plain(b.s.story.seen).includes('f11'), 'read from the list'); }
{ const b = oldSave(a => ({ floor: lastFloor(a), guide: { ...plain(a.s.guide), at: [99, 99, 99, 99] } })); assert.deepEqual(drain(b), ['open', 'f26'], 'the opening, and the gift');
  assert(b.s.rares.includes('ur_rice')); assert(!plain(b.s.story.held || []).includes('f26'), 'f26 is read'); assert.deepEqual(drain(b), []); }
{ const b = oldSave(a => ({ floor: lastFloor(a), urUnlocked: ['ur_rice'], rares: ['ur_rice'] })); assert.deepEqual(drain(b), ['open', 'f26'], 'owned: the scene, no gift'); assert.equal(b.s.rares.filter(x => x === 'ur_rice').length, 1); }
{ const b = oldSave(() => ({ floor: 0 })); assert.deepEqual(drain(b), ['open']); assert.equal(b.T.unread().length, 0); }

// ---- A save of v14.13 (tests/saves/v14.13.json, level 13, read the opening and f3 to f11, f13 in the list), sorted once: its old f9 is f8, every level it has
// reached is in the list, only the short card of the plan plays, and the next level plays when it comes.
{ const b = boot({ [KEY]: read('tests/saves/v14.13.json') }), T = b.T._test, st = plain(b.s.story);
  assert.equal(b.s.floor, 12); assert.equal(st.v, 2); assert(!st.fill && !st.old, 'sorted once: ' + JSON.stringify(st)); assert.equal(st.plan, true, 'it read the opening of then');
  assert(st.seen.includes('f8') && !st.seen.includes('f9'), 'the old f9 (back to his diner) is f8 now');
  assert.deepEqual([...st.held].sort(), ['f10', 'f12', 'f13', 'f2', 'f4', 'f6', 'f9'], 'the levels it has reached wait in the list');
  assert.deepEqual(drain(b), ['plan'], 'the short card of the plan, nothing else'); assert(b.T.row().includes(`/${ids.filter(id => b.T._test.MAIN.test(id) || b.T._test.SET_ID.includes(id) || id === 'trial').length} ›`), 'listed for this save');
  const again = boot(b.db); assert.deepEqual(plain(again.s.story), plain(b.s.story), 'sorted once: loading again changes nothing'); assert.deepEqual(drain(again), []);
  b.s.floor = 13; assert(b.T.grown(14)); assert.equal(T.cur.s.id, 'f14', 'the next level plays'); T.close(); assert.deepEqual(drain(b), []); }
// The old f23 (chefs on holiday) is f17 now; the old f26, read, is not told again, and gives nothing.
{ const b = v1Save({ seen: ['open', 'f9', 'f23', 'f26'], held: ['f13'] }, 25), st = plain(b.s.story);
  assert(st.seen.includes('f17') && st.seen.includes('f8') && !st.seen.includes('f23') && !st.seen.includes('f9'), JSON.stringify(st));
  assert(st.held.includes('f9') && st.held.includes('f23') && st.held.includes('f13') && !st.held.includes('f26'), 'the new f9 and f23 wait in the list');
  assert.deepEqual(drain(b), ['plan']); assert(!b.s.rares.includes('ur_rice'), 'no gift for a scene read before'); }
// Not read yet, the last scene still plays by itself and gives its gift. One that never read the opening gets the opening of now, with the plan in it.
{ const b = v1Save({ seen: ['open'] }, 25); assert.deepEqual(drain(b), ['plan', 'f26']); assert(b.s.rares.includes('ur_rice')); }
{ const b = v1Save({ seen: [] }, 6); assert.deepEqual(drain(b), ['open'], 'no short card'); assert(!plain(b.s.story).plan); assert(b.T.unread().includes('f7')); }
// A list of v2 that an older version tidied lost its v: an id that only v2 has keeps it from being moved again.
{ const b = v1Save({ seen: ['open', 'f2', 'f8', 'f9'] }, 9), st = plain(b.s.story); assert(st.seen.includes('f9') && !st.plan, JSON.stringify(st)); assert.deepEqual(drain(b), ['f3', 'f4', 'f5', 'f6', 'f7', 'f10'], 'not held'); }

// ---- Two saves put together: what was read on either side stays read.
{ const { T } = first, a = { v: 2, seen: ['open', 'diner'], held: ['trip', 'f3'] }, c = { v: 2, seen: ['open', 'trip'], held: ['f3', 'farm', 'f5'], old: true }, copy = plain([a, c]);
  const m = plain(T.merge(a, c)); assert.equal(m.v, 2); assert.deepEqual([...m.seen].sort(), ['diner', 'open', 'trip']); assert.deepEqual([...m.held].sort(), ['f3', 'f5', 'farm']); assert.equal(m.old, true); assert(!m.fill && !m.plan);
  assert.deepEqual(plain([a, c]), copy, 'the saves are left alone'); assert.deepEqual(plain(T.merge(c, a)).seen.sort(), m.seen.sort(), 'either way');
  assert.deepEqual(plain(T.merge({ v: 2, seen: ['a', 5, null], held: 'x' }, null)), { v: 2, seen: ['a'] }); assert.deepEqual(plain(T.merge(undefined, undefined)), { v: 2, seen: [] });
  assert.deepEqual(plain(T.merge({ v: 2, seen: ['a'] }, { v: 2, seen: ['a'], held: ['a'] })), { v: 2, seen: ['a'] }, 'read is not held'); }
// A copy of an older version (in the cloud): its ids are moved first, and the levels it has reached go to the list when the save is loaded.
{ const { T } = first, here = { v: 2, seen: ['open', 'f9', 'f17'] }, cloud = { seen: ['open', 'f9', 'f23'], held: ['f13'] };
  const m = plain(T.merge(here, cloud)); assert.equal(m.v, 2); assert.deepEqual([...m.seen].sort(), ['f17', 'f8', 'f9', 'open']); assert.deepEqual(m.held, ['f13']); assert.equal(m.fill, true);
  assert(!m.plan, 'this side has read the opening of now'); assert.deepEqual(plain(T.merge(cloud, here)).seen.sort(), [...m.seen].sort(), 'either way');
  assert.equal(plain(T.merge({ v: 2, seen: [] }, cloud)).plan, true, 'the opening of then, and not that of now: the short card');
  const b = v1Save(m, 14), st = plain(b.s.story); assert(!st.fill && st.held.includes('f10') && !st.held.includes('f9') && st.seen.includes('f9'), 'loaded: sorted once, nothing moved again: ' + JSON.stringify(st)); assert.deepEqual(drain(b), []); }
{ const sync = read('src/app/C0-account-gm.js'); assert(sync.includes('RIFT_STORY?.merge'), 'the account merges the story'); }
assert(read('src/app/05-defaults-migration.js').includes('save.story = tidyStory(save.story)') && read('src/app/05-defaults-migration.js').includes("story: { seen: [], v: 2 }"), 'the save and its defaults know v');
// A save that is broken does no harm.
for (const bad of [null, 5, 'x', [], { seen: 'a', held: 3 }, { seen: [1, {}, 'open', 'x'.repeat(40)] }]) { const sv = plain(first.s); sv.story = bad; const b = boot({ [KEY]: JSON.stringify(sv) }); assert(Array.isArray(b.s.story.seen) && b.s.story.seen.every(x => typeof x === 'string' && x.length < 20), JSON.stringify(bad)); assert.equal(b.s.story.v, 2); drain(b); }

// ---- The cruise quests never touch his mother. 「儿子」 is allowed in one of them only: it is the son of the grandmother with the shawl (her letters, told long before).
{ const w = {}; vm.runInNewContext(read('talk-stories.js'), w); let n = 0;
  for (const [id, s] of Object.entries(w.RIFT_TALK_STORIES)) if (s.quest) { const all = JSON.stringify(s.quest); n++;
    assert(!(id === 'penman' ? /母亲|他娘|小男孩|那个孩子|无名|冒险者|阿禾|蛋炒饭/ : /妈|母亲|他娘|小男孩|那个孩子|儿子|无名|冒险者|阿禾|蛋炒饭/).test(all), 'quest ' + id + ' comes near the secret'); }
  assert(n >= 3); }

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
  assert(keys.size > 120, 'texts found: ' + keys.size); assert(keys.has('他的图纸 {0}/{1} 格 · 菜谱已收 {2}/{3}'), 'the line of the plan');
  for (const k of ['阿禾', '商人', '老舌头', '信使', '老厨师', '你', '领队', '阿毒', '巡检', '大妈', '斗篷客人']) assert(EN[k], 'no name ' + k); assert.equal(EN['阿禾'], 'A-He');
  // Lines that the story no longer tells are not kept in English.
  for (const k of ['老人', '她把饭放在窗边，说是留给儿子的，怕他哪一天找来了，肚子会饿。', '听说无名冒险者曾经一个人翻过高墙，在贵族的厨房里到处找人。']) assert(!(k in EN), 'an old line is kept: ' + k); }

// ---- It is wired in: loaded after the quest, cached offline, the page and the dots.
{ const html = read('index.html'), sw = read('sw.js'); assert(html.indexOf('./story.js?v=') > html.indexOf('./guide.js?v=') && /'\.\/story\.js\?v=[\d.]+'/.test(sw));
  assert(html.match(/story\.js\?v=([\d.]+)/)[1] === sw.match(/story\.js\?v=([\d.]+)/)[1], 'same version in both');
  assert(read('src/app/D5-dots-api.js').includes('data-story'), 'the dot on a new story'); }
// ---- Every non-recipe Marvel (D.RARES) has an origin story in RARE_LORE.
{ const lore = first.T._test.RARE_LORE;
  for (const r of D.RARES.filter(x => x.tab !== 'recipe')) assert(Array.isArray(lore[r.id]) && lore[r.id].length >= 2 && lore[r.id].every(Boolean), 'missing RARE_LORE for ' + r.id); }
// ---- Recipe story rows use explicit CSS canvas sizing inside a square dish-thumb box so 2x DPR canvases are not clipped.
{ const b = boot();
  b.D.DISH_NOTES = { ur_01: '试读笔记' };
  b.s.urUnlocked = ['ur_01'];
  b.T.open('recipe', true);
  const html = b.els.guideBody.innerHTML;
  assert(html.includes('class="story-thumb dish-thumb"'), 'recipe row uses dish-thumb');
  assert(html.includes('data-plate="ur_01"') && html.includes('style="width:52px;height:52px"'), 'recipe canvas has explicit CSS size');
  assert(read('styles.css').includes('.story-library .dish-thumb'), 'styles.css defines dish-thumb'); }
console.log(`Main story passed: ${scenes.length} scenes, ${art.length} pictures, one for every level, order, once, gift, plan line, old saves, merge, English`);
