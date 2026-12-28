// A phone lying on its side shows the same upright page, turned back: every box keeps its place, and real touches land.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/turn-check.cjs [outDir] [zh|en] [width] [height] [pages,fingers]      (needs Playwright with Chromium)
const { chromium } = require('playwright'), fs = require('node:fs');
const [out = '', lang = 'zh', w = '390', h = '844'] = process.argv.slice(2), W = +w, H = +h;
const SIDES = { upright: 0, left: 90, right: 270 };
let bad = 0;
const check = (name, ok, more = '') => { if (!ok) bad++; console.log((ok ? '  ok   ' : ' FAIL  ') + name + (more === '' ? '' : '  ' + more)); };
// Two phones at the same time: one for the pages, one for the fingers.
async function phone(browser, part) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, screen: { width: W, height: H }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), errors = [];
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  const wait = ms => page.waitForTimeout(ms), js = (f, a) => page.evaluate(f, a);
  let side = 'upright';
  async function turnTo(name) {
    side = name;
    const flat = name !== 'upright', size = flat ? { width: H, height: W } : { width: W, height: H };
    await cdp.send('Emulation.setDeviceMetricsOverride', { ...size, screenWidth: size.width, screenHeight: size.height, deviceScaleFactor: 1, mobile: true, screenOrientation: { type: flat ? name === 'left' ? 'landscapePrimary' : 'landscapeSecondary' : 'portraitPrimary', angle: SIDES[name] } });
    await wait(650);
  }
  // From a place on the page to the place on the glass.
  const glass = (x, y) => side === 'left' ? { x: y, y: W - x } : side === 'right' ? { x: H - y, y: x } : { x, y };
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [glass(x, y)] });
  const middle = sel => js(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel);
  const tap = async sel => { const at = await middle(sel); await touch('touchStart', ...at); await wait(40); await touch('touchEnd'); await wait(350); };
  const drag = async (x, y, dx, dy, hold = 0) => { await touch('touchStart', x, y); await wait(hold); for (let k = 1; k <= 8; k++) { await touch('touchMove', x + dx * k / 8, y + dy * k / 8); await wait(16); } await wait(60); await touch('touchEnd'); await wait(500); };
  const click = async sel => { await js(s => document.querySelector(s).click(), sel); await wait(350); };
  const shot = async name => { if (!out) return; fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(`${out}/${name}-${side}.jpg`, Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data, 'base64')); };
  const boxes = () => js(() => Object.fromEntries([...document.querySelectorAll('body *')].map((e, i) => [i + ' ' + e.tagName + '#' + e.id + '.' + e.className, e])
    .filter(([, e]) => e.offsetParent && !e.closest('svg,.toast,.ticker') && !e.getAnimations({ subtree: false }).length).map(([k, e]) => { const r = e.getBoundingClientRect(); return [k, [r.x, r.y, r.width, r.height].map(Math.round)]; })));
  async function same(name) {
    await turnTo('upright'); const a = await boxes(); await shot(name);
    for (const s of ['left', 'right']) {
      await turnTo(s); const b = await boxes(), keys = Object.keys(a).filter(k => b[k]); await shot(name);
      const off = keys.filter(k => a[k].some((v, i) => Math.abs(v - b[k][i]) > 2));
      check(`${name}, ${s}: ${keys.length} boxes in place`, keys.length > 20 && off.length <= keys.length * .01, off.slice(0, 4).map(k => `${k.slice(0, 60)} ${a[k]} -> ${b[k]}`).join(' | '));
    }
  }
  await page.addInitScript(() => { const raf = window.requestAnimationFrame.bind(window); let n = 0; window.__slow = true; window.requestAnimationFrame = f => window.__slow ? setTimeout(() => f(performance.now()), 400) : raf(f); const stop = window.cancelAnimationFrame.bind(window); window.cancelAnimationFrame = id => { clearTimeout(id); stop(id); }; });
  await page.goto('http://127.0.0.1:8765/');
  await js(l => { localStorage.clear(); localStorage.setItem('rift_lang_v1', l); localStorage.setItem('rift_boss_look_picked', '1'); }, lang);
  await page.reload(); await wait(900);
  if (part === 'pages') await same('cover'); else await turnTo('left');
  await tap('#btnEnterGame'); await wait(900);
  check('a touch enters the game', await js(() => document.getElementById('coverScreen').classList.contains('hidden')));
  await js(() => { document.getElementById('closeBossLook').click();
    const G = window.RIFT_GAME, D = G.D, s = G.state; s.gold = 90000; s.rep = 400; s.energy = 12;
    for (const id of Object.keys(D.ITEMS)) { s.vault[id] = 60; if (!s.discoveredItems.includes(id)) s.discoveredItems.push(id); }
    for (const id of Object.keys(D.EQUIP_ITEMS)) s.adv.gearInv[id] = 2;
    G.save(); G.hud(); });
  if (part === 'pages') {
    await same('diner');
    for (const [key, name] of [['#btnRest', 'upgrades'], ['#btnKitchen', 'kitchen'], ['#btnCodex', 'codex'], ['#btnFarm', 'farm'], ['#btnModeMap', 'explore']]) { await click(key); await same(name); }
    await js(() => { document.getElementById('expedition').click(); }); await wait(500);
    await js(() => { document.getElementById('btnDepartCruise')?.click(); }); await wait(2500);
    await same('cruise'); await click('#btnBag'); await same('bag');
  } else {
    await click('#btnCodex');
    const top = () => js(() => document.getElementById('codexScroll').scrollTop), reset = () => js(() => { document.getElementById('codexScroll').scrollTop = 0; });
    for (const s of ['left', 'right']) {
      await turnTo(s); await reset(); await drag(W / 2, H * .7, 0, -250); await wait(700);
      check(`${s}: a swipe up along the phone scrolls the list`, await top() > 120);
      await reset(); await drag(60, H * .5, 250, 0); await wait(300); check(`${s}: a swipe across does not`, await top() < 5);
    }
    // A fight: the ring keeps running on its side and the big key takes every touch.
    await js(() => { window.__slow = false; }); await click('#btnModeMap');
    for (const s of ['left', 'right']) {
      await turnTo(s); await click('#raidGo'); await wait(3900);   // after the countdown
      await js(() => { window.__hits = 0; document.getElementById('triggerPad').addEventListener('pointerdown', e => { const r = e.currentTarget.getBoundingClientRect(); if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) window.__hits++; }, true); });
      const spin = () => js(() => document.getElementById('captureRing').innerHTML), before = await spin();
      for (let k = 0; k < 3; k++) await tap('#triggerPad');
      check(`${s}: the fight runs and takes 3 touches`, await spin() !== before && await js(() => window.__hits) === 3); await shot('fight');
      await js(() => __RIFT_TEST__.adventure().flee?.()); await page.reload(); await wait(700); await tap('#btnEnterGame'); await wait(600); await js(() => { window.__slow = false; }); await click('#btnModeMap');
    }
    // Looking around and carrying: the same finger does the same thing on every side.
    await turnTo('upright'); await js(() => { document.getElementById('expedition').click(); }); await wait(300);
    await js(() => { document.getElementById('btnDepartCruise')?.click(); }); await wait(1500);
    await click('#mainScanPad'); await wait(2500); await shot('scan');
    const pans = {}, moved = {};
    for (const s of Object.keys(SIDES)) { await turnTo(s); await js(() => { const p = window.__RIFT_AR3D__.ar3d.pan; p.yaw = p.pitch = 0; }); await drag(60, 460, 110, -55); pans[s] = await js(() => { const p = window.__RIFT_AR3D__.ar3d.pan; return [p.yaw, p.pitch].map(v => Math.round(v)); }); }
    check('looking around by finger', pans.upright.every(Boolean) && String(pans.left) === String(pans.upright) && String(pans.right) === String(pans.upright), JSON.stringify(pans));
    for (const s of Object.keys(SIDES)) {
      await turnTo(s);
      await js(() => { const { state, D } = window.RIFT_GAME; state.boxes[0] = [{ uid: 1, id: 'neon_eel', count: 1, x: 0, y: 0, shape: D.normalizeShape(D.ITEMS.neon_eel.shape) }]; });
      await click('#btnBag'); if (!await js(() => document.getElementById('btnBag').classList.contains('open'))) await click('#btnBag');
      const c = await js(() => { const r = document.getElementById('bagGrid').getBoundingClientRect(), { state } = window.RIFT_GAME, [dx, dy] = state.boxes[0][0].shape[0], size = r.height / 9; return { x: r.x + (dx + .5) * size, y: r.y + (dy + .5) * size, size }; });
      await drag(c.x, c.y, c.size * 3, c.size * 2, 700);
      moved[s] = await js(() => window.RIFT_GAME.state.boxes[0].map(i => [i.x, i.y]).join()); await click('#btnBag');
    }
    check('carrying an item in the bag', moved.upright !== '0,0' && moved.left === moved.upright && moved.right === moved.upright, JSON.stringify(moved));
  }
  check(part + ': no page errors', !errors.length, errors.join(' | '));
}
(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  await Promise.all((process.argv[6] || 'pages,fingers').split(',').map(part => phone(browser, part)));
  await browser.close(); console.log(bad ? bad + ' failed' : 'Turn check passed'); process.exit(bad ? 1 : 0);
})();
