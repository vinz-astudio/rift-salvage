// Run from the game root: node tests/dialogs.cjs
// Questions use the game's own card (ASK in app.js), never the browser's confirm(), prompt() or alert():
// those do not look like the game, and on iPhone they freeze the live camera.
const assert = require('node:assert/strict'), fs = require('node:fs');
const NATIVE = /(^|[^.\w])(window\.)?(confirm|prompt|alert)\s*\(/;
let files = 0;
for (const f of fs.readdirSync('.').filter(f => f.endsWith('.js'))) {
  files++;
  fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
    const code = line.replace(/\/\/.*$/, '');
    assert(!NATIVE.test(code), `${f}:${i + 1} uses the browser's dialog: ${line.trim().slice(0, 120)}`);
  });
}
const app = fs.readFileSync('app.js', 'utf8'), css = fs.readFileSync('styles.css', 'utf8');
assert(app.includes('window.RIFT_ASK = ASK') && /\.ask-card\s*\{/.test(css) && /\.ask-card\.danger \.ask-yes/.test(css), 'the question card is there');
console.log(`Dialogs passed: ${files} scripts, no browser dialogs`);
