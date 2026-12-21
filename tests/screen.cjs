// Run from the game root: node tests/screen.cjs
// Page height and insets for the measured iPhone case, normal phones and browsers.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const src = fs.readFileSync('app.js', 'utf8'), a = src.indexOf('  const screenFit ='), b = src.indexOf('  fitScreen();\n');
function run({ full = 956, inner = 956, page = 894, top = 0, bottom = 0, app = true, ua = 'iPhone', reach = true, wide = 440 }) {
  const css = {};
  const c = vm.createContext({ navigator: { userAgent: ua, standalone: app }, screen: { height: full }, innerHeight: inner, innerWidth: wide,
    getComputedStyle: () => ({ paddingTop: top + 'px', paddingBottom: bottom + 'px' }),
    document: { documentElement: { style: { setProperty: (k, v) => { css[k] = v; }, removeProperty: k => { delete css[k]; } } }, body: { appendChild() {} },
      createElement: () => ({ style: {}, remove() {}, getBoundingClientRect: () => ({ height: page }) }), elementFromPoint: () => reach ? {} : null } });
  vm.runInContext(src.slice(a, b) + 'fitScreen(); globalThis.text = screenFit.text;', c);
  return [css['--app-h'], css['--safe-top'], css['--safe-bot'], c.text].join('|');
}
assert.equal(run({}), '956px|71px|24px|屏幕 956 · 画面 956 · 版面 894 · 上 0 · 下 0 · 已补满');            // the reported phone
assert(run({ reach: false }).startsWith('|71px|0px|'));                                                  // touches do not reach: keep the short page
assert(run({ inner: 894 }).startsWith('|71px|0px|'));                                                    // strip outside the page
assert(run({ page: 956, top: 62, bottom: 34 }).startsWith('|74px|34px|'));                               // healthy full screen
assert(run({ app: false }).startsWith('|||')); assert(run({ ua: 'Android' }).startsWith('|||')); assert(run({ wide: 1000 }).startsWith('|||'));
const css = fs.readFileSync('styles.css', 'utf8');
assert.equal(css.split('height: var(--app-h, 100%)').length, 3);
console.log('Screen passed');
