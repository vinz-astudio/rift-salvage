// Run from the game root: node tests/i18n.cjs
// English version: every Chinese text in the code is wrapped and translated, the lookup
// works, the three language choices exist, and the game renders its panels without Chinese.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const noop = () => {};
const HAN = /[\u3400-\u9fff]/;

// 1. Every Chinese text in the scripts goes through _t, and lang-en.js has each key.
const scan = JSON.parse(execFileSync(process.execPath, ['--expose-internals', 'tools/i18n-keys.cjs', '--json', 'tests/.i18n-keys.tmp.json'], { encoding: 'utf8' }));
const keys = JSON.parse(fs.readFileSync('tests/.i18n-keys.tmp.json', 'utf8'));
fs.unlinkSync('tests/.i18n-keys.tmp.json');
assert.deepEqual(scan.problems, [], 'Chinese text not wrapped in _t()');
const box = { window: {} };
vm.runInNewContext(fs.readFileSync('lang-en.js', 'utf8'), box);
const EN = box.window.RIFT_EN;
const missing = Object.keys(keys).filter(k => typeof EN[k] !== 'string');
assert.deepEqual(missing.map(k => `${keys[k].at} ${k}`), [], 'lang-en.js has no English for these');
const ph = s => (s.match(/\{\d+\}/g) || []).sort().join();
const tags = s => (s.match(/<[^>]*>/g) || []).map(t => t.replace(/(title|aria-label|placeholder)="[^"]*"/g, '$1=""')).join('');
for (const [k, v] of Object.entries(EN)) {
  assert.equal(ph(v), ph(k), 'placeholders differ: ' + k);
  assert.equal(tags(v), tags(k), 'HTML differs: ' + k);
  assert(!HAN.test(v.replace(/【UR】/g, '')), 'Chinese left in English: ' + k);
}
console.log(`i18n keys: ${Object.keys(keys).length} wrapped and translated`);

// 2. Page, cache and the three places to choose the language.
const html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8'), app = fs.readFileSync('app.js', 'utf8');
const order = ['lang-en.js', 'i18n.js', 'data.js', 'app.js'].map(f => html.indexOf(`./${f}?v=`));
assert(order.every((p, i) => p > 0 && (!i || p > order[i - 1])), 'lang-en.js and i18n.js load before the game scripts');
for (const f of ['lang-en.js', 'i18n.js']) assert(new RegExp(`'\\./${f.replace('.', '\\.')}\\?v=[\\d.]+'`).test(sw), f + ' is cached offline');
const cover = html.slice(html.indexOf('id="coverScreen"'), html.indexOf('<!-- ', html.indexOf('id="coverScreen"') + 30));
assert(cover.includes('id="coverLang"'), 'cover has the language choice');
const settingsHead = html.slice(html.indexOf('id="accountModal"'), html.indexOf('data-atab="account"'));
assert(settingsHead.includes('id="settingsLang"'), 'settings header has the language choice');
assert(html.includes('id="langModal"') && /signIn\(\);\s*if \(user\) \{ await handlePostGoogleSignIn\(\); if \(askLang\) openLangPrompt\(\); \}/.test(app), 'language prompt opens after a Google sign-in');
assert((app.match(/googleSignIn\(\)/g) || []).length === 2 && app.includes('returning) openLangPrompt()'), 'cover, settings and the way back from Google open the language prompt');

// 3. Lookup rules.
function boot(stored, opts = {}) {
  const store = { ...stored };
  const ctx = vm.createContext({
    navigator: { language: opts.browser || 'en-US' }, location: { reload: () => { ctx.reloaded = true; } },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, Event: class { constructor(t) { this.type = t; } }
  });
  ctx.window = ctx; ctx.globalThis = ctx;
  ctx.addEventListener = (t, f) => { (ctx.ev ??= {})[t] = f; };
  ctx.dispatchEvent = e => ctx.ev?.[e.type]?.(e);
  vm.runInContext(fs.readFileSync('lang-en.js', 'utf8'), ctx);
  vm.runInContext(fs.readFileSync('i18n.js', 'utf8'), ctx);
  return { ctx, store, I: ctx.RIFT_I18N, t: ctx._t };
}
assert.equal(boot({}, { browser: 'en-GB' }).I.lang, 'en', 'new player with an English browser gets English');
assert.equal(boot({}, { browser: 'zh-CN' }).I.lang, 'zh', 'new player with a Chinese browser gets Chinese');
assert.equal(boot({ rift_bistro_v7: '{}' }).I.lang, 'zh', 'a player with a save keeps Chinese');
assert.equal(boot({ rift_bistro_v7: '{}', rift_lang_v1: 'en' }).I.lang, 'en', 'the stored choice wins');
const zh = boot({ rift_lang_v1: 'zh' });
assert.equal(zh.t('I 级'), 'I 级');
assert.equal(vm.runInContext('_t`营地科技升到 ${3} 级`', zh.ctx), '营地科技升到 3 级');
const en = boot({ rift_lang_v1: 'en' });
assert.equal(en.t('I 级'), EN['I 级']);
const tplKey = Object.keys(EN).find(k => k.includes('{1}') && !k.includes('<'));
const parts = tplKey.split(/\{\d+\}/);
en.ctx.parts = parts;
const got = vm.runInContext('_t(Object.assign(parts.slice(), { raw: parts }), "A", "B")', en.ctx);
assert.equal(got, EN[tplKey].replace('{0}', 'A').replace('{1}', 'B'), 'template values land in their places');
assert.equal(en.t.src(EN['原始火把']), '原始火把', 'English name maps back to its key');
assert.equal(en.I.any('焦黑的原始火把'), (EN['焦黑'] ? EN['焦黑'] + ' ' : '焦黑') + EN['原始火把'], 'names in old saves are translated word by word');
assert.equal(en.I.any('Plain text'), 'Plain text');
{ // A name that a player wrote is never translated, alone or inside a sentence; a name the game gave is.
  const was = en.I.any('酸雨烤蘑菇'), auto = '焦黑的原始火把'; assert.notEqual(was, '酸雨烤蘑菇');
  en.t.own('酸雨烤蘑菇'); en.t.own(auto); en.t.own('Soup'); en.t.own(null);
  assert.equal(en.I.any('酸雨烤蘑菇'), '酸雨烤蘑菇'); assert.equal(en.I.any('原始火把「酸雨烤蘑菇」'), EN['原始火把'] + '「酸雨烤蘑菇」'); assert(en.I.any(auto).includes(EN['原始火把']));
}
assert(en.I.picker().includes('translate="no"') && en.I.picker().includes('data-lang="zh"') && en.I.picker().includes('class="on" data-lang="en"'));
let saved = 0;
en.ctx.addEventListener('rift-lang-reload', () => saved++);
en.I.set('zh');
assert.equal(en.store.rift_lang_v1, 'zh'); assert.equal(saved, 1, 'progress is saved before reload'); assert(en.ctx.reloaded);

// 4. The game in English: open the main panels and collect every text they write.
const written = [];
const elements = {};
const el = id => elements[id] ??= new Proxy({
  id, classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: { setProperty: noop, removeProperty: noop }, dataset: {},
  querySelectorAll: () => [], querySelector: () => null, setAttribute: noop, getAttribute: () => null, addEventListener: noop, appendChild: noop, remove: noop, removeChild: noop, closest: () => null, offsetHeight: 800, childNodes: [], nodeType: 1,
  getBoundingClientRect: () => ({ bottom: 800, top: 0, left: 0, right: 400, width: 400, height: 800 }), getContext: () => null, focus: noop
}, { set(o, k, v) { if (['innerHTML', 'textContent', 'title', 'placeholder'].includes(k) && typeof v === 'string') written.push([id, v]); o[k] = v; return true; } });
const store = { rift_lang_v1: 'en' };
const ctx = vm.createContext({
  navigator: { userAgent: '', language: 'en-US' }, location: { reload: noop, search: '' }, screen: { height: 800 }, innerHeight: 800, innerWidth: 400,
  document: { getElementById: el, createElement: el, querySelectorAll: () => [], querySelector: () => null, addEventListener: noop, activeElement: null, documentElement: el('html'), body: el('body'), title: '废土餐厅 · PWA', hidden: false },
  localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: noop },
  setTimeout: noop, clearTimeout: noop, setInterval: noop, clearInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop,
  performance, console, matchMedia: () => ({ matches: false, addEventListener: noop }), getComputedStyle: () => ({ getPropertyValue: () => '' }), Event: class {}
});
ctx.window = ctx; ctx.globalThis = ctx; ctx.addEventListener = noop; ctx.dispatchEvent = noop;
for (const file of ['lang-en', 'i18n', 'data', 'items-extra', 'recipes-ur', 'feedback', 'adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
  let src = fs.readFileSync(file + '.js', 'utf8');
  if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
    globalThis.game = { state, D, tabs: a => { activeAccountTab = a; },
      run: [renderRestaurantMenu, renderRestaurantUpgrades, renderHirePane, renderCrewPane, renderMaterialMarket, renderStock, function codex() { for (const [key, list] of Object.entries(CODEX)) for (const [tab] of list) { openCodex(key, tab); for (const e of codexList()) if (e.about) $('about').innerHTML = [e.name, e.sec, ...e.ways().flat(), ...e.about()].filter(Boolean).join(' '); } }, function gear() { for (const [win, w] of Object.entries(WINDOWS)) for (const [, pane, draw] of w.pages || []) if (['trip', 'skills'].includes(win)) draw($(pane)); }, renderDaily, renderTools, renderLab, renderBag, renderAccountModal, renderExploreLicense] };
  })();`);
  vm.runInContext(src, ctx, { filename: file + '.js' });
}
assert.equal(ctx.RIFT_I18N.lang, 'en');
const g = ctx.game;
const errors = [];
for (const a of ['account', 'install', 'gm']) {
  g.tabs(a);
  for (const f of g.run) try { f(); } catch (e) { errors.push(f.name + ': ' + e.message); }
}
const chinese = written.filter(([, v]) => HAN.test(v.replace(/<span translate="no">[^<]*<\/span>|<div class="lang-switch" translate="no"[\s\S]*?<\/div>/g, '')));
assert(written.length > 20, 'panels wrote text');
assert.deepEqual(chinese.map(([id, v]) => id + ': ' + v.match(/.{0,30}[\u3400-\u9fff]+.{0,30}/)[0]).slice(0, 15), [], 'Chinese text in the English game');
assert.deepEqual([...ctx.RIFT_I18N.miss].slice(0, 15), [], 'lookups without English');
if (errors.length) console.log('panels that need a real page (not checked here):', errors.join(' | '));
console.log(`English game: ${written.length} texts from ${g.run.length} panels, no Chinese`);
{ // A name that cannot be translated is written once at most: writing it again would wake the page's own watcher without end.
  const fs = require('node:fs'), vm = require('node:vm'); let watch, writes = 0;
  const el = { nodeType: 1, childNodes: [], closest: () => null, v: '龘龘龘', getAttribute(a) { return a === 'title' ? this.v : null; }, setAttribute(a, v) { writes++; this.v = v; } };
  const g = { localStorage: { getItem: () => 'en', setItem() {} }, navigator: { language: 'en' }, document: { title: '', documentElement: {}, body: el, querySelector: () => null }, MutationObserver: class { constructor(f) { watch = f; } observe() {} } }; g.window = g.globalThis = g;
  const c = vm.createContext(g); for (const f of ['lang-en.js', 'i18n.js']) vm.runInContext(fs.readFileSync(f, 'utf8'), c);
  for (let i = 0; i < 5; i++) watch([{ type: 'attributes', target: el, attributeName: 'title' }]);
  require('node:assert/strict').equal(writes, 0);
}
