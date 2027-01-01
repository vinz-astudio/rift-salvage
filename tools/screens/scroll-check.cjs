// Every page with a list, on a phone screen, swiped with touch: the keys on top stay in view, another page or tab
// starts at the top, and an action on the same page leaves the list where it is.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/scroll-check.cjs [outDir] [zh|en] [width] [height] [parts, such as 0,1,2]      (needs Playwright with Chromium)
const { chromium } = require('playwright'), fs = require('node:fs');
const [out = '', lang = 'zh', w = '390', h = '844', only = ''] = process.argv.slice(2);
const rows = [], errors = [];
// One phone per part, all at the same time.
async function part(browser, run) {
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN' });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page);
  page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
  if (out) fs.mkdirSync(out, { recursive: true });
  const wait = ms => page.waitForTimeout(ms);
  const check = (name, ok, more = '') => { rows.push(ok); console.log((ok ? '  ok   ' : ' FAIL  ') + name + (more === '' ? '' : '  ' + more)); };
  const top = sel => page.evaluate(s => Math.round(document.querySelector(s).scrollTop), sel);
  const tap = async sel => { await page.evaluate(s => { const el = document.querySelector(s); if (!el) throw new Error('no ' + s); el.click(); }, sel); await wait(120);
    for (let n = 0; n < 40 && await page.evaluate(() => { const d = document.querySelector('.drawer.open .drawer-sheet'); return d && d.getBoundingClientRect().top > d.parentElement.getBoundingClientRect().top + 1; }); n++) await wait(50);
  };
  // In the bag it starts at the very bottom: the small map above has drags of its own. In the dish lab it starts above the fixed keys.
  // A finger that drags the list up, a few times. Real touch events, so a page that swallows the swipe shows up here.
  const swipe = async (sel, times = 3) => {
    const b = await page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(), dock = [...document.querySelectorAll(s + ' .lab-dock')].find(e => e.offsetParent)?.getBoundingClientRect().top; return { x: r.x + r.width / 2, low: dock ? dock - 20 : r.y + r.height * (s === '#tabBag' ? .96 : .85), far: Math.min(200, r.height * .6) }; }, sel);
    const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: b.x, y }] });
    for (let n = 0; n < times; n++) {
      await touch('touchStart', b.low);
      for (let k = 1; k <= 6; k++) await touch('touchMove', b.low - b.far * k / 6);
      await wait(60); await touch('touchEnd');
    }
    // The list glides on after the last swipe. A real finger stops it, a scripted click does not.
    let y = -1; for (let n = 0; n < 30 && y !== (y = await top(sel)); n++) await wait(250);
    return y;
  };
  // In view = inside the screen, and the thing a finger would hit there.
  const seen = sel => page.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.offsetParent).map(e => {
    const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return !!hit && (e.contains(hit) || hit.contains(e) && hit !== document.body && !hit.matches('.drawer-scroll,.drawer-sheet,.merchant-scroll,.app'));
  }), sel);
  const shot = async name => { if (out) await page.screenshot({ path: `${out}/${lang}-${name}.png` }); };
  const pinned = async (name, list, keys) => {
    const y = await swipe(list); await shot(name);
    const v = await seen(keys);
    const long = await page.evaluate(s => { const e = document.querySelector(s); return e.scrollHeight > e.clientHeight + 4; }, list);
    check(`${name}: keys on top stay`, v.length > 0 && v.every(Boolean) && (!long || y > 0), long ? `scrolled ${y}` : '(list too short to scroll)');
    return y;
  };
  const fresh = async (name, list, key) => { await tap(key); const y = await top(list); check(`${name}: starts at the top`, y === 0, y || ''); };
  const stays = async (name, list, act) => {
    const a = await top(list); await act(); await wait(300); const b = await top(list);
    if (!a && await page.evaluate(s => { const e = document.querySelector(s); return e.scrollHeight <= e.clientHeight + 4; }, list)) return;   // everything fits
    check(`${name}: same page stays`, a > 0 && Math.abs(a - b) <= 2, `${a} -> ${b}`);
  };

  // The drawn scenes are not under test: a slow frame clock keeps the check quick without a graphics card.
  await page.addInitScript(() => { window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 1500); window.cancelAnimationFrame = clearTimeout; });
  page.setDefaultTimeout(10000);
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(l => { localStorage.clear(); localStorage.setItem('rift_lang_v1', l); localStorage.setItem('rift_boss_look_picked', '1'); }, lang);
  await page.reload(); await wait(900);
  await tap('#btnEnterGame'); await wait(1200); await page.evaluate(() => document.getElementById('closeBossLook').click());
  await page.evaluate(() => { RIFT_GAME.state.guide.done = RIFT_GAME.state.open.all = true; RIFT_GAME.hud(); document.getElementById('guideModal').classList.remove('open'); });   // the quest card would cover every list
  await page.evaluate(() => { const t = window.RIFT_STORY?._test; if (t) { if (t.cur) t.close(); t.skipAll(); } });   // and so would a card of the diner's story (story.js)
  await page.evaluate(() => {
    const G = window.RIFT_GAME, D = G.D, s = G.state;
    s.gold = 900000; s.rep = 400; s.energy = 12;
    for (const id of Object.keys(D.ITEMS)) { s.vault[id] = 60; if (!s.discoveredItems.includes(id)) s.discoveredItems.push(id); }
    for (let i = 1; i <= 12; i++) { s.dishes.push({ id: i, name: '菜' + i, reqLevel: 1, steps: 1, edibleStars: 3, darkStars: 0, methods: ['flame'], utensils: [], materials: { rotten_beef: 1 } }); s.menu[i] = { active: true, price: 10 }; }
    s.unlockedUtensils = D.UTENSILS.slice(0, 6).map(u => u.id);
    for (const id of Object.keys(D.EQUIP_ITEMS)) s.adv.gearInv[id] = 2;
    s.adv.free = 9;
    G.save(); G.hud();
  });
  await run({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen });
  await ctx.close();
}
const PARTS = [
async ({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen }) => {
  // ---- Windows of the diner
  await tap('#btnMenu');
  await pinned('menu-price', '#tabMenu', '[data-page^=menu]');
  await stays('menu-price', '#tabMenu', () => page.evaluate(() => document.querySelectorAll('[data-toggle-dish]')[6].click()));
  await fresh('menu to hiring', '#tabRest', '#btnRest'); await fresh('hiring', '#tabRest', '[data-page="rest:hire"]');
  await pinned('manage-hire', '#tabRest', '[data-page^=rest]');
  await stays('manage-hire', '#tabRest', () => page.evaluate(() => document.querySelector('[data-hire]:not(:disabled)').click()));
  await fresh('hiring to upgrades', '#tabRest', '[data-page="rest:upg"]');
  await pinned('manage-upgrades', '#tabRest', '[data-page^=rest]');
  await stays('manage-upgrades', '#tabRest', () => page.evaluate(() => [...document.querySelectorAll('[data-upg]:not(:disabled)')].at(-1).click()));
  await fresh('upgrades to staff', '#tabRest', '[data-page="rest:crew"]');
  await tap('#btnKitchen'); await fresh('market', '#tabKitchen', '[data-page="kitchen:market"]');
  await pinned('kitchen-market', '#tabKitchen', '[data-page^=kitchen]');
  await stays('kitchen-market', '#tabKitchen', () => page.evaluate(() => [...document.querySelectorAll('[data-mkt-buy]:not(:disabled)')].at(-2).click()));
  await fresh('market orders', '#tabKitchen', '[data-order-tab="1"]'); await tap('[data-order-cat="meat"]');
  await pinned('kitchen-orders', '#tabKitchen', '[data-order-cat]');
  await stays('kitchen-orders', '#tabKitchen', () => page.evaluate(() => [...document.querySelectorAll('[data-order-id]:not(:disabled)')].at(-2).click()));
  await swipe('#tabKitchen'); await fresh('orders, other kind', '#tabKitchen', '[data-order-cat="sea"]');
  await fresh('market to tools', '#tabKitchen', '[data-page="kitchen:tools"]');
  await pinned('kitchen-tools', '#tabKitchen', '[data-page^=kitchen]');
  await stays('kitchen-tools', '#tabKitchen', () => page.evaluate(() => [...document.querySelectorAll('#utensilList .craft-btn:not(:disabled)')].at(-1).click()));
  await swipe('#tabKitchen'); await tap('#btnKitchen'); await fresh('kitchen closed and opened', '#tabKitchen', '#btnKitchen');
},
async ({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen }) => {
  await tap('#btnMenu'); await tap('[data-page="menu:lab"]'); await tap('#btnLabAdd');
  await pinned('lab-pick', '#tabMenu', '#labFilter [data-fkey], [data-lab-key], #btnPickDone');
  // The chosen ones take a row on top, so the place of the tapped card on the screen counts, not the scroll position.
  for (const n of [1, 2, 3]) { const [a, b] = await page.evaluate(i => { const all = () => document.querySelectorAll('#labList [data-pick]')[i], y = () => all().getBoundingClientRect().top, was = y(); all().click(); return [was, y()]; }, 38 + n); check('lab-pick ' + n + ': the card stays under the finger', Math.abs(a - b) <= 2, `${a} -> ${b}`); }
  await fresh('lab filter', '#tabMenu', '#labFilter [data-fkey=cat]:nth-child(3)');
  await swipe('#tabMenu'); await fresh('lab back to the pot', '#tabMenu', '#btnPickDone');
  await tap('#btnLabMethod'); await swipe('#tabMenu'); await fresh('lab technique', '#tabMenu', '[data-way]:last-child');
},
async ({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen }) => {
  await tap('#btnCodex');
  await pinned('codex-food', '#codexScroll', '[data-ctab], #codexSearch, #codexSort, #codexFilter [data-fkey]');
  await stays('codex card', '#codexScroll', () => page.evaluate(() => document.querySelectorAll('.vault-card')[70].click()));
  await fresh('codex filter', '#codexScroll', '#codexFilter [data-fkey=cat]:nth-child(3)');
  await swipe('#codexScroll'); await page.fill('#codexSearch', lang === 'en' ? 'a' : '油'); await wait(200); check('codex search: starts at the top', await top('#codexScroll') === 0);
  await page.fill('#codexSearch', '');
},
async ({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen }) => {
  await tap('#btnCodex');
  for (const key of ['btnCodexTool', 'btnCodexWar', 'btnCodexMore', 'btnCodexMat']) { await tap('#' + key);
    for (const t of await page.evaluate(() => [...document.querySelectorAll('[data-ctab]')].map(b => b.dataset.ctab))) { await fresh('codex to ' + t, '#codexScroll', `[data-ctab=${t}]`); await pinned('codex-' + t, '#codexScroll', '[data-ctab]'); } }
  await tap('#btnModeRest'); await fresh('daily', '#tabDaily', '#btnDaily'); await tap('#btnDaily');
},
async ({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen }) => {
  // ---- Decorating
  await tap('#btnEditLayout'); await wait(500);
  for (const t of await page.evaluate(() => [...document.querySelectorAll('[data-build]')].map(b => b.dataset.build))) { await fresh('build to ' + t, '#buildBody', `[data-build=${t}]`); await pinned('build-' + t, '#buildBody', '[data-build]'); }
  await stays('build-front', '#buildBody', () => page.evaluate(() => document.querySelectorAll('[data-fcolor]')[1].click()));
  await tap('#btnBuildDone'); await fresh('build opened again', '#buildBody', '#btnEditLayout'); await tap('#btnBuildDone');
},
async ({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen }) => {
  // ---- Settings, help, mail
  await tap('#btnAccount');
  for (const t of ['feedback', 'guide', 'account', 'guide']) { await fresh('settings to ' + t, '#accountBody', `[data-atab=${t}]`); await pinned('settings-' + t, '#accountBody', '[data-atab]:not(.gm-only)'); }
  await stays('settings-guide', '#accountBody', async () => { await tap('[data-topic=farm]'); await shot('help'); check('help opens over settings', (await seen('#helpNext')).every(Boolean)); await swipe('#helpBody'); await fresh('help next', '#helpBody', '#helpNext'); await tap('#helpClose'); });
  await tap('#closeAccount'); await tap('#btnAccount'); check('settings opened again: starts at the top', await top('#accountBody') === 0);
  await tap('#btnPickBossLook').catch(() => {}); await swipe('#bossLookBody'); await tap('#closeBossLook'); await fresh('boss looks again', '#bossLookBody', '#btnPickBossLook'); await tap('#closeBossLook'); await tap('#closeAccount');
  await page.evaluate(() => { const S = RIFT_SOCIAL._test; for (const t of ['official', 'game', 'player']) for (let i = 0; i < 30; i++) S.addMail(t, 'notice', t + ' ' + i, 'x'); });
  await tap('#btnMail');
  for (const t of await page.evaluate(() => [...document.querySelectorAll('[data-mtab2]')].map(b => b.dataset.mtab2))) { await fresh('mail to ' + t, '#socialBody', `[data-mtab2=${t}]`); await pinned('mail-' + t, '#socialBody', '[data-mtab2], #mailOpenAll, #mailClear'); }
  await stays('mail open one', '#socialBody', () => page.evaluate(() => document.querySelectorAll('[data-mopen]')[8].click()));
  await tap('#closeSocial'); await tap('#btnMail'); check('mail opened again: starts at the top', await top('#socialBody') === 0); await tap('#closeSocial');
  // The boards: the choices on top and our own place at the bottom.
  await page.evaluate(() => { const G = window.RIFT_GAME; G.state.floor = G.D.FLOORS.length - 1; G.save(); });
  await tap('#btnRankDiner'); await tap('[data-rall="1"]'); await page.waitForTimeout(400); await pinned('board', '#socialBody', '[data-board="fans"], [data-rall], #rankMine');
  await fresh('board to fans', '#socialBody', '[data-board=fans]'); await fresh('board to friends', '#socialBody', '[data-rall=""]'); await tap('#closeSocial');
},
async ({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen }) => {
  // ---- Factory
  await tap('#btnFarm'); await tap('#plot1'); await tap('#farmTab-plant');
  await pinned('farm-list', '#farmList', '[id^=farmTab-], #farmGo, #closeFarm');
  await stays('farm pick', '#farmList', () => page.evaluate(() => [...document.querySelectorAll('[id^=grow-]:not(:disabled)')].at(-1).click()));
  await fresh('farm to sea', '#farmList', '#farmTab-sea'); await swipe('#farmList'); await tap('#closeFarm'); await fresh('farm plot again', '#farmList', '#plot1'); await tap('#closeFarm');
  await tap('#farmOrders'); await fresh('farm orders to swaps', '#farmList', '#orderTab-swap'); await tap('#farmOrders'); check('the same key closes the orders', await page.evaluate(() => document.getElementById('farmSheet').hidden));
},
async ({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen }) => {
  // ---- Exploring
  await tap('#btnModeMap');
  await tap('#btnTrip'); await tap('[data-page="trip:store"]'); await pinned('gear-store', '#tabTrip', '[data-page^=trip]'); await swipe('#tabTrip'); await shot('gear');
  await stays('gear', '#tabTrip', () => page.evaluate(() => document.querySelectorAll('[data-own], [data-new]')[2].click()));
  await fresh('gear to skills', '#tabSkills', '#btnCamp'); await tap('[data-page="skills:slots"]'); await swipe('#tabSkills', 5); await shot('skills');
  await stays('skills', '#tabSkills', () => page.evaluate(() => { document.querySelector('[data-trigger]').click(); document.querySelector('[data-on]').click(); }));
  await fresh('skills to licence', '#tabExplore', '#btnProbTable'); await swipe('#tabExplore'); await fresh('licence to gear', '#tabTrip', '#btnTrip'); await tap('#btnTrip');
  await page.evaluate(() => { RIFT_GAME.state.cruiseActive = true; }); await tap('#expedition'); await wait(400);
  await page.evaluate(() => { const D = RIFT_DATA; for (const id of Object.keys(D.ITEMS).filter(k => D.ITEMS[k].tier < 2).slice(0, 30)) __RIFT_TEST__.addLoot(id, 1); });
  if (!await page.evaluate(() => document.getElementById('drawer').classList.contains('open'))) await tap('#btnBag');
  await tap('#btnField'); await wait(700); await shot('bag-field');
  await page.evaluate(() => { document.getElementById('tabBag').scrollTop = 0; });
  await pinned('bag', '#tabBag', '.bag-tools button, #bagFilter [data-fkey]');
  await stays('bag filter', '#tabBag', () => page.evaluate(() => document.querySelector('#bagFilter [data-fval=sea]').click()));
  await swipe('#tabBag'); await tap('#btnBag'); await fresh('bag again', '#tabBag', '#btnBag'); await tap('#btnBag');
},
async ({ page, wait, check, top, tap, swipe, shot, pinned, fresh, stays, seen }) => {
  // ---- Travelling merchant
  await page.evaluate(() => { document.querySelector('.drawer.open') && document.getElementById('closeDrawer').click(); });
  await tap('#btnModeRest'); 
  // A trader only calls right after a drawn frame, and frames are rare here.
  for (let n = 0; n < 60 && !await page.$('#traderYes'); n++) { await wait(130); await page.evaluate(() => { __RIFT_TEST__.traderNow(); const r = Math.random; Math.random = () => 0; try { __RIFT_TEST__.stepRestaurantTick(); } finally { Math.random = r; } }); }
  await tap('#traderYes'); await wait(500);
  await pinned('merchant-buy', '#merchantBody', '[data-mtab], #btnBuyAll');
  if (await top('#merchantBody')) await stays('merchant buy', '#merchantBody', () => page.evaluate(() => [...document.querySelectorAll('[data-mbuy]:not(:disabled)')].at(-2).click()));
  await fresh('merchant to sell', '#merchantBody', '[data-mtab=sell]');
  await pinned('merchant-sell', '#merchantBody', '[data-mtab], #btnSellAll');
  await fresh('merchant to buy', '#merchantBody', '[data-mtab=buy]');
}
];
(async () => {
  const browser = await chromium.launch(), queue = PARTS.filter((_, i) => !only || only.split(',').includes(String(i)));
  await Promise.all([1, 2, 3].map(async () => { while (queue.length) await part(browser, queue.shift()).catch(e => { rows.push(false); console.log(' FAIL  part stopped: ' + e.stack.split('\n').filter(l => !/node_modules/.test(l)).slice(0, 5).join(' ')); }); }));
  if (errors.length) { rows.push(false); console.log(' FAIL  script errors: ' + errors.join(' | ')); }
  console.log(`${rows.filter(Boolean).length} of ${rows.length} passed (${lang} ${w}x${h})`);
  await browser.close(); process.exitCode = rows.every(Boolean) ? 0 : 1;
})().catch(e => { console.error(e); process.exit(1); });
