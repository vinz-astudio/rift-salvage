// Run from the game root: node tests/help.cjs
// Every "?" key points to a topic, every topic has a screenshot in both languages, Settings has the tutorial tab,
// and GM tools stay hidden unless the game was opened with ?gm=1.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const html = fs.readFileSync('index.html', 'utf8'), css = fs.readFileSync('styles.css', 'utf8'), help = fs.readFileSync('help.js', 'utf8'), app = fs.readFileSync('app.js', 'utf8');
const topics = [...help.matchAll(/\{ id: '([a-z]+)', ico:/g)].map(m => m[1]);
assert(topics.length >= 10, 'help topics');
for (const id of topics) for (const lang of ['zh', 'en']) assert(fs.existsSync(`art/help/${lang}/${id}.jpg`), `screenshot art/help/${lang}/${id}.jpg`);
const keys = [...html.matchAll(/data-help="([^"]+)"/g)].map(m => m[1]);
for (const k of keys) assert(k === '@window' || topics.includes(k), 'unknown help topic ' + k);
for (const k of ['diner', 'ar', 'map', 'decorate', 'social', 'trader', '@window']) assert(keys.includes(k), 'a "?" key for ' + k);
const windows = help.match(/WINDOW_TOPIC = \{([^}]+)\}/)[1];
for (const m of windows.matchAll(/'([a-z]+)'/g)) assert(topics.includes(m[1]), 'window topic ' + m[1]);
assert(html.includes('data-atab="guide"') && app.includes("activeAccountTab === 'guide'"), 'Settings has the tutorial tab');
assert(html.indexOf('help.js?v=') > html.indexOf('app.js?v='), 'help.js runs after app.js');
assert(/'\.\/help\.js\?v=[\d.]+'/.test(fs.readFileSync('sw.js', 'utf8')), 'help.js is cached offline');
// GM tools: hidden by default.
assert(/class="subtab-btn gm-only" data-atab="gm"/.test(html) && /class="gm-only"[^>]*>\s*<button[^>]*id="btnDemoSupply"/.test(html), 'GM tab and test buttons carry gm-only');
assert(css.includes('html:not(.gm) .gm-only{display:none !important}'));
assert(!/btnCloudPush|btnCloudPull/.test(app), 'no manual sync keys: the account syncs by itself');
console.log(`Help passed: ${topics.length} topics, ${keys.length} "?" keys, screenshots in zh and en, GM hidden`);
