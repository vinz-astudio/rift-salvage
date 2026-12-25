// What the longer English words do to the layout. First: drive-all.mjs and drive-rich.mjs, each with <dir> zh and <dir> en.
// node tools/screens/drift.mjs <dir>     lists, per screen and kind of box:
//   jump    boxes of one kind that are equally tall in Chinese but not in English
//   taller  boxes that need more than one extra line of room (20 px), and keys that need more room at all
//   wrap    keys whose text takes more lines than in Chinese
import fs from 'node:fs';
const [dir, limit = '4'] = process.argv.slice(2), read = l => Object.assign({}, ...['', 'rich-'].map(k => `${dir}/${l}-${k}geo.json`).filter(f => fs.existsSync(f)).map(f => JSON.parse(fs.readFileSync(f, 'utf8')))), zh = read('zh'), en = read('en'), LIMIT = +limit;
const max = a => Math.max(...a), min = a => Math.min(...a), spread = a => a.length ? max(a) - min(a) : 0, found = new Map();
// Opened in place under the card that was tapped, and as long as its text.
const PROSE = /vault-detail|div\.ways|dish-line/;      // dish-line: a dish may have any name
for (const [screen, kinds] of Object.entries(en)) for (const [k, e] of Object.entries(kinds || {})) {
  const z = zh[screen]?.[k]; if (!z || !e.h.length || !z.h.length) continue;
  if (max(z.h) > 300 || PROSE.test(k)) continue;      // a window or a whole list: what is inside it is measured by itself
  const why = [];
  if (spread(e.h) > spread(z.h) + (spread(z.h) > LIMIT ? 20 : LIMIT)) why.push(`jump ${min(z.h)}-${max(z.h)} -> ${min(e.h)}-${max(e.h)}`);
  if (max(e.h) > max(z.h) + (z.n.length && max(z.n) === 1 ? LIMIT : 20)) why.push(`taller ${max(z.h)} -> ${max(e.h)}`);
  if (e.n.length && max(z.n) === 1 && max(e.n) > 1) why.push(`wrap ${max(z.n)} -> ${max(e.n)}`);
  if (!why.length) continue;
  const f = found.get(k) || found.set(k, { why, on: [], size: 0, t: e.t[e.h.indexOf(max(e.h))] }).get(k); f.on.push(screen); f.size = Math.max(f.size, max(e.h) - max(z.h), spread(e.h) - spread(z.h));
}
for (const [k, f] of [...found].sort((a, b) => b[1].size - a[1].size)) console.log(`${String(f.size).padStart(4)}  ${k}\n      ${f.why.join(' · ')}   [${f.on.slice(0, 3).join(', ')}${f.on.length > 3 ? ' +' + (f.on.length - 3) : ''}]  "${f.t}"`);
console.log(`${found.size} kinds of box differ`); process.exitCode = found.size ? 1 : 0;
