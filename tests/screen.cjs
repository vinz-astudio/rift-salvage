// Run from the game root: node tests/screen.cjs
// Page height and insets for the measured iPhone case, normal phones and browsers.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const src = fs.readFileSync('app.js', 'utf8').replace(/\r\n/g, '\n'), a = src.indexOf('  const screenFit ='), b = src.indexOf('  fitScreen();\n');
function run({ full = 956, inner = 956, page = 894, top = 0, bottom = 0, app = true, ua = 'iPhone', wide = 440, off = false, typing = false }) {
  const css = {}, cls = {};
  const c = vm.createContext({ window: {}, navigator: { userAgent: ua, standalone: app }, screen: { height: full }, innerHeight: inner, innerWidth: wide, localStorage: { getItem: () => off ? 'off' : null },
    getComputedStyle: () => ({ paddingTop: top + 'px', paddingBottom: bottom + 'px' }),
    document: { title: 'x · PWA v1', activeElement: typing ? { tagName: 'INPUT', type: 'number' } : null, documentElement: { classList: { toggle: (k, v) => { cls[k] = v; } }, style: { setProperty: (k, v) => { css[k] = v; }, removeProperty: k => { delete css[k]; } } }, body: { appendChild() {} },
      createElement: () => ({ style: {}, remove() {}, getBoundingClientRect: () => ({ height: page }) }) } });
  vm.runInContext(src.split('\n')[0] + '\n' + src.slice(a, b) + 'fitScreen(); globalThis.text = screenFit.text;', c);
  return [css['--app-h'], css['--safe-top'], css['--safe-bot'], !!cls.fill, c.text].join('|');
}
assert.equal(run({}), '956px|71px|24px|true|PWA v1 · 屏幕 956 · 画面 956 · 版面 894 · 上 0 · 下 0 · 补满开启');   // the reported phone
assert(run({ inner: 894 }).startsWith('956px|71px|24px|true|'));                                       // same phone, late or early sizes
assert(run({ off: true }).startsWith('|71px|0px|false|'));                                             // switched off in settings
assert(run({ page: 956, top: 62, bottom: 34 }).startsWith('956px|74px|34px|true|'));                       // healthy full screen
assert(run({ page: 956 }).startsWith('956px|71px|24px|true|')); // full probe, clipped game
assert(run({ typing: true, page: 600 }).startsWith('|||false|'));                                      // keyboard open: leave the layout alone
for (const other of [{ app: false }, { ua: 'Android' }, { wide: 1000 }]) assert(run(other).startsWith('|||false|'));
const css = fs.readFileSync('styles.css', 'utf8');
assert.equal(css.split('height: var(--app-h, 100%)').length, 4);                                            // the page, the game, the layer behind a result card
assert(/html\.fill body, html\.fill \.app \{ position: absolute;/.test(css) && css.indexOf('html.fill body') > css.indexOf('html, body {'));
assert(css.indexOf('html.fill body, html.fill .app') < css.length);
// A phone on its side turns the page back. Upright phones, open keyboards, tablets and computers do not.
const from = src.indexOf('  function phoneTurn()'), side = src.slice(from, src.indexOf('  // The browser reports fingers', from));
const turned = ({ w, h, angle, old = true, touch = true, sw = 390, sh = 844 }) => { const window = { matchMedia: () => ({ matches: touch }), orientation: old ? angle : undefined };
  return vm.runInNewContext(side + 'phoneTurn()', { window, screen: { width: sw, height: sh, orientation: old ? undefined : { angle } }, innerWidth: w, innerHeight: h }); };
assert.deepEqual([90, -90].map(angle => turned({ w: 844, h: 390, angle })), [90, -90]);
assert.deepEqual([90, 270].map(angle => turned({ w: 844, h: 390, angle, old: false })), [90, -90]);
assert.equal(turned({ w: 390, h: 844, angle: 0 }), 0);
assert.equal(turned({ w: 390, h: 330, angle: 0 }), 0, 'keyboard open');
assert.equal(turned({ w: 390, h: 844, angle: 90 }), 0, 'the angle came before the size');
assert.equal(turned({ w: 1180, h: 820, angle: 90, sw: 820, sh: 1180 }), 0, 'tablet');
assert.equal(turned({ w: 900, h: 400, angle: 90, touch: false, sw: 1366, sh: 768 }), 0, 'computer');
const plain = css.replace(/\/\*[^]*?\*\//g, '').split('\n').filter(l => !/^html\.turned|^  --vw:/.test(l)).join('\n');
assert.deepEqual(plain.match(/[^\s:(,]*\d(dvh|vh|vw)\b/g), null, 'sizes use var(--vw), var(--vh) or var(--dvh), or a turned phone gets them wrong');
console.log('Screen passed');
