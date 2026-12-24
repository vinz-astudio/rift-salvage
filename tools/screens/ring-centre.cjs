// Is what stands in the middle of a ring really in the middle? Measures the painted pixels, not the boxes: a full-width "！" or an arrow
// on one side moves a word off centre although its box is centred.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/ring-centre.cjs <outDir> [zh|en] [320x568,390x844,...] [fights, such as boss1-0,event,fish] [folder with fonts]      (needs Playwright with Chromium)
// The folder may hold zh.ttf and latin.ttf, to look at the game with letters closer to an iPhone's.
// Prints every piece more than 1.5 px off to the side, every middle more than 4 % of the ring too high or low, and everything that leaves the plate.
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path');
const [out = '/tmp/ring-centre', lang = 'zh', sizes = '320x568,390x844,430x932', only = '', fonts = ''] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const HOOK = `window.__UI = { get t() { return activeTarget; }, set combo(v) { capCombo = v; }, set hits(v) { capHits = v; }, rush: r => tickRush(activeTarget, r), paintScore, paintRing, beginRush, rushPress, showIntro, startCapture, startChest, setMainMode, threats };\n`;
const rows = [], errors = [];
let shots = 0;

async function open(browser, size) {
  const [width, height] = size.split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN', permissions: ['camera'] });
  const page = await ctx.newPage(); page.setDefaultTimeout(10000);
  page.on('pageerror', e => errors.push(size + ': ' + e.message)); page.on('dialog', d => d.accept());
  await page.route('**/app.js*', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('  window.__RIFT_TEST__ = ', '  ' + HOOK + '  window.__RIFT_TEST__ = ') }); });
  if (fonts) await page.route('**/check-font/*', r => r.fulfill({ body: fs.readFileSync(path.join(fonts, path.basename(new URL(r.request().url()).pathname))), contentType: 'font/ttf' }));
  // The clock of the ring stands almost still, so nothing changes between two pictures.
  await page.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 1e8); window.cancelAnimationFrame = clearTimeout; });
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(l => { localStorage.clear(); localStorage.setItem('rift_lang_v1', l); localStorage.setItem('rift_boss_look_picked', '1'); }, lang);
  await page.reload(); await page.waitForTimeout(700);
  await page.addStyleTag({ content: '*,*::before,*::after{animation:none!important;transition:none!important}'
    + (fonts ? '@font-face{font-family:CheckLatin;src:url(/check-font/latin.ttf)}@font-face{font-family:CheckZh;src:url(/check-font/zh.ttf)}body,button{font-family:CheckLatin,CheckZh,sans-serif!important}' : '')
    // Only the measured piece is left, white on black.
    + 'html.ink,html.ink body{background:#000!important}html.ink *,html.ink *::before,html.ink *::after{visibility:hidden!important}html.ink .ink-on,html.ink .ink-on *{visibility:visible!important;color:#fff!important;background-color:transparent!important;border-color:#fff!important;box-shadow:none!important;text-shadow:none!important;opacity:1!important}' });
  await page.evaluate(async on => {
    document.getElementById('btnEnterGame').click(); await new Promise(r => setTimeout(r, 900)); document.getElementById('closeBossLook')?.click();
    if (on) await Promise.all(['CheckLatin', 'CheckZh'].map(f => document.fonts.load('900 20px ' + f, '破a')));
    const D = RIFT_DATA, s = RIFT_GAME.state; Object.assign(D.RING, { ready: 0, rush: 0 });
    for (const id of Object.keys(D.ITEMS)) s.vault[id] = 99;
    s.exploreLv = 3; s.adv.sta = 100; s.energy = 12;
    for (const b of RIFT_ADVENTURE.BOSSES) for (const g of [0, 1, 2, 3]) s.bestTimes[RIFT_ADVENTURE.bossKey(b.key, g)] = 112.3;
  }, !!fonts);
  return { ctx, page };
}

async function measure(page, name) {
  shots++;
  await page.evaluate(() => document.getAnimations().forEach(a => a.cancel()));      // the shake of a hit
  await page.screenshot({ path: `${out}/${name}.png`, clip: await page.evaluate(() => { const r = document.getElementById('captureRing').getBoundingClientRect(); return { x: Math.max(0, r.x - 12), y: Math.max(0, r.y - 12), width: Math.min(innerWidth, r.width + 24), height: r.height + 24 }; }) });
  const ring = await page.evaluate(() => { const r = document.getElementById('captureRing').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width }; });
  const intro = await page.evaluate(() => !document.getElementById('ringIntro').hidden);
  const pieces = intro ? ['.ring-intro b', '.ring-intro small', '.ring-intro'] : ['#enemyLife', '.combo-main', '.combo-main > span', '.combo-lr', '.combo-sub', '.arena-meter', '.calm .ring-center > *', '.cap-progress b'];
  for (const sel of pieces) {
    const text = await page.evaluate(sel => { const el = document.querySelector('#captureRing ' + sel) || document.querySelector(sel); if (!el || !el.getBoundingClientRect().width) return null; el.classList.add('ink-on'); document.documentElement.classList.add('ink'); return el.textContent.trim().replace(/\s+/g, ' ') || 'picture'; }, sel);
    if (text === null) continue;
    const png = await page.screenshot({ clip: { x: ring.x, y: ring.y, width: ring.w, height: ring.w } });
    const box = await page.evaluate(async src => {
      document.documentElement.classList.remove('ink'); document.querySelector('.ink-on').classList.remove('ink-on');
      const img = new Image(); img.src = src; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data, m = c.width / 2; let l = 1e9, r = -1, t = 1e9, b = -1, far = 0;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const i = (y * c.width + x) * 4; if (d[i] + d[i + 1] + d[i + 2] < 300) continue; l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); far = Math.max(far, Math.hypot(x + .5 - m, y + .5 - m)); }
      return { dx: (l + r) / 2 - m, dy: (t + b) / 2 - m, far: far / m * 180, s: c.width };
    }, 'data:image/png;base64,' + png.toString('base64'));
    const px = ring.w / box.s, dx = +(box.dx * px).toFixed(1), dy = +(box.dy / box.s * 100).toFixed(1), whole = /^(\.ring-intro|\.arena-meter)$/.test(sel), plate = /calm|cap-pro/.test(sel) ? 114 : 93.5;
    const bad = [Math.abs(dx) > 1.5 && 'SIDE', whole && Math.abs(dy) > 4 && 'HEIGHT', box.far > plate && 'LEAVES'].filter(Boolean);
    rows.push({ name, sel, text, dx, dy, far: Math.round(box.far), bad });
  }
}

const FIGHTS = {};
for (const boss of [0, 1, 2, 3, 4]) for (const grade of [0, 1, 2, 3]) FIGHTS[`boss${boss + 1}-${grade}`] = page => page.evaluate(([boss, grade]) => {
  document.getElementById('btnModeMap').click(); RIFT_GAME.state.adv.raidGrade = grade; document.querySelector(`[data-raid="${boss}"]`).click(); document.getElementById('raidGo').click();
}, [boss, grade]);
FIGHTS.practice = page => page.evaluate(() => { document.getElementById('btnModeMap').click(); document.querySelector('[data-raid="0"]').click(); document.getElementById('raidTry').click(); });
FIGHTS.event = page => page.evaluate(() => { document.getElementById('btnModeMap').click(); const E = RIFT_EVENTS, s = RIFT_GAME.state, ev = E.eventOf(E.weekOf(Date.now())), run = E.setUp(ev, E.thirdOf(s, ev), E.kitOf(s, ev)); RIFT_GAME.frenzy({ ...run, title: ev.boss.name, again: null }, () => {}); });
for (const kind of ['duel', 'search', 'pickLock', 'gather', 'fish']) FIGHTS[kind] = async page => { await page.evaluate(kind => { document.getElementById('btnModeMap').click(); RIFT_GAME.state.adv.route = { events: [kind, 'fish'], index: 0, foe: 1 }; document.getElementById('expedition').click(); }, kind); await page.waitForTimeout(150); await page.evaluate(() => { const k = document.getElementById('advKey0'); k.disabled = false; k.click(); }); };
FIGHTS.cruise = page => page.evaluate(() => { RIFT_GAME.state.cruiseActive = true; __UI.setMainMode('ar'); const A = RIFT_ADVENTURE, ring = A.ringFor(A.FOES[0], 3); __UI.startCapture({ enemy: __UI.threats[0], tInfo: ring, battle: A.battle(ring.hp, []), arena: true }); });
FIGHTS.chest = page => page.evaluate(() => { RIFT_GAME.state.cruiseActive = true; __UI.setMainMode('ar'); __UI.startChest(5, RIFT_DATA.TIERS[5]); });
for (const n of [0, 1, 2]) FIGHTS['catch' + n] = page => page.evaluate(n => {
  RIFT_GAME.state.cruiseActive = true; __UI.setMainMode('ar'); const I = RIFT_DATA.ITEMS, ids = Object.keys(I), id = [ids.find(k => I[k].shape.length === 1), ids.find(k => I[k].tier === 5), ids.sort((a, b) => I[b].shape.length - I[a].shape.length)[0]][n], def = I[id];
  __UI.startCapture({ isMerchant: false, level: 5, itemId: id, tier: def.tier, def, tInfo: RIFT_DATA.TIERS[def.tier] });
}, n);

async function run(browser, size, name) {
  const { ctx, page } = await open(browser, size), id = s => `${lang}-${size}-${name}-${s}`, js = (f, a) => page.evaluate(f, a);
  try {
    await FIGHTS[name](page); await page.waitForTimeout(200);
    if (!await js(() => !!document.getElementById('captureRing'))) throw new Error('no ring');
    const arena = await js(() => !!__UI.t.arena), full = /^(boss1-0|event|duel|cruise)$/.test(name);
    // Countdown.
    for (const n of [3, 2, 1]) { await js(n => { document.getElementById('captureRing').classList.add('waiting'); __UI.showIntro(n, __UI.t.boss?.tip || window._t?.('准备') || '准备'); }, n); await measure(page, id('count' + n)); if (!full && n === 3) break; }
    await js(() => { document.getElementById('captureRing').classList.remove('waiting'); __UI.showIntro(''); });
    if (arena) {
      const states = [[0, 0, 0], [1, 1, 0], [3, 1, 2], [9, 9, 10], [12, 47, 8], [123, 105, 118]];
      for (const zone of ['left', 'right', 'purple']) for (const [combo, l, r] of full ? states : states.slice(0, 1).concat(states.slice(-1))) {
        await js(([zone, combo, l, r]) => { const t = __UI.t, b = t.battle; t.arcZone = zone; __UI.combo = combo; b.comboL = l; b.comboR = r; if (t.boss?.endless) b.total = combo * 12345; __UI.paintScore(); }, [zone, combo, l, r]);
        await measure(page, id(`${zone}-${combo}`));
      }
    } else for (const hits of [0, 1]) { await js(h => { __UI.hits = h; __UI.paintScore(); }, hits); await measure(page, id('hits' + hits)); }
    // Rapid taps: the opening words and the count, for a break and for a win.
    for (const finish of arena ? [false, true] : [true]) {
      await js(finish => { RIFT_DATA.RING.rush = 800; __UI.t.rush = null; __UI.beginRush(__UI.t, finish); }, finish); await measure(page, id(finish ? 'won-ready' : 'break-ready'));
      await js(() => __UI.rush(250)); await js(() => __UI.rush(250)); await js(() => __UI.rush(250)); await js(() => __UI.rush(250));
      for (const taps of [0, 8, 128]) { await js(n => { const t = __UI.t; t.rush.taps = Math.max(0, n - 1); if (n) { t.battle && (t.battle.hp = Math.max(9, t.battle.hp)); __UI.rushPress(t); } }, taps); await measure(page, id(`${finish ? 'won' : 'break'}-taps${taps}`)); }
    }
  } catch (e) { errors.push(`${size} ${name}: ${e.message.split('\n')[0]}`); await page.screenshot({ path: `${out}/${id('STOP')}.png` }).catch(() => {}); }
  await ctx.close();
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const queue = sizes.split(',').flatMap(s => Object.keys(FIGHTS).filter(f => !only || only.split(',').includes(f)).map(f => [s, f]));
  await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) await run(browser, ...queue.shift()); }));
  await browser.close();
  fs.writeFileSync(`${out}/${lang}-ring.json`, JSON.stringify(rows, null, 1));
  const bad = rows.filter(r => r.bad.length);
  for (const r of bad) console.log(`${r.bad.join('+')}  ${r.name}  ${r.sel}  "${r.text}"  side ${r.dx} px, height ${r.dy} %, reach ${r.far}`);
  errors.forEach(e => console.log('ERROR ' + e));
  console.log(`${shots} middles, ${rows.length} pieces, ${bad.length} findings, ${errors.length} errors (${lang})`);
  process.exitCode = errors.length || bad.length ? 1 : 0;
})();
