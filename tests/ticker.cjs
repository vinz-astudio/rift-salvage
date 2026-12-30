// Run from the game root: node tests/ticker.cjs
// The line under the live view and its log (src/app/D3-live-log.js): at most 12 notes, old saves, the time of each line, a small save.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
// What the game returns comes from the other vm: compare as JSON text.
const same = (a, b, msg) => assert.equal(JSON.stringify(a), JSON.stringify(b), msg);
const elements = {};
const get = id => elements[id] ??= {
  classList: { contains: () => false, toggle: noop, add: noop, remove: noop },
  style: {}, dataset: {}, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop
};
const c = vm.createContext({
  window: { addEventListener: noop }, navigator: { userAgent: '' },
  document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null },
  localStorage: { getItem: noop, setItem: noop }, setTimeout: noop, clearTimeout: noop, setInterval: noop,
  requestAnimationFrame: noop, cancelAnimationFrame: noop, performance, console
});
for (const file of ['data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    globalThis.game = { get state() { return state; }, push: pushEvent, rows: logRows, clock: logClock, hash: logHash, load: loadState, max: LOG_MAX };
  })();`);
  vm.runInContext(src, c, { filename: file + '.js' });
}
const g = c.game, state = g.state;
const MIN = 60000;

{ // 12 lines at most, in both lists, newest first; every line has its own time and note.
  state.events = []; state.eventLog = [];
  for (let i = 0; i < 30; i++) g.push('line ' + i, 'note ' + i);
  assert.equal(g.max, 12);
  assert.equal(state.events.length, 12); assert.equal(state.eventLog.length, 12);
  assert.equal(state.events[0], 'line 29'); assert.equal(state.events[11], 'line 18');
  const rows = g.rows(state.events, state.eventLog);
  assert.equal(rows.length, 12);
  rows.forEach((r, i) => { assert.equal(r.text, 'line ' + (29 - i)); assert.equal(r.note, 'note ' + (29 - i), 'the note goes with its own line'); assert(r.at > Date.now() - 5 * MIN && r.at <= Date.now(), 'the time is now, to the minute'); });
  assert.equal(g.rows(Array.from({ length: 40 }, (_, i) => 'x' + i), []).length, 12, 'the panel never shows more than 12');
  g.push('no note'); assert.equal(g.rows(state.events, state.eventLog)[0].note, '', 'a line without a note shows none');
}

{ // A line from an old save has no time: it must not borrow the time of the line next to it.
  const old = ['old 3', 'old 2', 'old 1', 'old 0'];
  state.events = old.slice(); state.eventLog = [];
  let rows = g.rows(state.events, state.eventLog);
  same(rows.map(r => r.at), [0, 0, 0, 0]); same(rows.map(r => r.text), old);
  g.push('new one', 'fresh');
  rows = g.rows(state.events, state.eventLog);
  assert.equal(rows.length, 5); assert(rows[0].at > 0 && rows[0].note === 'fresh');
  same(rows.slice(1).map(r => r.at), [0, 0, 0, 0], 'the old lines stay without a time');
  // A line put in front by hand (a migration) leaves the entries of the others in place.
  state.events.unshift('by hand');
  rows = g.rows(state.events, state.eventLog);
  assert.equal(rows[0].text, 'by hand'); assert.equal(rows[0].at, 0);
  assert.equal(rows[1].text, 'new one'); assert(rows[1].at > 0 && rows[1].note === 'fresh', 'times stay with their lines');
  // An entry of another line (the log is out of step) is not used.
  assert.equal(g.rows(['a'], [[5, g.hash('b'), 'x']])[0].at, 0);
  // Rubbish in the save does not break it.
  assert.doesNotThrow(() => g.rows(['a', 7, null], [null, 'x', [1]]));
  assert.doesNotThrow(() => g.rows(undefined, undefined));
}

{ // Saves: the one from before the log (4 lines, no times) loads and shows plain; the log stays small.
  const text = fs.readFileSync('tests/saves/v14.15.json', 'utf8'), raw = JSON.parse(text);
  assert(raw.events.length >= 1 && !('eventLog' in raw), 'the old save has lines and no log');
  const s = g.load(text);
  same(s.events, raw.events); same(s.eventLog, []);
  const rows = g.rows(s.events, s.eventLog);
  assert.equal(rows.length, raw.events.length); assert(rows.every(r => r.at === 0 && r.note === ''));
  // A bad log in a save is dropped, not shown.
  const bad = g.load(JSON.stringify({ ...raw, events: [...raw.events, 5], eventLog: [1, 'x', [NaN, 'a'], [3, 'h', 'n']] }));
  assert(bad.events.every(e => typeof e === 'string')); same(bad.eventLog, [[3, 'h', 'n']]);
  assert.equal(g.load(JSON.stringify({ ...raw, events: Array.from({ length: 30 }, (_, i) => 'l' + i) })).events.length, 12);
  // What it adds to a save: 12 lines at the length of the longest real ones, with notes of the longest kind.
  state.events = []; state.eventLog = [];
  for (let i = 0; i < 12; i++) g.push('🍊 星尘旅人' + i + ' 盛赞美味，多付 1.35倍小费 → +128 金币', '「炭烤·辐射鱼」96 × 小费 1.35倍 = 128');
  const size = o => Buffer.byteLength(JSON.stringify(o)), added = size({ events: state.events, eventLog: state.eventLog }) - size({ events: state.events.slice(0, 4) });
  assert(added < 2400, 'the log adds ' + added + ' bytes to a save: about 2 KB at most');
}

{ // The time on a line: hours and minutes, with the date when it is not from today.
  const now = new Date(2026, 11, 30, 18, 30).getTime();
  assert.equal(g.clock(new Date(2026, 11, 30, 9, 5).getTime(), now), '09:05');
  assert.equal(g.clock(new Date(2026, 11, 29, 23, 59).getTime(), now), '12/29 23:59');
  assert.equal(g.clock(new Date(2025, 0, 2, 0, 0).getTime(), now), '1/2 00:00');
  assert.equal(g.clock(0, now), '', 'no time, nothing shown');
}

console.log('ticker log ok');
