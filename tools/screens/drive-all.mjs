// Every screen of the game, in iPhone mode (haptic key layer on), with a layout report per screen.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js      (serves the game on :8765, signed-in mock cloud)
// 2. node tools/screens/drive-all.mjs <outDir> en   and again with zh
// 3. Look at every <outDir>/<lang>-*.png, and read <outDir>/<lang>-report.json:
//    han = Chinese left in English, out = text or key outside its box, edge = off screen, overlap = text on text.
import fs from 'node:fs'; import { open, sleep } from './cdp.mjs';
const [out, lang = 'en', w = '390', h = '844'] = process.argv.slice(2);
const probe = fs.readFileSync(new URL('./layout-probe.js', import.meta.url), 'utf8');
const p = await open({ out, lang, width: +w, height: +h, ios: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const report = {};
const shot = async name => { report[name] = await p.js(probe); await p.shot(name); };
const { click, js } = p;
try {
  await shot('01-cover');
  await p.enter();
  await js(`(() => { const st = __RIFT_TEST__.getState(); st.gold = 50000; st.rep = 400; document.getElementById('btnDemoSupply').click(); })()`); await sleep(5000);
  await shot('02-diner');
  await click('btnAccount'); await shot('03-set-account');
  for (const t of ['feedback', 'install', 'guide']) { await click(`[data-atab=${t}]`, 500); await shot('03-set-' + t); }
  await click('closeAccount', 400);
  await click('btnShop'); await shot('04-workshop'); await click('[data-wtab=vault]', 600); await shot('04-vault');
  await click('.vault-card', 600); await shot('04-vault-pick'); await click('btnShop', 400);
  await click('btnRest'); await shot('05-manage'); for (const t of ['staff', 'upg', 'market']) { await click(`[data-rtab=${t}]`, 600); await shot('05-manage-' + t); } await click('btnRest', 400);
  await click('btnLab'); await shot('06-lab'); await click('btnLab', 400);
  await click('btnCodex'); await shot('07-codex'); await click('btnCodex', 400);
  await click('btnDaily'); await shot('08-daily'); await click('btnDaily', 400);
  await click('btnEditLayout', 1200); await shot('09-decorate');
  for (const t of await js(`[...document.querySelectorAll('[data-build]')].map(b => b.dataset.build)`) || []) { await click(`[data-build=${t}]`, 600); await shot('09-decorate-' + t); }
  await click('btnBuildDone', 800);
  await click('.help-diner .help-btn', 800); await shot('10-help'); await click('helpClose', 400);
  await click('btnMail'); await shot('11-mail'); await click('closeSocial', 400);
  await click('btnFriends'); await shot('12-friends'); await click('closeSocial', 400);
  await js(`(() => { __RIFT_TEST__.traderNow(); const r = Math.random; Math.random = () => 0; try { __RIFT_TEST__.stepRestaurantTick(); } finally { Math.random = r; } })()`); await sleep(2500);
  await shot('13-trader'); await click('traderYes', 1200); await shot('13-trader-shop'); await click('closeMerchant', 400);
  await click('btnModeMap', 400); await click('btnModeAR', 2000); await shot('14-ar'); await click('btnProbTable', 900); await shot('14-ar-license'); await click('btnProbTable', 400);
  await js(`document.querySelector('.drawer.open') && document.getElementById('btnModeAR').click()`);
  await js(`(() => { const T = __RIFT_TEST__, D = window.RIFT_DATA; for (const [id, n] of [['crystal_crab', 1], ['neon_eel', 2], ['rotten_beef', 5], ['oil_clam', 3], ['plan:f_jukebox', 1], ['furn:f_crate_table', 1], ['sup:energy', 2]]) T.addLoot(id, n);
    for (const [id] of Object.entries(D.ITEMS).filter(([, i]) => i.cat === 'junk' && i.tier <= 1).slice(0, 6)) T.addLoot(id, 1); })()`);
  await click('btnBag'); await shot('15-storage');
  await click('btnField', 800); await shot('15-storage-field'); await click('btnField', 300); await click('btnBag', 400);
  await click('btnFarm', 600); await shot('15-farm');
  await click('plot1', 400); await shot('15-batches'); await click('closeFarm',200);
  await click('btnModeMap', 600); await shot('16-missions');
  await click('btnTrip', 900); await shot('16-trip');
  await js(`(() => { const pane = document.querySelector('.drawer.open .drawer-body, .drawer.open [id^=tab]:not([hidden])'); const h = [...document.querySelectorAll('.trip-head')].find(x => /技能|Skill/.test(x.textContent)); h && h.scrollIntoView({ block: 'start' }); })()`); await sleep(400); await shot('16-trip-skills');
  await click('btnTrip', 500); await js(`document.querySelector('.drawer.open') && document.getElementById('btnTrip').click()`); await sleep(300);
  await js("__RIFT_TEST__.getState().adv.route={events:['duel','fish','search'],index:0,foe:1}");
  await click('expedition',400); await shot('16-event');
  await click('advKey1',350);
  await click('raid', 600); await shot('16-battle');
  console.log('done', lang);
} catch (e) { console.log('ERR', e.message); }
finally { fs.writeFileSync(out + '/' + lang + '-report.json', JSON.stringify(report, null, 1)); console.log(p.logs.join('\n')); p.close(); }
