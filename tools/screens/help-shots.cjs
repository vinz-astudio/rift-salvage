// Retakes the tutorial pictures in both languages from the running game. Do this after every change of the layout.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/help-shots.cjs [zh,en] [topics, such as diner,farm]      writes art/help/<lang>/<topic>.jpg, 390x844
const { chromium } = require('playwright'), fs = require('node:fs');
const [langs = 'zh,en', only = ''] = process.argv.slice(2);
// The battle and the cruise are private to app.js. Only the copy served to this tool hands them out.
const HOOK = `window.__UI = { get t() { return activeTarget; }, set angle(v) { capAngle = v; }, set combo(v) { capCombo = v; }, setMainMode, showMerchantPrompt, restoreExploration, renderHoleReadout, renderLab, get lab() { return lab; } };\n`;

// The diner's story (story.js): the card that is open is closed, and every scene counts as read.
const quiet = () => { const t = window.RIFT_STORY?._test; if (!t) return; if (t.cur) t.close(); t.skipAll(); };

async function newPage(browser, lang, fresh) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const page = await ctx.newPage(); page.setDefaultTimeout(10000); page.on('dialog', d => d.accept());
  page.on('pageerror', e => console.log('PAGE ERROR', e.message));
  await page.route('**/app.js*', async r => { const res = await r.fetch(), body = await res.text(); r.fulfill({ response: res, body: body.replace('  window.__RIFT_TEST__ = ', '  ' + HOOK + '  window.__RIFT_TEST__ = ') }); });
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(l => { localStorage.clear(); localStorage.setItem('rift_lang_v1', l); localStorage.setItem('rift_boss_look_picked', '1'); }, lang);
  await page.reload(); await page.waitForTimeout(900);
  const js = (f, a) => page.evaluate(f, a), wait = ms => page.waitForTimeout(ms);
  const tap = async (sel, ms = 350) => { await js(s => { const el = document.querySelector(s); if (!el) throw new Error('no ' + s); el.click(); }, sel); await wait(ms); };
  await tap('#btnEnterGame', 1200); await js(() => document.getElementById('closeBossLook')?.click());
  await js(quiet); await wait(300); await js(quiet);   // the card of the diner's story (story.js) would lie over every picture
  if (!fresh) {
    await js(en => {
      const G = RIFT_GAME, D = G.D, s = G.state;
      s.guide.done = s.open.all = true; document.getElementById('guideModal').classList.remove('open');
      Object.assign(s, { gold: 48260, rep: 1280, energy: 15, exploreLv: 2, exploreXp: 340, floor: 2 });
      Object.keys(D.ITEMS).forEach((id, i) => { if (D.ITEMS[id].tier <= 3 && i % 5) { s.vault[id] = 4 + i * 7 % 40; if (!s.discoveredItems.includes(id)) s.discoveredItems.push(id); } });
      const names = en ? ['Roast Mushroom', 'Seared Potato', 'Kelp Soup'] : ['盐烤鹿香菇', '炙烤铁皮土豆', '海带清汤'], food = ['deer_mushroom', 'rust_potato', 'salt_kelp'];
      names.forEach((name, i) => { s.dishes.push({ id: 901 + i, name, reqLevel: 1, steps: 1 + i, edibleStars: 3 + i % 2, darkStars: 0, methods: ['flame'], utensils: [D.UTENSILS[0].name], materials: { [food[i]]: 1, ash_salt: 1 } }); s.menu[901 + i] = { active: true, price: 60 + i * 35 }; });
      s.unlockedUtensils = D.UTENSILS.slice(0, 5).map(u => u.id);
      s.adv.bxp = 900; const T = RIFT_ADVENTURE.TREE; Object.keys(T).slice(0, 7).forEach(k => { s.adv.tree[k] = 1; });
      for (const id of Object.keys(D.EQUIP_ITEMS).slice(0, 14)) s.adv.gearInv[id] = 1;
      s.bestTimes[RIFT_ADVENTURE.bossKey(RIFT_ADVENTURE.BOSSES[0].key, 0)] = 41.3;
      G.save(); G.hud();
    }, lang === 'en');
    await js(quiet);   // floor 2 has reached a scene
    await wait(400);
  }
  return { page, js, wait, tap, end: () => ctx.close() };
}

const page = key => async ({ tap }) => { await tap(key[0]); if (key[1]) await tap(`[data-page="${key[1]}"]`); };
const fightReady = async ({ js }) => js(() => { const t = __UI.t; t.intro = 0; document.getElementById('ringIntro').hidden = true; document.getElementById('captureRing').classList.remove('waiting'); });
const SHOTS = {
  start: { fresh: true, async go({ tap, wait, js }) { await tap('#guideGo'); await wait(500); await tap('#guideGo'); await wait(900); await js(() => document.getElementById('talkSkip')?.click()); await wait(2500); } },
  diner: { async go({ js, wait }) { await js(() => { for (let i = 0; i < 3; i++) __RIFT_TEST__.stepRestaurantTick(); }); await wait(3500); } },
  manage: { async go({ tap, js }) { await tap('#btnRest'); await tap('[data-page="rest:hire"]'); await js(() => document.querySelector('[data-hire]:not(:disabled)')?.click()); await tap('[data-page="rest:upg"]'); } },
  menu: { go: page(['#btnMenu', 'menu:price']) },
  lab: { async go({ tap, js, wait }) {
    await tap('#btnMenu'); await tap('[data-page="menu:lab"]'); await tap('#btnLabAdd');
    const ids = await js(() => [...document.querySelectorAll('[data-pick]')].map(b => b.dataset.pick)), pick = ids.includes('deer_mushroom') ? 'deer_mushroom' : ids[0];
    await tap(`[data-pick="${pick}"]`); await tap(`[data-pick="${ids.includes('ash_salt') ? 'ash_salt' : ids[1]}"]`);
    await tap('#btnPickDone'); if (await js(() => !!document.getElementById('btnLabMethod'))) { await tap('#btnLabMethod'); await tap('[data-way="flame"]'); }
    await tap('#btnLabRun', 900); await tap('#btnLabRun'); await wait(300);
  } },
  workshop: { go: page(['#btnKitchen', 'kitchen:tools']) },
  decorate: { async go({ tap }) { await tap('#btnEditLayout', 700); } },
  farm: { async go({ tap, js, wait }) {
    await tap('#btnFarm', 400);
    await js(() => { const s = RIFT_GAME.state, F = RIFT_DATA.FARM, list = Object.keys(RIFT_DATA.ITEMS).filter(id => RIFT_DATA.growPlan(id) && RIFT_DATA.ITEMS[id].tier <= 2); s.farmLv = 2; s.farm = Array.from({ length: F.plots }, (_, i) => i < 7 ? { id: list[i * 3], end: Date.now() + (i % 3 ? 400000 * i : -1), ms: 1200000 } : s.farm[i] || null).filter(Boolean); });
    await wait(1500);
  } },
  map: { async go({ tap }) { await tap('#btnModeMap', 700); await tap('[data-raid="0"]', 700); } },
  fight: { async go({ tap, js, wait }) { await tap('#btnModeMap', 500); await tap('[data-raid="0"]', 500); await tap('#raidTry', 400); await fightReady({ js }); await wait(500); } },
  ar: { async go({ js, tap, wait }) { await js(() => { RIFT_GAME.state.cruiseActive = true; __UI.setMainMode('ar'); __UI.restoreExploration(); }); await wait(700); await tap('#mainScanPad', 1800); } },
  chest: { async go({ js, tap, wait }) {
    await js(() => { Object.assign(RIFT_GAME.state, { cruiseActive: true, chestMisses: 5, chestAhead: null }); __UI.setMainMode('ar'); __UI.restoreExploration(); }); await wait(700); await tap('#mainScanPad', 1800);
    await tap('.echo-chest', 400); await tap('#btnExploreHole', 300); await tap('#btnExploreHole', 500);      // the second press skips the drive
    await tap('#btnFound', 900); await fightReady({ js }); await wait(500);
  } },
  storage: { async go({ js, tap, wait }) {
    await js(() => { RIFT_GAME.state.cruiseActive = true; __UI.setMainMode('ar'); const I = RIFT_DATA.ITEMS, ids = Object.keys(I).filter(id => I[id].tier <= 3); for (let i = 0; i < 9; i++) __RIFT_TEST__.addLoot(ids[i * 11], 1 + i % 3); }); await wait(500);
    if (!await js(() => document.getElementById('drawer').classList.contains('open'))) await tap('#btnBag');
  } },
  trader: { async go({ js, tap, wait }) { await js(() => { __RIFT_TEST__.traderNow(); const r = Math.random; Math.random = () => 0; try { __RIFT_TEST__.stepRestaurantTick(); } finally { Math.random = r; } }); await wait(500); await tap('#traderYes', 700); } },
  gear: { go: page(['#btnCamp', 'skills:tree']) },
  codex: { async go({ tap }) { await tap('#btnCodex', 600); } },
  daily: { async go({ tap }) { await tap('#btnDaily', 500); } },
  social: { async go({ tap, wait }) { await tap('#btnStroll', 2500); await wait(2500); } },
  duel: { async go({ js, tap, wait }) {
    await tap('#btnDuel', 700); await tap('#duelDrill', 900);
    await js(() => { const k = document.getElementById('duelPad'), r = document.getElementById('duelBoard').getBoundingClientRect(); for (const [type, x, y] of [['pointerdown', .1, .1], ['pointermove', .4, .45], ['pointerup', .95, .85]]) k.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 1, clientX: r.left + r.width * x, clientY: r.top + r.height * y })); }); await wait(700);
  } },
  event: { async go({ tap, js }) { await tap('#btnModeMap', 700); if (await js(() => !!document.getElementById('raidEvent'))) await tap('#raidEvent', 700); } }
};

(async () => {
  const browser = await chromium.launch();
  const jobs = langs.split(',').flatMap(lang => Object.keys(SHOTS).filter(id => !only || only.split(',').includes(id)).map(id => [lang, id]));
  const work = async () => {
    for (let job; (job = jobs.shift());) {
      const [lang, id] = job, dir = `art/help/${lang}`; fs.mkdirSync(dir, { recursive: true });
      const p = await newPage(browser, lang, SHOTS[id].fresh);
      try { await SHOTS[id].go(p); await p.js(() => { const t = document.querySelector('.toast'); if (t) t.style.visibility = 'hidden'; }); await p.page.screenshot({ path: `${dir}/${id}.jpg`, type: 'jpeg', quality: 82 }); }
      catch (e) { console.log(`${lang} ${id} FAILED: ${e.message.split('\n')[0]}`); process.exitCode = 1; await p.page.screenshot({ path: `/tmp/help-${lang}-${id}-failed.jpg`, type: 'jpeg' }).catch(() => {}); }
      await p.end();
    }
  };
  await Promise.all([work(), work(), work()]);
  await browser.close(); console.log('done');
})();
