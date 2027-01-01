// Run from the game root: node tests/lessons.cjs
// The lessons of each feature: every task counts something the game reports, every key exists, rewards are real,
// old and new saves can play them, a reward is paid once, and the way in is always there.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, KEY = 'rift_bistro_v7', read = f => fs.readFileSync(f, 'utf8');
function boot(db = {}, fresh = false) {
  const els = {}, list = () => [];
  const make = () => ({ hidden: false, innerHTML: '', textContent: '', scrollTop: 0, classList: { contains: () => true, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop }, dataset: {}, querySelector: () => null, querySelectorAll: list, setAttribute: noop, addEventListener: noop, appendChild: noop, append: noop, insertAdjacentHTML: noop, getContext: () => null, getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) });
  const get = id => els[id] ??= make();
  const c = vm.createContext({ window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console, document: { getElementById: get, createElement: make, querySelector: () => null, querySelectorAll: list, addEventListener: noop, activeElement: null, body: make(), documentElement: make() },
    localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } }, setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop });
  for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app', 'guide', 'lessons']) vm.runInContext(read(f + '.js'), c, { filename: f + '.js' });
  if (!fresh) require('./saves/older.cjs')(c.window.__RIFT_TEST__.getState(), c.window.RIFT_DATA);
  return { s: c.window.__RIFT_TEST__.getState(), D: c.window.RIFT_DATA, G: c.window.RIFT_GAME, L: c.window.RIFT_LESSONS, els, db };
}
const plain = x => JSON.parse(JSON.stringify(x)), a = boot(), { TOPICS, ALL, LEVELS, start } = a.L._test;
const help = read('help.js'), all = ['app', 'adventure', 'social', 'events', 'duel', 'iso-scene'].map(f => read(f + '.js')).join('\n'), html = read('index.html'), src = read('lessons.js');

// One set per feature: every topic of the tutorial but the first steps, three levels each, each level with a task.
const topics = [...help.matchAll(/\{ id: '([a-z]+)', (?:feat: '\w+', )?ico:/g)].map(m => m[1]).filter(id => id !== 'start');
assert.deepEqual(plain(TOPICS.map(t => t.id)).sort(), topics.sort(), 'each feature of the tutorial has its lessons');
for (const t of TOPICS) { assert.equal(t.levels.length, LEVELS.length); assert(t.levels.every(x => x.length), t.id + ' has an empty level'); }
assert.equal(new Set(ALL.map(t => t.id)).size, ALL.length, 'ids are unique');
// Whatever is counted is really reported.
for (const [, type] of src.matchAll(/\bn\('([a-z_]+)'\)/g)) assert(new RegExp(`(noteGuide|noteBest|advanceDailyQuest|note)(\\?\\.)?\\([^)\\n]*'${type}'`).test(all), 'nothing reports ' + type);
// Whatever is pointed at exists.
for (const [, id] of src.matchAll(/#([A-Za-z][\w-]+)/g)) assert((html + all).includes(`id="${id}"`) || all.includes(`saveId: '${id}'`), 'no key #' + id);
for (const [, attr] of src.matchAll(/\[(data-[a-z-]+)/g)) assert((html + all).includes(attr) || src.includes(attr + '="'), 'no key ' + attr);
// Every task runs on a new save: a number to reach, a next step, a text.
for (const t of ALL) {
  assert(Number.isFinite(t.count()) && t.goal > 0, t.id + ' counts');
  const next = t.next(); assert(Array.isArray(next) && typeof next[0] === 'string' && next[1], t.id + ' says what to do');
}
assert.deepEqual(plain(ALL.filter(a.L.reached).map(t => t.id)), [], 'nothing is done yet in a new game');
// Rewards: real materials; the gold of all of it is far less than the fourth floor.
for (const t of TOPICS) for (const id of Object.keys(t.pack)) assert(a.D.ITEMS[id], 'no item ' + id);
const gold = ALL.reduce((n, t) => n + t.gold, 0); assert(gold < a.D.FLOORS[4].cost / 3, 'gold ' + gold);

// A new player and an old one with everything done both can play. The main quest being over changes nothing.
for (const guide of [undefined, { v: 4, at: [4, 9, 7, 7], seen: [], n: {}, done: true }, { v: 4, at: [0, 0, 0, 0], seen: [], n: {}, done: true }, { v: 4, at: [0, 0, 0, 0], seen: [], n: {}, off: true }]) {
  const save = plain(a.s); delete save.lessons; if (guide) { save.guide = guide; save.floor = 3; }
  const b = boot({ [KEY]: JSON.stringify(save) }), talk = b.L._test.ALL.find(t => t.id === 'diner.talk'), had = b.s.gold;
  assert.deepEqual(plain(b.s.lessons), { got: [], n: {} });
  b.L.claim(talk); assert.equal(b.s.gold, had, 'nothing before it is done');
  b.L._test.start(talk); assert.equal(b.L.current().id, 'diner.talk');
  b.G.note('talk'); assert(b.L.reached(talk) && b.L.ready, 'counted with and without the main quest');
  b.L.claim(talk); b.L.claim(talk); assert.equal(b.s.gold, had + talk.gold, 'paid once');
  assert.equal(b.L.current(), null);
  // The last task of a level also pays the level, into the bank when the store is full.
  b.s.dinerName = '星尘小馆'; b.L.claim(b.L._test.ALL.find(t => t.id === 'diner.name'));
  b.s.energy = 0; b.G.note('serve_customer', 5); b.L.claim(b.L._test.ALL.find(t => t.id === 'diner.serve')); assert.equal(b.s.energy, LEVELS[0].energy);
  const again = boot(b.db); assert.deepEqual(plain(again.s.lessons.got), ['diner.talk', 'diner.name', 'diner.serve'], 'kept in the save'); assert.equal(again.s.dinerName, '星尘小馆'); assert.equal(again.s.lessons.n.serve_customer, 5);
}
// One key takes everything that is ready, over all features, once; a topic's key only its own.
{
  const b = boot(), T = b.L._test, had = b.s.gold, [one, two] = T.TOPICS;
  for (const t of T.ALL) t.count = () => 0;
  const set = [...one.levels[0], ...one.levels[1], two.levels[0][0]];
  for (const t of set) t.count = () => t.goal;
  b.s.energy = 0; b.L.openHub(); assert(b.els.guideGo.textContent.includes(set.length));
  b.els.guideGo.onclick();
  assert.deepEqual(plain(b.s.lessons.got).sort(), set.map(t => t.id).sort());
  const levels = [[one, 0], [one, 1], [two, 0]].filter(([t, lv]) => t.levels[lv].every(x => set.includes(x)));
  assert.equal(b.s.gold, had + set.reduce((n, t) => n + t.gold, 0)); assert.equal(b.s.energy, levels.reduce((n, [, lv]) => n + LEVELS[lv].energy, 0), 'whole levels pay their bonus');
  assert(!b.L.ready); const gold = b.s.gold; b.L.claimAll(); assert.equal(b.s.gold, gold, 'paid once');
  for (const t of T.ALL) t.count = () => t.goal;
  b.L.openTopic(two.id); b.els.guideGo.onclick();
  assert(two.levels.flat().every(t => b.s.lessons.got.includes(t.id)) && !one.levels[2].some(t => b.s.lessons.got.includes(t.id)), 'only this topic');
}
// Broken data does no harm.
for (const bad of [null, 5, [], { got: 3, n: 4, on: 7 }, { got: [1, 'diner.talk', 'diner.talk'], n: { x: 'y', z: -1 }, on: 'nothing' }]) { const s = { ...plain(a.s), lessons: bad }, b = boot({ [KEY]: JSON.stringify(s) }); assert(Array.isArray(b.s.lessons.got)); assert.equal(b.L.current(), null); b.G.note('talk'); assert.equal(b.s.lessons.n.talk, 1); }
// The way in: a key in the diner (the 「任务」 page, tab 「教程」), a row in Settings, a key on every "?" page. None of them ever goes away.
assert(/id="restKeys">\s*<button class="corner-key" id="btnLessons">/.test(html));
assert(!/RIFT_(LESSONS|GUIDE)\?\.row\(\)/.test(read('app.js')), 'the daily page no longer leads there: that is the 「任务」 key');
assert(/RIFT_LESSONS\?\.row\(\)/.test(help) && /RIFT_LESSONS\?\.helpKey\(id\)/.test(help));
for (const id of topics) { const key = a.L.helpKey(id); assert(a.L._test.closed(a.L._test.TOPICS.find(t => t.id === id)) ? key === null : key.text, id); }
assert(html.indexOf('./lessons.js?v=') > html.indexOf('./guide.js?v=') && /'\.\/lessons\.js\?v=[\d.]+'/.test(read('sw.js')));
console.log(`Lessons passed: ${ALL.length} tasks in ${TOPICS.length} features, ${gold} gold`);
