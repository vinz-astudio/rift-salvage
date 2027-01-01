// Run from the game root: node tests/install.cjs
// A browser shows only the install page; the installed app and local servers show the game.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8').replace(/\r\n/g, '\n'), page = fs.readFileSync('install.js', 'utf8'), app = fs.readFileSync('app.js', 'utf8');

// 1. Who gets the install page.
const gate = html.match(/<script>\n([^]*?RIFT_WEB[^]*?)<\/script>/)[1];
function web({ host = 'vinz-astudio.github.io', search = '', mode = 'browser', ios, kept = {} } = {}) {
  const matchMedia = q => ({ matches: q === `(display-mode: ${mode})` }), window = { matchMedia };
  vm.runInNewContext(gate, { window, matchMedia, navigator: { standalone: ios }, location: { hostname: host, search }, sessionStorage: { getItem: k => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } } });
  return window.RIFT_WEB;
}
assert.equal(web(), true, 'browser');
assert.equal(web({ mode: 'fullscreen' }), true, 'a browser in full screen is still a browser');
assert.equal(web({ ios: false }), true, 'Safari');
assert.equal(web({ ios: true }), false, 'home screen of an iPhone');
for (const mode of ['standalone', 'minimal-ui', 'window-controls-overlay']) assert.equal(web({ mode }), false, mode);
const kept = {}; web({ mode: 'standalone', kept });
assert.equal(web({ mode: 'fullscreen', kept }), false, 'the app stays the app when its window goes full screen');
assert.equal(web({ host: 'localhost' }), false);
assert.equal(web({ host: '127.0.0.1', search: '?install' }), true);

// 2. In a browser everything of the game sits inside the template, scripts included.
const open = html.indexOf("document.write('<template>')"), shut = html.indexOf('</template>');
assert(open > 0 && shut > open && html.indexOf('</template>', shut + 1) < 0);
const inside = html.slice(open, shut), outside = html.slice(0, open) + html.slice(shut);
assert(inside.includes('id="app"') && inside.includes('./cloud-sync.js') && inside.includes('./app.js?v='));
assert.deepEqual([...outside.matchAll(/<script src="\.\/([^?"]+)/g)].map(m => m[1]), ['install.js'], 'only install.js runs in a browser');
assert(!/<template[\s>]/.test(html.replace("'<template>'", '')), 'a second template would end the first one early');
assert(!/RiftCloud|signIn/.test(page), 'no signing in on the install page');

// 3. The page itself, on each kind of device.
const UA = {
  ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/26.0 Mobile/15E148 Safari/604.1',
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/26.0 Safari/605.1.15',
  wechat: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 MicroMessenger/8.0.50',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36',
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0.0.0 Safari/537.36',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0'
};
function show(device, { db = {}, language = 'zh-CN', home } = {}) {
  const main = { querySelector: () => null }, root = { classList: { add() {} } };
  const window = { RIFT_WEB: true, RIFT_NEW_HOME: home, addEventListener() {} };
  if (/android|windows|wechat/.test(device)) window.onbeforeinstallprompt = null;
  const document = { createElement: () => main, documentElement: root, body: { append() {} } };
  vm.runInNewContext(page, { window, document, URLSearchParams, location: { search: '', origin: '', pathname: '/' }, localStorage: { getItem: k => db[k] ?? null, setItem() {}, removeItem() {} },
    navigator: { userAgent: UA[device], language, maxTouchPoints: device === 'ipad' ? 5 : 0 } });
  return main.innerHTML;
}
for (const device of Object.keys(UA)) {
  const zh = show(device), en = show(device, { language: 'en-US' });
  assert(zh.includes('install-step') && en.includes('install-step'), device);
  assert(!/undefined|带入/.test(zh) && !/undefined|earlier progress/.test(en), device);
  assert(!/[\u3400-\u9fff]/.test(en.replace('中文', '')), 'Chinese left in English: ' + device);
}
for (const device of ['ios', 'ipad']) assert(show(device).includes('添加到主屏幕') && !show(device).includes('data-do="get"'), device);
for (const device of ['android', 'windows']) assert(show(device).includes('data-do="get"'), device);
for (const device of ['wechat', 'firefox']) assert(show(device).includes('复制网址') && !show(device).includes('data-do="get"'), device);

// 4. Progress from the time when the game was played in the browser.
const db = { rift_bistro_v7: JSON.stringify({ boxes: [[]], bossPicked: true, gold: 1234 }) };
assert(show('ios', { db }).includes('要自己带过去') && show('ios', { db }).includes('data-do="save"'));
assert(show('android', { db }).includes('进度会自动跟过去'));
assert(show('ios', { db, language: 'en-US' }).includes('以前的进度'), 'a player with a save keeps Chinese');
assert(!show('ios', { db: { rift_bistro_v7: JSON.stringify({ boxes: [[]], bossPicked: false, dishes: [] }) } }).includes('data-do="save"'), 'an unused save is no progress');
assert(html.includes('id="btnCoverMove"') && html.includes('id="btnEnterGame"') && app.includes("$('btnCoverMove').onclick = pasteSave"));

// 5. The old address leads to the new one; progress has to be carried there on every device.
const newHome = host => { const window = {}; vm.runInNewContext(gate, { window, navigator: {}, location: { hostname: host, search: '' }, sessionStorage: { getItem: () => null, setItem() {} } }); return window.RIFT_NEW_HOME; };
const home = newHome('vinz-astudio.github.io');
assert(/^https:\/\/[\w.-]+\/$/.test(home) && newHome(new URL(home).hostname) === '' && newHome('localhost') === '');
for (const device of Object.keys(UA)) for (const language of ['zh-CN', 'en-US']) {
  const moved = show(device, { db, home, language: 'zh-CN' }), fresh = show(device, { home, language });
  assert(fresh.includes(`href="${home}"`) && !fresh.includes('data-do="get"') && !fresh.includes('install-step') && !/undefined/.test(fresh), device);
  assert(moved.includes('data-do="save"') && moved.includes('要自己带过去') && !moved.includes('自动跟过去'), device);
}
// Cloudflare sends /index.html on to /: a stored redirect cannot answer for a page.
assert(!/index\.html/.test(fs.readFileSync('sw.js', 'utf8')) && app.includes("fetch('./?newest'"));

// 6. Nothing about installing is left in the game.
assert(!html.includes('data-atab="install"') && !app.includes('beforeinstallprompt'));
assert(fs.readFileSync('sw.js', 'utf8').includes('./install.js?v='));
console.log('Install passed');
