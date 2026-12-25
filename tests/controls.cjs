// Run from the game root: node tests/controls.cjs
// Controls the browser would draw itself (drop-downs, switches, typing fields) keep the look of the game.
const assert = require('node:assert/strict'), fs = require('node:fs');
const css = fs.readFileSync('styles.css', 'utf8'), app = fs.readFileSync('app.js', 'utf8');
for (const f of ['index.html', ...fs.readdirSync('.').filter(f => f.endsWith('.js') && f !== 'lang-en.js')]) {
  fs.readFileSync(f, 'utf8').split(/\r?\n/).forEach((line, i) => {
    assert(!/<select[\s>]/.test(line.replace(/^\s*\/\/.*$/, '')), `${f}:${i + 1} uses <select>, whose open list the phone draws. Use PICK (app.js).`);
    assert(!/<(input|textarea)[^>]*style="[^"]*background/.test(line), `${f}:${i + 1} paints a typing field by itself: ${line.trim().slice(0, 120)}`);
  });
}
assert(app.includes('return { key, fill };') && /\.drop-key \{/.test(css) && /\.drop-list \{/.test(css), 'the drop-down is there');
assert(!/#090d16/.test(css.replace(/\.help-[^}]*\}/g, '')), 'no field or key is nearly black any more');
assert(css.includes(':is(.filter-plate,.store-view,.work-filters,.filter-bar):not(.filter-plate *)') && /class="filter-plate">\s*<div class="codex-find">/.test(fs.readFileSync('index.html', 'utf8')), 'search, drop-downs and filters stand on the copper board');
console.log('Controls passed');
