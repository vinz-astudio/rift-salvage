// Run from the game root: node tests/help.cjs
// Every "?" key points to a topic, every topic has a screenshot in both languages, Settings has the tutorial tab,
// and nobody but a GM account sees the GM page.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('index.html', 'utf8'), css = fs.readFileSync('styles.css', 'utf8'), help = fs.readFileSync('help.js', 'utf8'), app = fs.readFileSync('app.js', 'utf8');
const topics = [...help.matchAll(/\{ id: '([a-z]+)', (?:feat: '\w+', )?ico:/g)].map(m => m[1]);
assert(topics.length >= 10, 'help topics');
for (const id of topics) for (const lang of ['zh', 'en']) assert(fs.existsSync(`art/help/${lang}/${id}.jpg`), `screenshot art/help/${lang}/${id}.jpg`);
assert.equal((help.match(/ first: (?:\['\w+', )?_t\('/g) || []).length, topics.length, 'every topic starts with what to do first');
for (const id of topics) for (const lang of ['zh', 'en']) assert(fs.readFileSync('sw.js', 'utf8').includes(`'./art/help/${lang}/${id}.jpg'`), `art/help/${lang}/${id}.jpg is cached offline`);
const keys = [...html.matchAll(/data-help="([^"]+)"/g)].map(m => m[1]);
for (const k of keys) assert(['@window', '@stage', '@social'].includes(k) || topics.includes(k), 'unknown help topic ' + k);
for (const k of ['@stage', 'ar', 'map', '@social', 'trader', '@window']) assert(keys.includes(k), 'a "?" key for ' + k);
assert(/'@stage' \? \(G\.editMode \? 'decorate' : 'diner'\)/.test(help), 'the diner "?" explains decorating while the player decorates');
// Every "?" sits at the top left: first in each window head, first in the AR strip, at the top-left corner of the diner and the map.
const heads = [...html.matchAll(/<div class="drawer-head">([\s\S]*?)<\/div>\s*(?=<)/g)].map(m => m[1]).filter(h => h.includes('help-btn'));
assert(heads.length >= 3, 'window heads with a "?"');
for (const h of heads) assert(/^\s*<button class="help-btn"/.test(h), 'the "?" comes first in a window head: ' + h.trim().slice(0, 60));
// Every scene has the same row on top: "?", a label, then the corner keys at the right.
const rows = [...html.matchAll(/<(div|header) class="scene-head[^"]*">\s*<button class="help-btn[^>]*>\?<\/button>\s*<(\w+) class="head-tag[^>]*>[\s\S]*?<\/\2>([\s\S]*?)<\/\1>/g)];
assert.equal(rows.length, 5, 'diner, cruise, factory, explore and codex start with the same row');
assert.equal((html.match(/class="scene-head/g) || []).length, 5);
for (const r of rows) assert(r[3].includes('class="corner-keys"'), 'corner keys at the right');
assert(/\.scene-head \{[^}]*height:60px; padding:0 8px;/.test(css), 'one height and one edge for all of them');
const windows = help.match(/WINDOW_TOPIC = \{([^}]+)\}/)[1];
for (const m of windows.matchAll(/'([a-z]+)'/g)) assert(topics.includes(m[1]), 'window topic ' + m[1]);
assert(html.includes('data-atab="guide"') && app.includes("activeAccountTab === 'guide'"), 'Settings has the tutorial tab');
assert(html.indexOf('help.js?v=') > html.indexOf('app.js?v='), 'help.js runs after app.js');
assert(/'\.\/help\.js\?v=[\d.]+'/.test(fs.readFileSync('sw.js', 'utf8')), 'help.js is cached offline');
// GM: the page shows to the accounts in D.GMS, the tools only while the switch is on, and no address opens either.
assert(/class="subtab-btn gm-tab" data-atab="gm"/.test(html) && /class="gm-only"[^>]*>\s*<button[^>]*id="btnDemoSupply"/.test(html), 'the GM page and the test buttons are marked');
assert(css.includes('html:not(.gm-account) .gm-tab,html:not(.gm-account) .key-wrap:has(> .gm-tab),html:not(.gm) .gm-only,html:not(.gm) .key-wrap:has(> .gm-only){display:none !important}'));
for (const f of ['app.js', 'install.js']) assert(!/get\('gm'\)|rift_gm'/.test(fs.readFileSync(f, 'utf8')), f + ': no address opens the GM tools');
{ const code = app.slice(app.indexOf('  const gmAccount = '), app.indexOf('  function paintGM()'));
  const gm = (id, on) => new Function('D', 'window', 'localAccount', code + 'return [gmAccount(), gmOn()].join();')({ GMS: ['LZ39ZCVY'] }, { RIFT_SOCIAL: id === null ? undefined : { code: () => id } }, { gmEnabled: on });
  assert.deepEqual([gm(null, true), gm('', true), gm('ABCD2345', true), gm('LZ39ZCVY', undefined), gm('LZ39ZCVY', true)], ['false,false', 'false,false', 'false,false', 'true,false', 'true,true'], 'GM by account, off until switched on'); }
assert(!/btnCloudPush|btnCloudPull/.test(app), 'no manual sync keys: the account syncs by itself');
// Vault and tutorial cards scroll under a swipe: no iPhone touch switch on them.
const fb = fs.readFileSync('feedback.js', 'utf8');
assert(/:not\(\.vault-card\):not\(\.help-card\)/.test(fb), 'vault and tutorial cards have no touch switch');
// Storage item menu: the words on its keys must be readable (contrast 4.5:1 or more).
const lum = h => { const c = h.match(/[0-9a-f]{2}/gi).map(x => parseInt(x, 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
for (const sel of ['.item-acts .pill-btn {', '.item-acts .pill-btn.danger {']) {
  const rule = css.slice(css.indexOf(sel), css.indexOf('}', css.indexOf(sel)));
  const bg = rule.match(/background: (#[0-9a-f]{6})/i)[1], fg = rule.match(/[^-]color: (#[0-9a-f]{3,6})/i)[1].replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
  assert(ratio(bg, fg) >= 4.5, `${sel} words readable: ${ratio(bg, fg).toFixed(1)}`);
}
console.log(`Help passed: ${topics.length} topics, ${keys.length} "?" keys, screenshots in zh and en, GM hidden`);
