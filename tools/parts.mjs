// The game core is written in parts (src/app/*.js) and shipped as one file, app.js.
//   node tools/parts.mjs           joins the parts into app.js
//   node tools/parts.mjs --check   fails when app.js is not what the parts give
// The parts share one function scope: a name declared in one is known in all. They run in the order of their numbers.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), dir = path.join(root, 'src/app'), out = path.join(root, 'app.js');
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const joined = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => read(path.join(dir, f))).join('');
if (!process.argv.includes('--check')) { fs.writeFileSync(out, joined); console.log('app.js written'); }
else if (read(out) !== joined) { console.error('app.js is not what src/app gives. Edit the parts in src/app, then run: node tools/parts.mjs'); process.exit(1); }
else console.log('app.js matches its parts');
