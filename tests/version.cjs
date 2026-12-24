// Run from the game root: node tests/version.cjs
// The version line: the running version comes from the script's own address, the newest one from the page online.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const html = read('index.html'), app = read('app.js'), sw = read('sw.js');

// 1. One release number everywhere, and a line on the cover and in the settings.
const numbers = new Set([...(html + sw).matchAll(/\?v=([\d.]+)/g)].map(m => m[1]));
assert.equal(numbers.size, 1, 'index.html and sw.js name one version: ' + [...numbers]);
const [now] = numbers;
assert(sw.includes(`'rift-bistro-v${now}'`) && html.includes(`v${now}</title>`));
assert.equal(html.split('class="version-line"').length - 1, 2);

// 2. What the line says.
const code = app.slice(app.indexOf('  const VERSION = '), app.indexOf('  paintVersion(); askVersion();'));
async function line(running, answer) {
  let asked, saved = 0, loaded = 0;
  const key = {}, el = { innerHTML: '', classList: { toggle() {} }, querySelector: () => /<button/.test(el.innerHTML) ? key : null };
  const c = vm.createContext({
    document: { currentScript: { src: `https://x.test/app.js?v=${running}` }, querySelectorAll: () => [el] }, leaving: false,
    saveState() { saved++; }, location: { reload() { loaded++; } }, _t: (s, ...v) => typeof s === 'string' ? s : s.reduce((a, p, i) => a + v[i - 1] + p),
    fetch: async (url, how) => { asked = [url, how.cache]; if (!answer) throw new Error('offline'); return { text: async () => answer }; }
  });
  vm.runInContext(code + ';globalThis.ask = askVersion;', c);
  await c.ask();
  return { text: el.innerHTML, asked, press() { key.onclick(); return [saved, loaded]; } };
}
const online = v => html.replaceAll(`?v=${now}`, `?v=${v}`);
(async () => {
  const same = await line(now, html);
  assert(same.text.includes(`v${now} · 已是最新版`) && !same.text.includes('<button'));
  assert(same.asked[0].includes('?newest') && same.asked[1] === 'no-store' && sw.includes("searchParams.has('newest')"), 'the answer never comes from a cache');
  const old = await line('13.9', online('13.10'));
  assert(old.text.includes('v13.9 · 有新版 v13.10'), '13.10 is newer than 13.9');
  assert.deepEqual(old.press(), [1, 1], 'updating saves first, then loads the page again');
  assert((await line('13.10', online('13.9'))).text.includes('已是最新版'), 'an older page still on its way out is no update');
  assert((await line(now, null)).text.includes('data-version="ask"'), 'offline: never says it is the newest');
  console.log('Version passed');
})();
