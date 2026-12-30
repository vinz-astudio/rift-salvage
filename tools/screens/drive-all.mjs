// Every screen of the game, in iPhone mode (haptic key layer on), with a layout report per screen.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js      (serves the game on :8765, signed-in mock cloud)
// 2. node tools/screens/drive-all.mjs <outDir> en   and again with zh
// 3. Look at every <outDir>/<lang>-*.png, and read <outDir>/<lang>-report.json:
//    han = Chinese left in English, out = text or key outside its box, edge = off screen, overlap = text on text.
import fs from 'node:fs'; import { open, sleep } from './cdp.mjs';
const [out, lang = 'en', w = '390', h = '844'] = process.argv.slice(2);
const probe = fs.readFileSync(new URL('./layout-probe.js', import.meta.url), 'utf8');
const p = await open({ out, lang, width: +w, height: +h, ios: true, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
const geo = {}, geoProbe = fs.readFileSync(new URL('./geo-probe.js', import.meta.url), 'utf8');
const spill = {}, spillProbe = fs.readFileSync(new URL('./spill-probe.js', import.meta.url), 'utf8');   // what sticks out of its box: <lang>-spill.json, must be read
if (process.env.TRY_CSS) await p.js(`document.head.appendChild(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(fs.readFileSync(process.env.TRY_CSS, 'utf8'))} }))`);
const report = {};
const shot = async name => { report[name] = await p.js(probe); geo[name] = await p.js(geoProbe); spill[name] = await p.js(spillProbe); await p.shot(name); };
// Taps each item of a list and notes how tall the card about it gets: the list must not jump from one item to the next.
const sweep = async (name, item, card, max = 40) => { geo['pick:' + name] = await js(`(async () => { const hs = [], ts = []; for (let i = 0; i < ${max}; i++) { const it = [...document.querySelectorAll(${JSON.stringify(item)})].filter(e => e.offsetWidth)[i]; if (!it) break; it.click(); await new Promise(r => setTimeout(r, 90)); const c = [...document.querySelectorAll(${JSON.stringify(card)})].find(e => e.offsetWidth); if (c) { hs.push(c.offsetHeight); ts.push(c.textContent.trim().replace(/\\s+/g, ' ').slice(0, 60)); } } return { ${JSON.stringify(card)}: { h: hs, n: [], t: ts } }; })()`); };
const { click, js } = p;
try {
  await shot('01-cover');
  await p.enter();
  await js(`(() => { const st = __RIFT_TEST__.getState(); st.gold = 50000; st.rep = 400; document.getElementById('btnDemoSupply').click(); })()`); await sleep(5000);
  await shot('02-diner');
  await click('btnAccount'); await shot('03-set-account');
  for (const t of ['feedback', 'screen', 'guide']) { await click(`[data-atab=${t}]`, 500); await shot('03-set-' + t); }
  await click('closeAccount', 400);
  // The diner's story (story.js): enter() has marked every scene as read, so each card here is played on purpose. First and last line of the opening, a late line of one long scene, the page.
  const press = (id, n) => js(`(() => { for (let i = 0; i < ${n}; i++) document.getElementById(${JSON.stringify(id)}).click(); })()`);
  await js(`RIFT_STORY._test.play('open')`); await sleep(1200); await shot('04-story-open-first');
  await press('storyNext', 9); await sleep(300); await shot('04-story-open-last'); await click('storySkip', 500);
  await js(`RIFT_STORY._test.play('f26')`); await sleep(1200); await press('storyNext', 5); await sleep(300); await shot('04-story-long'); await click('storySkip', 500);
  await js(`__RIFT_TEST__.getState().floor = 12`); await click('btnAccount', 600); await click('[data-atab=guide]', 500); await click('storyRow', 900); await shot('04-story-page'); await click('guideGo', 500); await js(`__RIFT_TEST__.getState().floor = 0`);
  for (const [key, pages] of [['btnRest', ['rest:upg', 'rest:hire', 'rest:crew']], ['btnMenu', ['menu:price', 'menu:lab']], ['btnKitchen', ['kitchen:tools', 'kitchen:market']]]) { await click(key); for (const t of pages) { await click(`[data-page="${t}"]`, 600); await shot('05-' + t.replace(':', '-')); } await click(key, 400); }
  await click('btnCodex'); await shot('07-codex'); await click('.vault-card', 600); await shot('07-codex-pick'); await sweep('codex', '.vault-card', '.vault-detail');
  for (const key of ['btnCodexTool', 'btnCodexWar', 'btnCodexMore']) { await click(key, 600); await shot('07-codex-' + key); } await click('btnModeRest', 600);
  await click('btnDaily'); await shot('08-daily'); await click('btnDaily', 400);
  await click('btnEditLayout', 1200); await shot('09-decorate');
  for (const t of await js(`[...document.querySelectorAll('[data-build]')].map(b => b.dataset.build)`) || []) { await click(`[data-build=${t}]`, 600); await shot('09-decorate-' + t); await sweep('build-' + t, '#buildBody [data-card]', '#buildTray .tray-card'); await js(`document.getElementById('buildPanel').classList.remove('up')`); }
  await click('btnBuildDone', 800);
  await click('#restaurantView .help-btn', 800); await shot('10-help'); await click('helpClose', 400);
  await click('btnMail'); await shot('11-mail'); await click('closeSocial', 400);
  await click('btnFriends'); await shot('12-friends'); await click('closeSocial', 400);
  await js(`(() => { __RIFT_TEST__.traderNow(); const r = Math.random; Math.random = () => 0; try { __RIFT_TEST__.stepRestaurantTick(); } finally { Math.random = r; } })()`); await sleep(2500);
  await shot('13-trader'); await click('traderYes', 1200); await shot('13-trader-shop'); await click('closeMerchant', 400);
  await click('btnModeMap', 400); await click('expedition', 2000); await shot('14-ar'); await click('btnProbTable', 900); await shot('14-ar-license'); await click('btnProbTable', 400);
  await js(`document.querySelector('.drawer.open') && document.getElementById('closeDrawer').click()`);
  await js(`(() => { const T = __RIFT_TEST__, D = window.RIFT_DATA; for (const [id, n] of [['crystal_crab', 1], ['neon_eel', 2], ['rotten_beef', 5], ['oil_clam', 3], ['plan:f_jukebox', 1], ['furn:f_crate_table', 1], ['sup:booster', 2]]) T.addLoot(id, n);
    for (const [id] of Object.entries(D.ITEMS).filter(([, i]) => i.cat === 'junk' && i.tier <= 1).slice(0, 6)) T.addLoot(id, 1); })()`);
  await click('btnBag'); await shot('15-storage');
  await click('btnField', 800); await shot('15-storage-field'); await click('btnField', 300); await click('btnBag', 400);
  await click('btnFarm', 600); await shot('15-farm');
  await click('plot1', 400); await shot('15-batches'); await click('closeFarm',200);
  await click('btnModeMap', 600); await shot('16-missions');
  // Every boss: their names differ most in length.
  for (let i = 0; i < 5; i++) { await click(`[data-raid="${i}"]`, 600); await shot('16-raid-' + i); } await click('[data-raid="0"]', 400);
  await click('btnTrip', 900); await shot('16-trip');
  for (const t of ['gear', 'store', 'make']) { await click(`[data-page="trip:${t}"]`, 400); await shot('16-trip-' + t); if (t !== 'gear') await sweep(t, '.store-tile', '.store-detail'); } await click('btnTrip', 400); await click('btnCamp', 600); await shot('16-skills'); await sweep('skills', '.tree-node', '.tree-detail'); await click('btnCamp', 400);
  await js("__RIFT_TEST__.getState().adv.route={events:['duel','fish','search'],index:0,foe:1}");
  await click('expedition',400); await shot('16-event');
  await click('advKey1',350);
  await click('raid', 600); await shot('16-battle');
  console.log('done', lang);
} catch (e) { console.log('ERR', e.message); }
finally { fs.writeFileSync(out + '/' + lang + '-report.json', JSON.stringify(report, null, 1)); fs.writeFileSync(out + '/' + lang + '-geo.json', JSON.stringify(geo)); fs.writeFileSync(out + '/' + lang + '-spill.json', JSON.stringify(spill, null, 1)); console.log(p.logs.join('\n')); await p.close(); }
