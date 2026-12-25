// Plays the first steps as a new player would: presses whatever the ring points at, claims every reward, and reports each hint.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/guide-check.cjs <outDir> [zh|en] [390x844] [sets to play, e.g. 0123: opening, diner, expedition, factory]
// Some things are helped along, so it ends in a few minutes: ring fights are won at once, gold for the upgrade and the bigger floor is given,
// crops ripen in seconds, and what the swap order asks for is given.
const { chromium } = require('playwright'), fs = require('node:fs');
const [out = '/tmp/guide', lang = 'zh', size = '390x844', from = '0123'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'zh-CN', permissions: ['camera'] }), p = await c.newPage(), errors = [];
  p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(8000);
  await p.route('**/app.js*', async r => { const res = await r.fetch(), body = await res.text(); r.fulfill({ response: res, body: body.replace('  window.__RIFT_TEST__ = ', '  window.__WIN = () => { if (!activeTarget || activeTarget.intro > 0) return; if (activeTarget?.battle) { activeTarget.battle.hp = 1; } capAngle = capTargetDeg; pressCapture(false); };\n  window.__RIFT_TEST__ = ') }); });
  await p.goto('http://127.0.0.1:8765/'); await p.evaluate(l => { localStorage.clear(); localStorage.setItem('rift_lang_v1', l); }, lang); await p.reload(); await p.waitForTimeout(900);
  let no = 0, last = '', same = 0; const shot = k => p.screenshot({ path: `${out}/${lang}-${String(++no).padStart(2, '0')}-${k}.jpg`, type: 'jpeg', quality: 80 });
  await p.click('#btnEnterGame'); await p.waitForTimeout(900); await p.click('#confirmBossLook'); await p.waitForTimeout(700);
  const KEYS = ['btnModeRest', 'btnModeRest', 'btnModeMap', 'btnFarm'], sets = [...from].map(Number);
  if (sets[0]) { await p.evaluate(() => { const s = RIFT_GAME.state; s.guide.at[0] = 5; s.gold = 700; s.vault.blue_corn = 12; s.adv.gearInv.iron_shovel = 1; document.getElementById('guideModal').classList.remove('open'); }); }
  let set = sets.shift(); await p.evaluate(k => document.getElementById(k).click(), KEYS[set]);
  const t0 = Date.now(), G = f => p.evaluate(f);
  for (let i = 0; i < 1400 && Date.now() - t0 < 400000; i++) {
    const s = await G(() => { const g = RIFT_GAME.state.guide, r = document.getElementById('guideRing'), q = r.getBoundingClientRect(), bar = document.getElementById('guideBar');
      const T = RIFT_GUIDE._test, ch = T.here(); for (const p of RIFT_GAME.state.farm || []) if (p.end > Date.now() + 5000 && !p.auto && g.at[3] !== 5) p.end = Date.now() + 3000;
      return { at: ch < 0 ? '-' : T.SETS[ch][g.at[ch]].id, sets: g.at, done: g.done, card: document.getElementById('guideModal').classList.contains('open'), ok: bar.classList.contains('ok') && !bar.hidden, bar: bar.hidden ? '' : bar.innerText.replace(/\s+/g, ' '), ring: r.hidden ? null : [q.x + q.width / 2, q.y + q.height / 2], fight: RIFT_GAME.fighting, aim: RIFT_GUIDE._test.aim, gold: RIFT_GAME.state.gold }; });
    if (!s.card && s.sets[set] >= [5, 9, 7, 7][set] && !(set === 0 && !sets.length && s.fight)) {
      if (!sets.length) break;
      set = sets.shift(); console.log('--- set ' + set); await G(() => { if (RIFT_GAME.editMode) document.getElementById('btnBuildDone').click(); if (RIFT_GAME.window) document.getElementById('closeDrawer').click(); }); await p.waitForTimeout(300); await p.evaluate(k => document.getElementById(k).click(), KEYS[set]); await p.waitForTimeout(500); continue;
    }
    const line = s.at + ' ' + s.bar + ' -> ' + s.aim;
    if (last === 'fight' && !s.fight) same = 0;
    if (line !== last && s.bar) { console.log(((Date.now() - t0) / 1000).toFixed(0) + 's ' + line + ' gold ' + s.gold); last = line; same = 0; if (!s.card) await shot(s.at + '-bar'); } else same++;
    if (s.card) { await shot(s.at + '-card'); await p.click('#guideGo'); await p.waitForTimeout(350); if (s.done) break; same = 0; continue; }
    const loot = await G(() => { const c = document.querySelector('.loot-card'), k = c?.querySelector('button:not(:disabled)'); if (!c?.offsetParent) return false; k?.click(); return true; });
    if (loot) { await p.waitForTimeout(300); continue; }
    if (s.ok && await G(() => { const k = document.querySelector('#advCard:not([hidden]) button:last-child'); k?.click(); return !!k; })) { await p.waitForTimeout(400); continue; }
    if (s.ok) { await p.click('#guideBar'); await p.waitForTimeout(350); continue; }
    if (s.fight) { last = 'fight'; if (same === 3) await shot(s.at + '-fight'); await G(() => { const k = document.querySelector('.adv-card:not([hidden]) button:last-child'); if (k) k.click(); else __WIN(); }); await p.waitForTimeout(150); continue; }
    if ((s.at === 'upgrade' || s.at === 'floor') && s.gold < 800) { await G(() => { RIFT_GAME.state.gold = 900; RIFT_GAME.hud(); }); await p.waitForTimeout(300); continue; }
    if (s.at === 'swap' && !s.ring) await G(() => { const s = RIFT_GAME.state; for (const o of s.swaps?.list || []) for (const [id, n] of Object.entries(o.ask)) s.vault[id] = Math.max(s.vault[id] || 0, n); document.getElementById('closeFarm')?.click(); });
    if (s.ring) {
      if (s.aim === '#btnLabRun' && !await G(() => !!document.querySelector('#btnLabRun.running'))) { await p.mouse.click(...s.ring); await p.waitForTimeout(s.at === 'soup' ? 3700 : 850); await p.mouse.click(...s.ring); }
      else if (s.aim === '#buildTray .ready') { const spot = [[.42, .33], [.55, .36], [.35, .36], [.5, .4]][same % 4]; await p.mouse.move(...s.ring); await p.mouse.down(); await p.waitForTimeout(350); await p.mouse.move(w * spot[0], h * spot[1], { steps: 8 }); await p.waitForTimeout(150); await p.mouse.up(); }
      else if (s.aim === '.raid-keys') await p.click('#raidGo');
      else await p.mouse.click(...s.ring);
    } else { const k = await G(() => { const b = [...document.querySelectorAll('.adv-card:not([hidden]) button, .loot-card button, #stageBox button')].filter(x => x.offsetParent && !x.disabled); if (b.length) { b.at(-1).click(); return b.at(-1).innerText; } }); if (k) console.log('   pressed ' + k); }
    await p.waitForTimeout(450);
    if (s.fight) { if (same > 150) { console.log('STUCK in a fight'); await shot('stuck'); break; } } else if (same > (s.at === 'guest' || s.at === 'daily' ? 160 : 25)) { console.log('STUCK'); await shot('stuck'); break; }
  }
  console.log(errors.length ? 'ERRORS ' + errors.join('\n') : 'no page errors', await G(() => JSON.stringify(RIFT_GAME.state.guide)));
  await b.close();
})();
