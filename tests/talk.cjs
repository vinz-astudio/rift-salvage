// Run from the game root: node tests/talk.cjs
// What tapped people say: complete in both languages, fits the diner, hardly repeats, and stories are told in order.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const HAN = /[\u3400-\u9fff]/;
function boot(lang, db = {}) {
  const c = vm.createContext({ localStorage: { getItem: k => db[k] ?? null, setItem: (k, v) => { db[k] = v; } } });
  c.window = c; c.globalThis = c;
  vm.runInContext('let seed=77; Math.random=()=>(seed=seed*16807%2147483647)/2147483647', c);
  db.rift_lang_v1 = lang;
  for (const f of ['lang-en', 'i18n', 'data', 'items-extra', 'talk-people', 'talk-diner', 'talk-stories', 'talk']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c);
  return { T: c.RIFT_TALK, D: c.RIFT_DATA, db, c };
}
const sceneOf = (D, extra) => ({ floor: { cols: 8, rows: 6 }, layout: D.FURNITURE.map(f => ({ id: f.id })), walls: { items: D.WALL_ITEMS.map(w => ({ id: w.id })) }, front: { items: [] }, seats: [], guests: [], queue: [], dirtyTables: [],
  staff: [{ role: 'chef', onDuty: true, name: 'X' }], dayPhase: 1, ...extra });
const home = () => ({ title: 'T', rep: 50, dishes: [{ name: 'Soup', price: 40 }] });

// 1. Every line has both languages, fits the bubble, and is there once.
const { c, T: zh, D } = boot('zh');
const texts = [...Object.values(c.RIFT_TALK_PEOPLE), ...Object.values(c.RIFT_TALK_DINER.DINER), c.RIFT_TALK_DINER.ANY, c.RIFT_TALK_DINER.MADE, ...Object.values(c.RIFT_TALK_DINER.LISTS), ...Object.values(c.RIFT_TALK_STORIES).map(s => s.text),
  // every word of the cruise quests (quests.js): title, the line that starts one, ask, steps, thanks and memory
  ...Object.values(c.RIFT_TALK_STORIES).filter(s => s.quest).flatMap(({ quest: q }) => [q.title, q.found, q.ask.text, ...q.steps.flatMap(x => [x.see, x.done]), q.thanks.text, ...Object.values(q.memory)]).filter(Boolean)].flatMap(t => t.trim().split('\n'));
const seen = new Set(), slots = s => (s.match(/\{\w+\}/g) || []).sort().join();
for (const line of texts) {
  const [a, b, more] = line.split(' | ');
  assert(a && b && !more && HAN.test(a) && !HAN.test(b), 'two languages: ' + line);
  assert(!/[\u2013\u2014]/.test(b), 'no dashes: ' + b);
  assert(a.length <= 80 && b.length <= 215, 'too long: ' + line);
  assert(!seen.has(a), 'twice: ' + a); seen.add(a);
  assert.equal(slots(a), slots(b), 'same words filled in: ' + line);
}
for (let i = 1; i <= 17; i++) assert(zh._test.PEOPLE[i].length >= 20, 'picture ' + i);
for (const f of [...D.FURNITURE, ...D.WALL_ITEMS, ...D.OUTDOOR_ITEMS]) assert(zh._test.SAYS[f.id], 'nobody mentions ' + f.id);
for (const p of zh._test.pairs) assert.equal(p.text.length, 2);

// 2. 300 taps on the street without the same words twice (only a story that nobody listened to opens again), in both languages; nothing left unfilled.
for (const lang of ['zh', 'en']) {
  const { T, D } = boot(lang), st = sceneOf(D, { talk: home }), heard = new Set();
  for (let i = 0; i < 300; i++) {
    const { text, seconds } = T.say({ id: 1 + i % 17, role: 'pass' }, {}, st);
    assert(!heard.has(text) || T._test.STORIES.some(s => s.parts[0] === text), 'said twice: ' + text); heard.add(text);
    assert(!/[{}]|undefined|null/.test(text) && seconds >= 2 && seconds < 14, text);
    if (lang === 'en') assert(!HAN.test(text), text);
  }
}

// 3. Only what is there is mentioned, and in another diner nobody takes the player for its owner.
{
  const { T, D } = boot('zh'), bare = sceneOf(D, { layout: [], walls: { items: [] }, staff: [], dayPhase: 3 });
  const things = new Set([...D.FURNITURE, ...D.WALL_ITEMS, ...D.OUTDOOR_ITEMS].flatMap(f => T._test.SAYS[f.id].map(l => l.text)));
  const day = new Set(T._test.SAYS.day.map(l => l.text));
  for (let i = 0; i < 600; i++) for (const role of ['pass', 'eat', 'boss']) {
    const { text } = T.say({ id: 1 + i % 17, role }, {}, bare);
    assert(text && !things.has(text) && !day.has(text) && !/老板|你家|你们/.test(text.replace(/（.*）/, '')) || T._test.STORIES.some(s => s.parts.includes(text)), text);
  }
}

// 4. A story always begins with its first piece, goes on for whoever tells it, waits for the one before it, and is not told again once heard to the end.
{
  const db = {}, first = boot('zh', db), st = sceneOf(first.D, { talk: home }), story = first.T._test.STORIES.find(s => s.id === 'penman');
  let voice, out;
  for (let i = 0; i < 3000; i++) assert(!story.parts.includes(first.T.say({ id: 3, role: 'pass' }, {}, st).text), 'told before the letters');
  const letters = first.T._test.STORIES.find(s => s.id === 'letters');
  do { voice = {}; out = first.T.say({ id: 14, role: 'pass' }, voice, st); } while (!letters.parts.includes(out.text));
  assert(out.more);
  assert.equal(first.T.say({ id: 14, role: 'pass' }, voice, st).text, letters.parts[1]);
  const later = boot('zh', db).T;
  let next; for (let i = 0; i < 2000 && next !== letters.parts[0]; i++) { voice = {}; next = later.say({ id: 14, role: 'pass' }, voice, st).text; assert(!letters.parts.slice(1).includes(next), 'told from the middle'); }
  assert.equal(next, letters.parts[0], 'cut short: told again from the start');
  for (const n of [1, 2, 3, 4, 5]) { out = later.say({ id: 14, role: 'pass' }, voice, st); assert.equal(out.text, letters.parts[n]); assert.equal(!!out.end, n === 5, 'only the last piece says it is the end'); }
  assert(!out.more && !voice.story);
  for (let i = 0; i < 300; i++) { const o = later.say({ id: 1 + i % 13, role: 'eat' }, {}, st); assert(!o.end || T_STORY_END(later, o.text), 'an ordinary line has no end mark: ' + o.text); }
  for (let i = 0; i < 1000; i++) assert(!letters.parts.includes(later.say({ id: 14, role: 'pass' }, {}, st).text), 'heard to the end');
  let begun = false; for (let i = 0; i < 500 && !begun; i++) begun = later.say({ id: 3, role: 'pass' }, {}, st).text === story.parts[0];
  assert(begun, 'and now the next one opens');
}
// 5. Times of day: a line or story tagged for some times never comes up at another, and every time has stories of its own.
{
  const PH = ["dawn", "day", "dusk", "night"];
  for (const [n, ph] of PH.entries()) {
    const { T, D } = boot("zh"), st = sceneOf(D, { talk: home, dayPhase: n }), m = T._test;
    const wrong = new Set([...Object.values(m.PEOPLE), ...Object.values(m.SAYS)].flat().filter(l => l.when && !l.when.includes(ph)).map(l => l.text));
    for (const p of PH) if (p !== ph) for (const l of m.SAYS[p]) wrong.add(l.text);
    const late = new Set(m.STORIES.filter(x => x.when && !x.when.includes(ph)).map(x => x.parts[0]));
    let mine = 0;
    for (let i = 0; i < 900; i++) for (const role of ["pass", "eat", "waiter", "chef"]) {
      const { text } = T.say({ id: 1 + i % 17, role }, {}, st);
      assert(!wrong.has(text) && !late.has(text), ph + ": " + text);
      if (m.SAYS[ph].some(l => l.text === text)) mine++;
    }
    assert(mine >= 10, ph + " lines come up: " + mine);
    assert(m.STORIES.filter(x => x.when?.includes(ph)).length >= 4, "stories for " + ph);
  }
}
// 6. Our own staff say how they are doing. Trouble is told again and again, and nobody complains who has no reason to.
{
  const well = { stamina: 100, mood: 100, loyalty: 100, shiftMorning: true, shiftEvening: false, unpaidDebt: false };
  const cases = { owed: { unpaidDebt: true }, leaving: { loyalty: 20, unpaidDebt: true }, spent: { stamina: 0 }, low: { mood: 10 }, tired: { stamina: 12 }, double: { shiftEvening: true }, fresh: {}, '': { stamina: 60, loyalty: 20 } };
  for (const lang of ['zh', 'en']) for (const role of ['waiter', 'chef']) for (const [key, less] of Object.entries(cases)) {
    const { T, D } = boot(lang), S = T._test.SAYS, st = sceneOf(D, { talk: home }), emp = { ...well, ...less };
    const of = k => (S[k + '_' + role] || []).map(l => l.text), mine = new Set(of(key)), others = new Set(Object.keys(cases).filter(k => k !== key && !(key === 'leaving' && k === 'owed')).flatMap(of));
    let n = 0, late = 0;
    for (let i = 0; i < 400; i++) { const { text } = T.say({ id: 5, role, emp }, {}, st); assert(!others.has(text), key + ': ' + text); if (mine.has(text)) { n++; if (i > 200) late++; } }
    if (key) assert(n >= 3, key + ' is told: ' + n);
    if (key && !['double', 'fresh'].includes(key)) assert(late >= 20, key + ' is still told later: ' + late);
    const away = sceneOf(D, { talk: undefined });
    for (let i = 0; i < 200; i++) assert(!mine.has(T.say({ id: 5, role, emp }, {}, away).text), 'not in another diner');
  }
}
// 7. Guests remember how often they came and how it went the last time, and only then.
{
  const lasts = ['good', 'food', 'seat', 'bill', 'taste', 'wish', 'ill'], tiers = ['first', 'back', 'often', 'old'];
  const run = (known, role, rep = 50, id = 1) => {
    const { T, D } = boot('zh', id === 1 ? {} : { rift_talk_v1: JSON.stringify({ met: { [id]: { days: known?.days || 0, day: 1 } } }) }), st = sceneOf(D, { talk: () => ({ ...home(), rep, guest: () => known }) }), S = T._test.SAYS, hits = new Set();
    const where = new Map(Object.entries(S).filter(([k]) => /^(last_|known_)/.test(k) || tiers.includes(k)).flatMap(([k, ls]) => ls.map(l => [new RegExp('^' + l.zh.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\w+\}/g, '.+') + '$'), k])));
    for (let i = 0; i < 700; i++) { const { text } = T.say({ id, role, dish: 'Soup', price: 3 }, {}, st); assert(!/[{}]|undefined|null/.test(text), text); for (const [a, k] of where) if (a.test(text)) hits.add(k); }
    return [...hits].sort().join();
  };
  assert.equal(run(undefined, 'think', 10), 'first'); assert.equal(run(undefined, 'think', 90), '', 'an old save has met them before'); assert.equal(run(undefined, 'queue', 10), '');
  assert.equal(run({ days: 1, last: 'fine', dish: null }, 'think', 10), '');
  assert.equal(run({ days: 2, last: 'fine', dish: 'Pie' }, 'eat'), 'back'); assert.equal(run({ days: 8, last: 'fine', dish: 'Pie' }, 'eat'), 'known_1,often'); assert.equal(run({ days: 40, last: 'good', dish: 'Pie' }, 'pay'), 'known_1,old');
  for (const l of lasts) { assert.equal(run({ days: 1, last: l, dish: 'Pie' }, 'queue'), 'last_' + l); assert(zh._test.SAYS['last_' + l].some(x => !/\{/.test(x.zh)), 'a dish may be gone from the menu'); run({ days: 1, last: l, dish: null }, 'queue'); }
  for (const role of ['bad', 'late', 'angry']) assert.equal(run({ days: 40, last: 'good', dish: 'Pie' }, role), '', role);
  assert.equal(run({ days: 9, last: 'taste', dish: 'Pie' }, 'pass'), 'known_1');
  for (let i = 1; i <= 17; i++) assert(zh._test.SAYS['known_' + i].length >= 3 && run({ days: 5, last: 'fine', dish: null }, 'pass', 50, i) === 'known_' + i, 'picture ' + i);
  // The pictures that eat are the ones the diner can send in (app.js), so nobody's lines are out of reach.
  const sent = JSON.parse(/isDark \? 4 : (\[.*?\])/.exec(fs.readFileSync('app.js', 'utf8'))[1]).concat(4).sort((a, b) => a - b);
  assert(fs.readFileSync('talk.js', 'utf8').includes(`DINERS = [${sent.join(', ')}]`));
  const db = {}, { T, D, c } = boot('zh', db), st = sceneOf(D, { talk: home }); let now = 3.6e6 * 1000; c.now = () => now; vm.runInContext('Date.now = () => now()', c);
  for (let d = 1; d <= 3; d++) { for (let i = 0; i < 5; i++) T.say({ id: 9, role: 'pass' }, {}, st); assert.equal(JSON.parse(db.rift_talk_v1).met[9].days, d, 'one more an hour'); now += 3.6e6; }
  assert.equal(run({ days: 1, last: 'ill', dish: 'Pie' }, 'queue', 50, 3), 'last_ill_3', 'the robot has no stomach');
}
function T_STORY_END(T, text) { return T._test.STORIES.some(s => s.parts.at(-1) === text); }
const stories = zh._test.STORIES;
for (const s of stories) for (const id of s.after) assert(stories.some(x => x.id === id));
// 7. The player's own character, tapped in the own diner, says the excuse on the lips about one time in three; with none on the lips, or from a scene that only has `excuse` but no `talk`, never. In another player's diner it is `hostExcuse` (below).
{
  const { T, D } = boot('zh'), count = st => { let n = 0; for (let i = 0; i < 900; i++) if (T.say({ id: 8, role: 'boss' }, {}, st).text === '嘎，风太大了！') n++; return n; };
  const n = count(sceneOf(D, { talk: home, excuse: () => '嘎，风太大了！' }));
  assert(n > 220 && n < 380, 'about one time in three: ' + n);
  assert.equal(count(sceneOf(D, { talk: home, excuse: () => '' })), 0); assert.equal(count(sceneOf(D, { talk: home })), 0); assert.equal(count(sceneOf(D, { excuse: () => '嘎，风太大了！' })), 0);
  assert.equal(T.say({ id: 1, role: 'pass' }, {}, sceneOf(D, { talk: home, excuse: () => '嘎，风太大了！' })).text === '嘎，风太大了！', false, 'a guest never says it');
  // In the diner of another player (social.js gives that scene hostExcuse): their character says theirs, one time in three; nobody else does.
  const host = count(sceneOf(D, { hostExcuse: () => '嘎，风太大了！' }));
  assert(host > 220 && host < 380, 'about one time in three in their diner: ' + host);
  assert.equal(count(sceneOf(D, { hostExcuse: () => '' })), 0);
  assert.equal(T.say({ id: 1, role: 'pass' }, {}, sceneOf(D, { hostExcuse: () => '嘎，风太大了！' })).text === '嘎，风太大了！', false, 'a guest in their diner never says it');
}
// 8. storyBook exposes every traveler story (30): unheard stories are locked with empty lines; heard ones include full text.
{
  const { T } = boot('zh');
  const fresh = T.storyBook();
  assert.equal(fresh.length, 30);
  assert(fresh.every(s => !s.done && s.lines.length === 0));
  const letters = T._test.STORIES.find(s => s.id === 'letters');
  T._test.memory.told.letters = letters.parts.length;
  const after = T.storyBook().find(s => s.id === 'letters');
  assert.equal(after.done, true);
  assert.deepEqual(after.lines, letters.parts);
}
// 9. hasStory checks whether a character has a ready unheard story without mutating memory.
{
  const { T, D } = boot('zh'), st = sceneOf(D, { talk: home, dayPhase: 1 });
  const before = JSON.stringify(T._test.memory);
  assert.equal(T.hasStory({ id: 14, role: 'pass' }, st), true, 'letters is ready at day');
  assert.equal(T.hasStory({ id: 3, role: 'pass' }, st), false, 'penman waits for letters');
  assert.equal(T.hasStory({ id: 14, role: 'boss' }, st), false, 'boss tells no stories');
  assert.equal(T.hasStory({ id: 14, role: 'trader' }, st), false, 'trader tells no stories');
  assert.equal(T.hasStory({ id: 14, role: 'me' }, st), false, 'player guest tells no stories');
  assert.equal(T.hasStory({ id: 14, role: 'pass', quest: { id: 'sea', kind: 'ask' } }, st), false, 'quest visitor excluded');
  const staffStories = T._test.STORIES.some(s => s.who.includes('staff_chef') && (!s.when || s.when.includes('day')) && s.after.length === 0);
  assert.equal(T.hasStory({ id: 5, role: 'chef' }, sceneOf(D, { dayPhase: 1 })), false, 'no staff story when visiting another diner');
  assert.equal(T.hasStory({ id: 5, role: 'chef' }, st), staffStories, 'staff story matches own diner');
  assert.equal(JSON.stringify(T._test.memory), before, 'hasStory must not mutate memory');
  // Day phase check: verify hasStory matches STORIES.some for every phase on id 2.
  for (let p = 0; p < 4; p++) {
    const ph = ['dawn', 'day', 'dusk', 'night'][p];
    const expect = T._test.STORIES.some(s => s.who.includes(2) && (!s.when || s.when.includes(ph)) && s.after.length === 0);
    assert.equal(T.hasStory({ id: 2, role: 'pass' }, sceneOf(D, { talk: home, dayPhase: p })), expect, 'phase ' + ph);
  }
  const letters = T._test.STORIES.find(s => s.id === 'letters');
  T._test.memory.told.letters = letters.parts.length;
  const expect3 = T._test.STORIES.some(s => s.who.includes(3) && (!s.when || s.when.includes('day')) && s.after.every(id => id === 'letters'));
  assert.equal(T.hasStory({ id: 3, role: 'pass' }, st), expect3, 'penman opens after letters');
}
console.log(`Talk passed: ${texts.length} lines, ${zh._test.pairs.length} exchanges, ${stories.length} stories`);
