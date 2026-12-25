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
const texts = [...Object.values(c.RIFT_TALK_PEOPLE), ...Object.values(c.RIFT_TALK_DINER.DINER), c.RIFT_TALK_DINER.ANY, c.RIFT_TALK_DINER.MADE, ...Object.values(c.RIFT_TALK_DINER.LISTS), ...Object.values(c.RIFT_TALK_STORIES).map(s => s.text)].flatMap(t => t.trim().split('\n'));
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
  for (const n of [1, 2, 3, 4, 5]) { out = later.say({ id: 14, role: 'pass' }, voice, st); assert.equal(out.text, letters.parts[n]); }
  assert(!out.more && !voice.story);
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
const stories = zh._test.STORIES;
for (const s of stories) for (const id of s.after) assert(stories.some(x => x.id === id));
console.log(`Talk passed: ${texts.length} lines, ${zh._test.pairs.length} exchanges, ${stories.length} stories`);
