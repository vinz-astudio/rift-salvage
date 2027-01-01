// Text that leaves its box, on every page, window and battle message, with a worst-case save: longest names, big numbers.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/text-check.cjs <outDir> [zh|en] [320x568,390x844,...] [parts, such as diner,ring]      (needs Playwright with Chromium)
// A size with an n, such as 440x956n, has the notch and home bar of an installed iPhone.
// Prints every finding once per screen and writes <outDir>/<lang>-<size>-<screen>.png for the screens that have one ("all" as 5th word: for every screen).
const { chromium } = require('playwright'), fs = require('node:fs'), path = require('node:path');
const [out = '/tmp/text-check', lang = 'zh', sizes = '320x568,375x667,390x844,430x932,440x956n', only = '', every = ''] = process.argv.slice(2);
const probe = fs.readFileSync(path.join(__dirname, 'layout-probe.js'), 'utf8');
const found = new Map(), errors = [], seenScreens = new Set();
fs.mkdirSync(out, { recursive: true });
// The battle and AR cards are private to app.js. The copy served to this check hands them out; the game file stays as it is.
const HOOK = `window.__UI = { live() { lastKitchenFrame = performance.now(); }, get t() { return activeTarget; }, set hold(v) { capHoldUntil = v; }, set angle(v) { capAngle = v; }, set combo(v) { capCombo = v; }, set travel(v) { capTravel = v; }, set mode(v) { mode = v; }, set holes(v) { riftHoles = v; },
  rush: r => tickRush(activeTarget, r), judgeBattle, judgeCaptureTap, placeArc, showRingBanner, paintScore, paintPace, paintRing, beginRush, rushPress, startCapture, startChest, catchItem, winChest, onCaptureSuccess, showAmbush, winAmbush, showMerchantPrompt, restoreExploration, renderHoleReadout, specialScan, setScanPadVisible, setMainMode, finishAmbush, loseAmbush, threats, toast, renderLab, get lab() { return lab; } };\n`;

// Meant to be so: the numbers of empty plots slide sideways; a battle number flies over the row above or below the ring for half a second; mail titles are cut until the mail is opened; the podium of the boards cuts a name after two lines.
// The picked food in the lab stands in a row that slides sideways.
// The hand of the first steps sits over the corner of the key it points at.
const FINE = /👆|#labTray \(side-scroll\)|(skill-state|<small>|<i>|capPaceTxt).* x .*(hit-pop|(精准|暴击！|Precise|CRIT!) <small>)|(hit-pop|(暴击！|精准|Precise|CRIT!) <small>).* x .*(♥|capPaceTxt|skill-state)|mail-title| x \d+\/\d+ [\d:]+ <small>|btnAddCol|<span> (cut by b|in b \(cut\)|x .* <em>)$|^\d+ <#slots-\d+> @/;

async function part(browser, size, name, run) {
  const [w, h] = size.split('x').map(v => parseInt(v, 10));
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'zh-CN', permissions: ['camera'] });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(`${size} ${name}: ${e.message}`)); page.on('dialog', d => d.accept());
  await page.route('**/app.js*', async r => { const res = await r.fetch(), body = await res.text(); r.fulfill({ response: res, body: body.replace('  window.__RIFT_TEST__ = ', '  ' + HOOK + '  window.__RIFT_TEST__ = ') }); });
  // The scenes are not under test: a slow frame clock keeps the check quick, and short messages stay long enough for a picture.
  await page.addInitScript(() => {
    window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 1500); window.cancelAnimationFrame = clearTimeout;
    const later = window.setTimeout; window.setTimeout = (f, ms, ...a) => later(f, [540, 580, 750, 1400].includes(ms) ? ms * 20 : ms, ...a);
  });
  page.setDefaultTimeout(10000);
  await page.goto('http://127.0.0.1:8765/');
  await page.evaluate(l => { localStorage.clear(); localStorage.setItem('rift_lang_v1', l); localStorage.setItem('rift_boss_look_picked', '1'); }, lang);
  await page.reload(); await page.waitForTimeout(900);
  await page.addStyleTag({ content: (size.endsWith('n') ? ':root{--safe-top:71px;--safe-bot:24px}' : '') + '.todo::after{display:none!important}*,*::before,*::after{animation-delay:0s!important;animation-play-state:paused!important;transition:none!important}.hit-pop,.crit-flash,.vfx-layer,.ring-center,.ring-intro b,.toast,.drop-list{animation:none!important}.vfx-layer{display:none}' });
  const wait = ms => page.waitForTimeout(ms), js = (f, a) => page.evaluate(f, a);
  const tap = async (sel, ms = 150) => { await js(s => { const el = document.querySelector(s); if (!el) throw new Error('no ' + s); el.disabled = false; el.click(); }, sel); await wait(ms); };
  const look = async screen => {
    seenScreens.add(screen);
    const r = await page.evaluate(probe), rows = [];
    for (const kind of ['bar', 'ring', 'edge', 'out', 'overlap', 'small', ...(lang === 'en' ? ['han'] : [])]) for (const x of r[kind]) if (!FINE.test(x)) rows.push(kind + ': ' + x);
    for (const row of rows) { const k = screen.replace(/-\d+$/, '') + ' | ' + row; found.set(k, [...(found.get(k) || []), size]); }
    if (rows.length || every === 'all') await page.screenshot({ path: `${out}/${lang}-${size}-${screen}.png` });
  };
  // A page with a list is looked at screen by screen.
  const scan = async (screen, list, most = 60) => {
    for (let n = 0; n < most; n++) {
      await look(screen + (n ? '-' + n : ''));
      const more = await js(s => { const e = document.querySelector(s); if (!e) return false; const y = e.scrollTop; e.scrollTop += e.clientHeight * .85; return e.scrollTop > y + 2; }, list);
      if (!more) break; await wait(60);
    }
    await js(s => { const e = document.querySelector(s); if (e) e.scrollTop = 0; }, list);
  };
  try {
    if (name === 'cover') await look('cover');
    await tap('#btnEnterGame', 1200); await js(() => document.getElementById('closeBossLook')?.click());
    await js(() => { const t = window.RIFT_STORY?._test; if (t) { if (t.cur) t.close(); t.skipAll(); } });   // no card of the diner's story (story.js) over the screens
    await js(() => { RIFT_GAME.state.open.all = true; RIFT_GAME.hud(); });   // every feature, whatever the level
    if (name !== 'guide') await js(() => { RIFT_GAME.state.guide.done = true; document.getElementById('guideModal').classList.remove('open'); });   // the quest card would cover every screen
    await js(() => {
      // Countdowns are off, except inside __open.
      Object.assign(RIFT_DATA.RING, { ready: 0, rush: 0 }); window.__open = f => { RIFT_DATA.RING.ready = 3000; RIFT_DATA.RING.rush = 800; f(); RIFT_DATA.RING.ready = RIFT_DATA.RING.rush = 0; };
      const G = window.RIFT_GAME, D = G.D, s = G.state, by = a => [...a].sort((x, y) => y.name.length - x.name.length);
      s.gold = 98765432; s.rep = 9876; s.energy = 12; s.exploreLv = 3; s.exploreXp = 123456; s.boxGold = 987654;
      for (const id of Object.keys(D.ITEMS)) { s.vault[id] = 9999; if (!s.discoveredItems.includes(id)) s.discoveredItems.push(id); }
      const food = by(Object.entries(D.ITEMS).filter(([, i]) => i.cat !== 'junk').map(([id, i]) => ({ id, name: i.name })));
      const long = document.documentElement.lang.startsWith('en') ? 'Grandmother Wasteland Feast' : '外婆秘制废土深海大满汉全席特餐';
      for (let i = 1; i <= 6; i++) { s.dishes.push({ id: i, name: i < 3 ? long + i : '菜' + i, reqLevel: 10, steps: 10, edibleStars: 5, darkStars: 5, methods: ['flame'], utensils: D.UTENSILS.slice(0, 5).map(u => u.name), materials: Object.fromEntries(food.slice(i, i + 6).map(f => [f.id, 9])) }); s.menu[i] = { active: true, price: 123456 }; }
      for (const u of D.UR_RECIPES.slice(0, 30)) s.urUnlocked.push(u.id);
      s.unlockedUtensils = D.UTENSILS.map(u => u.id);
      for (const id of Object.keys(D.EQUIP_ITEMS)) s.adv.gearInv[id] = 99;
      s.adv.free = 500; s.adv.gold = 12345;
      const T = RIFT_ADVENTURE.TREE; s.adv.tree = Object.fromEntries(Object.keys(T).map(k => [k, 3]));
      s.adv.bxp = 3000; const all = Object.keys(T); s.adv.skills = ['start1', 'low3', 'charge100', 'side4', 'combo5'].map((on, i) => ({ on, ids: i === 3 ? ['overcharge'] : all.filter((id, j) => id !== 'overcharge' && j % 5 === i) }));
      s.adv.skillPresets = [1, 2, 3, 4, 5, 6, 7, 8].map(no => ({ no, skills: s.adv.skills.map(k => ({ on: k.on, ids: no === 8 ? [...k.ids] : k.ids.slice(0, 1) })) }));
      s.adv.equip = Object.fromEntries(D.EQUIP_SLOTS.map(sl => [sl.id, Object.values(D.EQUIP_ITEMS).filter(e => e.slot === sl.id).sort((p, q) => q.name.length - p.name.length)[0].id])); s.adv.presets = [1, 2, 3, 4, 5, 6, 7, 8].map(no => ({ no, equip: no === 8 ? { ...s.adv.equip } : { head: 'scrap_helm' } }));
      for (const b of RIFT_ADVENTURE.BOSSES) for (const g of [0, 1, 2]) s.bestTimes[RIFT_ADVENTURE.bossKey(b.key, g)] = 112.3;
      G.save(); G.hud();
    });
    await run({ page, wait, js, tap, look, scan, w, h });
  } catch (e) { errors.push(`${size} ${name} stopped: ${e.message.split('\n')[0]}`); await page.screenshot({ path: `${out}/${lang}-${size}-STOP-${name}.png` }).catch(() => {}); }
  await ctx.close();
}

const PARTS = {
  async cover({ js, tap, look, wait, scan }) {
    await look('diner');
    await js(() => __UI.toast(document.documentElement.lang.startsWith('en') ? 'Salvage done. The vault got scrap wire x12, broken glass x9 and rusted plate x4' : '拆解完成，仓库获得 废铜线 ×12、碎玻璃 ×9、锈铁盘 ×4、机油蛤 ×3')); await wait(100); await look('toast');
    await js(() => { __UI.live(); __RIFT_TEST__.traderNow(); const r = Math.random; Math.random = () => 0; try { __RIFT_TEST__.stepRestaurantTick(); } finally { Math.random = r; } }); await wait(500); await look('trader-call');
    await tap('#traderYes', 500); await scan('merchant-buy', '#merchantBody'); await tap('[data-mtab=sell]'); await scan('merchant-sell', '#merchantBody'); await tap('#closeMerchant');
    await js(() => { document.getElementById('awayText').innerHTML = document.documentElement.lang.startsWith('en') ? '<b>You were away for 23 h 59 min</b><p>Served 12345 guests</p><p><i class="coin"></i>+12345678 · Fame −1234</p>' : '<b>你离开了 23 小时 59 分</b><p>接待 12345 位客人</p><p><i class="coin"></i>+12345678 · 名声 −1234</p>'; document.getElementById('awayCard').hidden = false; }); await look('away'); await tap('#awayClose');
    await tap('#btnMail'); await scan('mail', '#socialBody');
    for (const t of await js(() => [...document.querySelectorAll('[data-mtab2]')].map(b => b.dataset.mtab2))) { await tap(`[data-mtab2=${t}]`); await scan('mail-' + t, '#socialBody'); }
    await tap('#closeSocial'); await tap('#btnFriends'); await scan('friends', '#socialBody'); for (const t of ['Card', 'Marks', 'Board']) { await tap('#meTab' + t); await look('closed-' + t); } await tap('#closeSocial');
    // The card in its three states: some marks claimed, some waiting, some far off.
    await js(() => { const G = window.RIFT_GAME, s = G.state, H = window.RIFT_HONORS; s.floor = G.D.FLOORS.length - 1; s.rep = 684200; G.save(); for (const k of ['boss', 'boss2']) H.bossWon(s, k, 70); H.bossWon(s, 'boss3', 118.4); for (const k of ['boss4', 'boss5']) H.bossWon(s, k, 99.9); for (const id of ['story', 'codex50', 'fame1', 'boss']) H.claim(s, id, G.codexBook(true));
      s.social.friends = [{ uid: 'uid-long', code: 'CATS2345', name: document.documentElement.lang.startsWith('en') ? 'Wasteland Grandmothers' : '外婆秘制废土深海大满汉全席餐厅老板娘二号', rep: 1234567, look: 15, badge: { frame: 'codex100', medals: ['codex100', 'boss3', 'fans2'] } }]; G.save(); window.RIFT_SOCIAL._test.openCard(); });
    await tap('#btnMe'); await scan('card', '#socialBody'); await tap('#meTabMarks'); await scan('marks', '#socialBody'); await tap('#meTabBoard'); await scan('board-friends', '#socialBody'); await tap('[data-rall="1"]'); for (const b of ['codex', 'fame', 'boss', 'fans']) { await tap(`[data-board=${b}]`); await scan('board-' + b, '#socialBody'); } await tap('#raidEvent'); await js(() => { const E = window.RIFT_EVENTS, s = window.RIFT_GAME.state; E.finish(s, E.record(s).week, 61837); }); await tap('#raidEvent'); await scan('event', '#socialBody'); await tap('#closeSocial'); await tap('#btnFriends'); await scan('friends-faces', '#socialBody'); await tap('#closeSocial');
    await tap('#btnStroll', 1500); await look('visit');
    if (await js(() => !!document.getElementById('visitOrder'))) { await tap('#visitOrder'); await scan('visit-menu', '#socialBody'); await tap('[data-order]', 400); await look('visit-review'); await tap('#closeSocial'); await js(() => document.getElementById('visitHome')?.click()); }
  },
  // First steps of a new player: the card and the bar of every step, before and after it is done.
  async guide({ js, look, wait, tap, scan }) {
    await js(() => { const s = RIFT_GAME.state; s.gold = 0; s.dishes = []; s.staff = []; s.layout = s.layout.filter(f => f.id !== 'f_gas_range'); s.unlockedUtensils = s.unlockedUtensils.slice(0, 1); s.adv.tree = { torch: 1, boil_pot: 1 }; s.adv.skills.forEach(k => { k.ids = []; }); s.adv.equip = {}; });
    await js(() => { const s = RIFT_GAME.state; s.farmLv = 1; s.farmHelpers = 0; s.farm = s.farm.slice(0, 2); });
    await js(() => { const g = RIFT_GAME.state.guide; delete g.done; g.at = [0, 0, 0, 0]; g.seen = []; g.n = {}; document.getElementById('guideModal').classList.remove('open'); RIFT_GUIDE._test.tick(); }); await wait(300); await look('guide-intro');
    const sizes = await js(() => RIFT_GUIDE._test.SETS.map(x => x.length)), close = () => js(() => document.getElementById('guideModal').classList.remove('open'));
    for (const [ch, key] of [[0, 'btnModeRest'], [1, 'btnModeRest'], [2, 'btnModeMap'], [3, 'btnFarm']]) {
      await close(); await tap('#' + key);
      for (let i = 0; i < sizes[ch]; i++) {
        await js(([ch, i]) => { const g = RIFT_GAME.state.guide; delete g.done; g.at = [ch ? 5 : 0, 0, 0, 0]; g.at[ch] = i; g.seen = [-1]; g.n = {}; document.getElementById('guideModal').classList.remove('open'); RIFT_GUIDE._test.tick(); }, [ch, i]); await wait(300); await look(`guide-card-${ch}-${i}`);
        if (!ch && !i) { await tap('#guideSkip'); await look('guide-skip'); }
        await tap('#guideGo', 300); await look(`guide-bar-${ch}-${i}`);
      }
    }
    await tap('#btnModeRest');
    for (const ch of [0, 1, 2, 3]) { await js(ch => { RIFT_GAME.state.guide.at = [5, 2, 1, 0]; RIFT_GUIDE._test.openChapter(ch); }, ch); await look('guide-chapter-' + ch); await close(); }
    for (const at of [[1, 0, 0, 0], [5, 3, 1, 0]]) { await js(at => { const g = RIFT_GAME.state.guide; g.at = at; g.seen = at.slice(); RIFT_GUIDE.openList(); }, at); await scan('guide-list-' + at[0], '#guideBody'); await close(); }
    await tap('#btnDaily'); await look('daily-quest'); await tap('#closeDrawer');
    await js(() => RIFT_GUIDE._test.openLast()); await scan('guide-last', '#guideBody'); await tap('#guideGo');
    // The diner's story (story.js): a card with the lines it has gathered, and the page of all scenes.
    await js(() => RIFT_STORY._test.play('f26')); await wait(400); await look('story-card');
    await js(() => { for (let i = 0; i < 5; i++) document.getElementById('storyNext').click(); }); await wait(200); await look('story-card-long'); await tap('#storySkip');
    await js(() => { RIFT_GAME.state.floor = RIFT_DATA.FLOORS.length - 1; RIFT_STORY.open(); }); await wait(300); await scan('story-page', '#guideBody'); await tap('#guideGo');
  },
  async manage({ tap, scan, js, look }) {
    for (const [key, box, pages] of [['btnRest', 'tabRest', ['rest:upg', 'rest:hire', 'rest:crew']], ['btnMenu', 'tabMenu', ['menu:price']], ['btnKitchen', 'tabKitchen', ['kitchen:tools', 'kitchen:market']]]) { await tap('#' + key); for (const p of pages) { await tap(`[data-page="${p}"]`); await scan(p.replace(':', '-'), '#' + box); } }
    await tap('#btnRest'); await tap('[data-page="rest:hire"]'); for (let i = 0; i < 2; i++) await js(() => [...document.querySelectorAll('[data-hire]:not(:disabled)')].at(-1)?.click()); await scan('staff-hired', '#tabRest'); await tap('[data-page="rest:crew"]'); await scan('crew-hired', '#tabRest');
    await tap('#btnKitchen'); await tap('[data-page="kitchen:market"]'); await tap('[data-order-tab="1"]'); await scan('market-order', '#tabKitchen'); await tap('[data-order-cat="junk"]'); await scan('market-order-parts', '#tabKitchen');
    await tap('#btnMenu'); await tap('[data-page="menu:price"]'); await tap('.dish-search .drop-key'); await look('drop-menu'); await tap('.drop-veil'); await js(() => { RIFT_GAME.state.dishes.find(d => d.id === 1).learnedFrom = 'x'; }); await tap('[data-drop-dish="1"]'); await look('menu-delete'); await tap('[data-drop-no]');
    await js(() => { window.RIFT_GAME.state.floor = 7; }); await tap('#btnRest'); await tap('[data-page="rest:upg"]'); await look('upg-deed');
    await tap('#btnDaily'); await scan('daily', '#tabDaily'); await tap('#btnDaily');
  },
  async lab({ tap, scan, js, look, wait }) {
    await tap('#btnMenu'); await tap('[data-page="menu:lab"]'); await scan('lab', '#tabMenu'); await tap('#btnLabAdd'); await scan('lab-pick', '#tabMenu', 60);
    const longest = await js(() => { const D = RIFT_DATA, by = s => Object.keys(D.ITEMS).filter(id => D.isSpice(id) === s && D.ITEMS[id].cat !== 'junk').sort((a, b) => D.ITEMS[b].name.length - D.ITEMS[a].name.length); return [...by(false).slice(0, 8), ...by(true).slice(0, 3)]; });
    for (const id of longest) await tap(`[data-pick="${id}"]`, 60);
    await scan('lab-picked', '#tabMenu', 3); await tap('#btnPickDone'); await scan('lab-pot', '#tabMenu');
    await tap('#btnLabMethod'); await scan('lab-ways', '#tabMenu'); const ways = await js(() => [...document.querySelectorAll('[data-way]')].map(b => b.dataset.way));
    for (const w of ways) { await js(() => document.getElementById('btnLabMethod')?.click()); await tap(`[data-way="${w}"]`); await look('lab-way-' + w); }
    for (const w of ways.filter(w => /coat|cure|bake|pickle|freeze|grind|bath|spin/.test(w)).slice(0, 8)) { await tap('#btnLabMethod'); await tap(`[data-way="${w}"]`); await tap('#btnLabRun'); await look('lab-cooked'); }
    await scan('lab-cooked', '#tabMenu'); await tap('#btnLabServe'); await scan('lab-serve', '#tabMenu', 8); await tap('#btnServeDish'); await scan('lab-result', '#tabMenu');
  },
  async codex({ tap, scan, js, look }) {
    await tap('#btnCodex'); for (const id of ['codexState', 'codexSort']) { await tap('#' + id); await look('drop-' + id); await tap('.drop-veil'); }
    for (const blank of [false, true]) {
      if (blank) await js(() => { const s = RIFT_GAME.state; s.discoveredItems = []; s.vault = {}; s.urUnlocked = []; s.dishes = []; s.met = []; s.bestTimes = {}; s.adv.gearInv = {}; });
      for (const key of ['btnCodexMat', 'btnCodexTool', 'btnCodexWar', 'btnCodexMore']) {
        await tap('#' + key);
        for (const t of await js(() => [...document.querySelectorAll('[data-ctab]')].map(b => b.dataset.ctab))) {
          await tap(`[data-ctab=${t}]`); await js(() => document.querySelector('.vault-card').click());
          await scan(`codex-${t}${blank ? '-new' : ''}`, '#codexScroll', blank ? 1 : 60);
        }
      }
    }
  },
  async build({ tap, scan, js, look }) {
    await tap('#btnEditLayout', 500);
    for (const t of await js(() => [...document.querySelectorAll('[data-build]')].map(b => b.dataset.build))) { await tap(`[data-build=${t}]`); await scan('build-' + t, '#buildBody'); }
  },
  async settings({ tap, scan, js, look }) {
    await tap('#btnAccount');
    for (const t of ['account', 'feedback', 'guide']) { await tap(`[data-atab=${t}]`); await scan('settings-' + t, '#accountBody'); }
    for (const t of await js(() => RIFT_HELP.topics)) { await js(id => RIFT_HELP.open(id), t); await scan('help-' + t, '#helpBody'); }
    await tap('#helpClose'); await tap('[data-atab=account]'); await tap('#btnPickBossLook', 300); await scan('looks', '#bossLookBody'); await tap('#closeBossLook');
  },
  async farm({ tap, scan, js, look, wait }) {
    await tap('#btnFarm', 300); await look('farm');
    await js(() => { const s = RIFT_GAME.state, F = RIFT_DATA.FARM; s.farmHalls = F.halls.length; s.farmHelpers = 2; s.farmLv = 5; const list = Object.keys(RIFT_DATA.ITEMS).filter(id => RIFT_DATA.growPlan(id)); const n = F.plots + F.halls.filter(h => h.kind === 'grow').length * F.hallPlots; s.farm = Array.from({ length: n }, (_, i) => ({ id: list.at(-1 - i), end: Date.now() + (i % 3 ? 86000000 : -1), n: 12, ms: 86400000 })); s.farmLost = { rotten_beef: 1234 }; s.farmOrder = { need: Object.fromEntries(Object.keys(RIFT_DATA.ITEMS).slice(0, 9).map(k => [k, 1234])), got: {} }; }); await wait(1200);
    await scan('farm-full', '#farmWorld');
    for (const k of ['farmOrders', 'farmHalls', 'farmHelpers', 'farmUp']) { await tap('#' + k, 200); await scan(k, await js(() => document.getElementById('farmList') ? '#farmList' : '#farmActions')); if (k === 'farmOrders') for (const t of ['dish', 'tier']) { await tap('#orderSort-' + t); await scan(k + '-' + t, '#farmList'); } await js(() => document.getElementById('closeFarm')?.click()); }
    await js(() => { RIFT_GAME.state.farmLv = 2; }); await tap('#farmUp', 200); await look('farmUp-2'); await js(() => { document.getElementById('closeFarm')?.click(); const s = RIFT_GAME.state, p = s.farm[0]; p.id = 'blue_corn'; p.end = 0; }); await wait(1200);
    await js(() => { const s = document.getElementById('farmSheet'); if (!s.hidden) s.click(); }); await tap('#plot0', 200); await tap('#farmTab-meat'); await js(() => [...document.querySelectorAll('[id^=grow-]')].find(b => RIFT_DATA.ITEMS[b.id.slice(5)].tier === 2).click()); await look('plot-bulk-locked'); await js(() => { document.getElementById('closeFarm')?.click(); RIFT_GAME.state.farmLv = 5; });
    await js(() => { RIFT_GAME.state.farm.forEach(p => { p.id = 'blue_corn'; p.end = 0; delete p.auto; }); }); await wait(1200); await tap('#plot0', 200); await tap('#farmTab-plant'); await js(() => document.getElementById('grow-' + RIFT_DATA.FARM.quick.ids[0]).click()); await look('plot-quick'); await js(() => { const l = document.getElementById('farmList'), r = document.getElementById('grow-' + RIFT_DATA.FARM.quick.ids[0]); l.scrollTop += r.getBoundingClientRect().top - l.getBoundingClientRect().top - 8; }); await look('plot-quick-row'); await js(() => document.getElementById('closeFarm')?.click());
    // Every plot empty, feed for a few of them only.
    const keep = await js(() => { const s = RIFT_GAME.state, keep = JSON.stringify([s.farm, s.vault]); s.farm.forEach(p => { p.id = 'blue_corn'; p.end = 0; delete p.auto; }); for (const k in s.vault) if (k !== 'rotten_beef') s.vault[k] = 0; s.vault.rotten_beef = 150; s.dishes.forEach(d => { d.was = d.materials; d.materials = {}; }); return keep; }); await wait(1200);
    await tap('#plot0', 200); await look('slots-none'); await tap('#farmTab-meat'); await js(() => document.querySelector('[id^=grow-]:not(:disabled)').click()); await tap('#slots-3'); await look('slots-3'); await tap('#size-10'); await tap('#slotsMost'); await look('slots-most');
    await js(k => { document.getElementById('closeFarm').click(); const s = RIFT_GAME.state; [s.farm, s.vault] = JSON.parse(k); s.dishes.forEach(d => { d.materials = d.was; delete d.was; }); }, keep);
    await js(() => { for (const p of RIFT_GAME.state.farm.slice(0, 2)) { p.id = 'blue_corn'; p.end = 0; delete p.n; } }); await wait(1200);
    for (const id of await js(() => [...document.querySelectorAll('#farmPlots button[id]')].map(b => b.id).filter((id, i, a) => i < 2 || /maker/.test(id)).slice(0, 4))) { await tap('#' + id, 200); for (const t of await js(() => document.getElementById('farmSheet').hidden ? [] : [...document.querySelectorAll('[id^=farmTab-]')].map(b => b.id))) { await tap('#' + t); await js(() => document.querySelector('[id^=grow-]:not(:disabled)')?.click()); await scan(id + '-' + t, '#farmList'); } if (await js(() => !document.getElementById('farmSheet').hidden)) { await look(id); await js(() => document.getElementById('closeFarm')?.click()); } }
  },
  async explore({ tap, scan, js, look, wait }) {
    await tap('#btnModeMap', 400); await look('missions');
    for (const i of [0, 1, 2, 3, 4]) { await tap(`[data-raid="${i}"]`); await scan('raid-' + i, '#missions'); }
    await js(() => { const s = RIFT_GAME.state; for (const k of Object.keys(s.bestTimes)) delete s.bestTimes[k]; }); for (const i of [0, 1, 2, 3, 4]) { await tap(`[data-raid="${i}"]`); for (let n = 0; n <= i % 2; n++) await tap("#raidHarder", 700); await look('raid-locked-' + i); }
    for (const [key, box, pages] of [['btnTrip', 'tabTrip', ['trip:stats', 'trip:gear', 'trip:store', 'trip:make']], ['btnCamp', 'tabSkills', ['skills:tree', 'skills:slots']]]) { await tap('#' + key); for (const p of pages) { await tap(`[data-page="${p}"]`); await scan(p.replace(':', '-'), '#' + box); if (p === 'skills:slots') { await tap('[data-trigger="0"]'); await scan('slots-trigger', '#' + box, 3); await tap('[data-trigger="0"]'); await tap('[data-slotpick="0"]'); await scan('slots-pick', '#' + box); await js(() => { RIFT_GAME.state.adv.bxp = 0; }); await tap('[data-page="skills:slots"]'); await scan('slots-lv1', '#' + box); } if (p === 'trip:gear') for (const id of await js(() => RIFT_DATA.EQUIP_SLOTS.map(x => x.id))) { await tap(`[data-place="${id}"]`, 60); await scan('gear-' + id, '#' + box, 2); } if (p === 'trip:store') for (const k of ['slot', 'tier', 'show', 'sort']) { await tap(`[data-store-view=${k}]`); await look('drop-store-' + k); await tap('.drop-veil'); } if (p === 'trip:store') for (const id of await js(() => [...document.querySelectorAll('[data-new]')].map(x => x.dataset.new))) { await tap(`[data-new="${id}"]`, 60); await look('store-new-' + id); await tap(`[data-own="${id}"]`, 60); await look('store-own-' + id); } if (p === 'skills:tree') for (const b of [0, 1, 2, 3]) { await tap(`[data-branch="${b}"]`); for (const id of await js(() => [...document.querySelectorAll('[data-node]')].map(x => x.dataset.node))) { await tap(`[data-node="${id}"]`, 60); await look('tree-' + id); } } } } await tap('#btnProbTable'); await scan('licence', '#tabExplore'); await tap('#btnProbTable');
  },
  async bag({ tap, scan, js, look, wait }) {
    await js(() => { RIFT_GAME.state.cruiseActive = true; __UI.setMainMode('ar'); const D = RIFT_DATA; for (const id of Object.keys(D.ITEMS).sort((a, b) => D.ITEMS[b].name.length - D.ITEMS[a].name.length).slice(0, 25)) __RIFT_TEST__.addLoot(id, 20); __RIFT_TEST__.addLoot('plan:f_jukebox', 1); }); await wait(500);
    if (!await js(() => document.getElementById('drawer').classList.contains('open'))) await tap('#btnBag', 300);
    await scan('bag', '#tabBag'); await js(() => document.querySelector('#itemLayer .bag-item')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))); await look('bag-item');
    await tap('#btnField', 500); await scan('bag-field', '#tabBag');
  },
  async ar({ tap, js, look, wait }) {
    await js(() => { RIFT_GAME.state.cruiseActive = false; __UI.setMainMode('ar'); }); await wait(500); await look('ar-dock');
    await js(() => { RIFT_GAME.state.cruiseActive = true; __UI.setMainMode('ar'); __UI.restoreExploration(); }); await wait(900); await look('ar');
    await js(() => __UI.specialScan(5)); await look('ar-fee');
    await js(() => { __RIFT_TEST__.addLoot('rotten_beef', 1); document.getElementById('btnReturnCruise').click(); }); await wait(200); await look('ar-return'); await js(() => document.getElementById('cancelReturnCruise').click());
    const D = 'RIFT_DATA';
    for (const type of ['merchant', 'ruin', 'rift']) { await js(t => { const h = { id: 'x', portalType: t, color: '#f5b841', cat: 'season', charged: true, level: 5, tierInfo: RIFT_DATA.TIERS[4] }; __UI.holes = [h]; __UI.renderHoleReadout(h, 12.3); }, type); await look('ar-lock-' + type); }
    for (let i = 0; i < 6; i++) { await js(i => { const m = RIFT_DATA.MERCHANT_TYPES[i]; if (m) __UI.showMerchantPrompt({ level: 5, color: '#fff', tierInfo: RIFT_DATA.TIERS[4], merchantTarget: { merchantType: m, merchantLv: 5 } }); }, i); await look('ar-merchant-' + i); }
    for (let i = 0; i < await js(() => __UI.threats.length); i++) { await js(i => { RIFT_GAME.state.ambush = { level: 5, enemy: i, elite: true }; __UI.showAmbush(); }, i); await look('ambush-' + i); await tap('#fight'); await look('ambush-ring-' + i); await js(() => { __UI.angle = 90; __UI.judgeCaptureTap(__UI.t && 90); }); await look('ambush-hit-' + i); await js(() => { __UI.beginRush(__UI.t, true); for (let i = 0; i < 11; i++) __UI.rushPress(__UI.t); __UI.rush(10); }); await look('ambush-rush-' + i); await js(() => __UI.winAmbush(__UI.t, 12)); await wait(50); await js(() => document.querySelector('.drawer.open') && document.getElementById('closeDrawer').click()); await look('ambush-won-' + i); await js(() => __UI.restoreExploration()); }
    await js(() => __UI.startChest(5, RIFT_DATA.TIERS[5])); await look('chest-ring'); await js(() => { __UI.beginRush(__UI.t, true); for (let i = 0; i < 11; i++) __UI.rushPress(__UI.t); __UI.rush(10); }); await look('chest-rush');
    await js(() => { const r = Math.random; let n = 0; Math.random = () => n++ ? .01 : .9; __UI.winChest(__UI.t); Math.random = r; }); await wait(50); await js(() => document.querySelector('.drawer.open') && document.getElementById('closeDrawer').click()); await look('chest-won');
    await js(() => { const row = document.querySelector('.loot-row'); for (let i = 0; i < 12; i++) row.after(row.cloneNode(true)); }); await look('chest-won-long'); await js(() => __UI.restoreExploration());
    const ids = await js(() => { const I = RIFT_DATA.ITEMS, k = Object.keys(I); return [k.sort((a, b) => I[b].name.length - I[a].name.length)[0], k.sort((a, b) => I[b].shape.length - I[a].shape.length)[0], k.find(x => I[x].tier === 5)]; });
    for (const [i, id] of ids.entries()) {
      await js(() => __open(() => __UI.startChest(5, RIFT_DATA.TIERS[5]))); await look('calm-ready-' + i);
      await js(() => __open(() => __UI.beginRush(__UI.t, true))); await look('calm-rush-ready-' + i);
      await js(id => { const def = RIFT_DATA.ITEMS[id]; __UI.startCapture({ isMerchant: false, level: 5, itemId: id, tier: def.tier, def, tInfo: RIFT_DATA.TIERS[def.tier] }); }, id); await look('catch-' + i);
      for (const pace of [400, 1200, 2400]) { await js(t => { __UI.travel = t; __UI.paintPace(); }, pace); await look('catch-pace-' + pace); }
      await js(() => { const r = Math.random; Math.random = () => .01; __UI.angle = 0; for (const a of [0, 45, 90, 135, 180, 225, 270, 315]) { __UI.hold = 0; __UI.judgeCaptureTap(a); } Math.random = r; }); await look('catch-crit-' + i);
      await js(() => { __UI.travel = 0; __UI.beginRush(__UI.t, true); __UI.rush(10); }); await look('rush-' + i); await js(() => { for (let i = 0; i < 45; i++) __UI.rushPress(__UI.t); __UI.rush(200); }); await look('rush-taps-' + i);
      await js(() => __UI.onCaptureSuccess({ ...__UI.t, quantity: 135 })); await wait(50); await js(() => document.querySelector('.drawer.open') && document.getElementById('closeDrawer').click()); await look('caught-' + i); await js(() => __UI.restoreExploration());
    }
  },
  async events({ tap, js, look, wait }) {
    await tap('#btnModeMap', 400);
    for (const kind of ['search', 'fish', 'gather', 'pickLock', 'duel']) for (const foe of kind === 'duel' ? [0, 1, 2, 3, 4, 5, 6, 7] : [0]) {
      const n = kind + (kind === 'duel' ? '-' + foe : '');
      await js(([kind, foe]) => { RIFT_GAME.state.adv.route = { events: [kind, 'fish'], index: 0, foe }; RIFT_GAME.state.adv.sta = 100; RIFT_GAME.state.adv.staAt = Date.now(); document.getElementById('expedition').click(); }, [kind, foe]); await look('event-' + n);
      await tap('#advKey0'); await look('event-ring-' + n);
      await js(() => { __UI.beginRush(__UI.t, true); for (let i = 0; i < 11; i++) __UI.rushPress(__UI.t); __UI.rush(10); }); await look('event-rush-' + n);
      await js(() => { const t = __UI.t; t.finish(true, 'fast', 12); }); await look('event-won-' + n);
      await js(() => { const k = [...document.querySelectorAll('[id^=advKey]')].at(-1); k.disabled = false; k.click(); });
      if (foe > 1) continue;
      await js(([kind, foe]) => { RIFT_GAME.state.adv.route = { events: [kind, 'fish'], index: 0, foe }; RIFT_GAME.state.adv.sta = 100; document.getElementById('expedition').click(); }, [kind, foe]); await tap('#advKey0'); await js(() => __UI.t.finish(false, 'slow', 0)); await look('event-lost-' + n); await js(() => { const k = [...document.querySelectorAll('[id^=advKey]')].at(-1); k.disabled = false; k.click(); });
    }
  },
  async ring({ tap, js, look, wait }) {
    await tap('#btnModeMap', 400);
    const names = await js(() => Object.keys(RIFT_ADVENTURE.SKILLS)), long = await js(() => Object.entries(RIFT_ADVENTURE.SKILLS).sort((a, b) => b[1].name.length - a[1].name.length).slice(0, 5).map(x => x[0]));
    for (const i of [0, 1, 2, 3, 4]) {
      await js(() => { RIFT_GAME.state.adv.sta = 100; RIFT_GAME.state.adv.staAt = Date.now(); RIFT_GAME.state.energy = 12; }); await tap(`[data-raid="${i}"]`); const n = 'boss' + (i + 1);
      await js(() => __open(() => document.getElementById('raidGo').click())); await look(n + '-ready');
      await js(() => { __UI.t.intro = 0; document.getElementById('ringIntro').hidden = true; document.getElementById('captureRing').classList.remove('waiting'); window.__keys = ['triggerPad', 'rightPad'].map(id => document.getElementById(id).innerHTML); __open(() => __UI.beginRush(__UI.t, false)); }); await look(n + '-rush-ready');
      await js(() => { ['triggerPad', 'rightPad'].forEach((id, i) => { document.getElementById(id).innerHTML = __keys[i]; }); __UI.t.rush = null; document.getElementById('ringIntro').hidden = true; document.getElementById('captureRing').classList.remove('waiting', 'rushing'); });
      await look(n + '-start');
      if (!i) {   // the pause card of a challenge, no energy for another one, then practice and its result
        await tap('#btnPause'); await look('pause'); await js(() => { RIFT_GAME.state.energy = 0; }); await tap('#pauseAgain', 300); await look('pause-restarted'); await tap('#btnPause'); await tap('#pauseQuit'); await look('pause-quit'); await tap('#pausePrep'); await look('pause-prep');
        await tap('#btnModeRest', 400); await look('pause-prep-diner'); await tap('#btnModeMap', 400); await look('pause-prep-back');
        await tap('#pauseQuit'); await tap('#pauseQuit', 300); await look('raid-no-energy');
        for (const won of [true, false]) { await tap('#raidTry', 300); await js(() => { __UI.t.intro = 0; document.getElementById('ringIntro').hidden = true; document.getElementById('captureRing').classList.remove('waiting'); }); await look('practice'); await tap('#btnPause'); await look('practice-pause'); await tap('#pauseGo');
          await js(won => { const b = __UI.t.battle; b.spent = 99900; b.maxCombo = 99; __UI.t.finish(won, 'fast', 12); }, won); await wait(50); await look('practice-end-' + won); await js(() => { const k = document.getElementById('advKey1'); k.disabled = false; k.click(); }); }
        await js(() => { RIFT_GAME.state.energy = 12; RIFT_GAME.state.adv.sta = 100; }); await tap('[data-raid="0"]'); await tap('#raidGo', 300); await js(() => { __UI.t.intro = 0; document.getElementById('ringIntro').hidden = true; document.getElementById('captureRing').classList.remove('waiting'); });
      }
      // One press with everything decided by the check: where the pointer is, what fires, how strong it is.
      const press = (o) => js(o => { const u = __UI, t = u.t, b = t.battle; u.hold = 0; t.rush = null; t.breakNow = false; document.querySelectorAll('.hit-pop').forEach(p => p.remove()); document.getElementById('ringBanner').hidden = true;
        if (o.hp) b.hp = Math.round(b.max * o.hp); u.combo = o.combo ?? 0; b.combo = o.combo ?? 0; b.comboL = b.comboR = o.lr ?? 0; b.charge = o.charge ?? 0; b.guard = o.guard ?? 0; b.parry = o.parry ?? 0; b.lives = 3; t.arcZone = o.zone || 'left';
        for (const k of ['burn', 'open', 'wide', 'slow', 'fever', 'vuln', 'sureCrit', 'lock', 'zap', 'steam', 'stew', 'boost', 'last']) b[k] = o.states ? 12 : 0; b.mark = o.states ? 'shock' : null;
        const real = b.press; if (t.boss?.play === 'colour') t.arcZone = 'purple'; b.press = (...a) => { const r = real.apply(b, a); return Object.assign(r, { crit: !!o.crit, fired: o.fired || [], all: !!o.all, chargeFull: !!o.full, chargeFired: !!o.fire, reacts: o.reacts || [] }); }; const hurt = b.hurt; if (o.dealt) b.hurt = () => { b.dealt = o.dealt; };
        u.angle = o.angle ?? 0; b.alternating = o.alt ? 2 : 0; b.lastRight = true; u.judgeBattle(o.hit !== false, !!o.sharp, false); b.press = real; b.hurt = hurt; }, o);
      for (const a of [0, 45, 90, 135, 180, 225, 270, 315]) { await press({ angle: a, crit: true, combo: 98, lr: 99, dealt: 12345, zone: 'purple', hp: .99 }); await look(`${n}-crit-${a}`); }
      for (const zone of ['left', 'right', 'purple']) { await press({ combo: 0, zone, hp: 1 }); await look(`${n}-zone-${zone}`); await press({ combo: 122, lr: 122, zone, hp: 1, sharp: true, dealt: 999 }); await look(`${n}-combo-${zone}`); }
      await press({ hit: false }); await look(n + '-miss'); await press({ hit: false, guard: 9 }); await look(n + '-guard'); await press({ hit: false, parry: 2, dealt: 999 }); await look(n + '-parry');
      if (!i) for (const s of names) { await press({ combo: 9, lr: 9, fired: [s], sharp: true, dealt: 1234 }); await look('skill-' + s); }
      if (!i) for (const k of await js(() => Object.keys(RIFT_ADVENTURE.REACTIONS))) { await press({ combo: 9, lr: 9, fired: long.slice(0, 3), reacts: [k], dealt: 1234 }); await look('react-' + k.replace('+', '-')); }
      // The boss's own game: its words, its marks, the fake arc.
      for (const zone of ['left', 'right']) { await js(z => { const t = __UI.t; t.arcZone = z; t.battle.venom = 12; t.battle.drip = .5; if (t.boss.twin) { t.fake = null; for (let k = 0; k < 60 && !t.fake; k++) __UI.placeArc(); } __UI.paintScore(); __UI.paintRing(); }, zone); await look(`${n}-play-${zone}`); }
      for (const note of ['bare', 'mend', 'fake', 'counter', 'clash']) { await js(note => { const A = RIFT_ADVENTURE, real = A.foePress; A.foePress = (...a) => Object.assign(real(...a), { note }); __UI.hold = 0; __UI.t.battle.lives = 3; __UI.judgeBattle(note === 'bare' || note === 'mend', false, false); A.foePress = real; }, note); await look(`${n}-note-${note}`); }
      await press({ combo: 9, lr: 9, fired: long, all: true, dealt: 1234 }); await look(n + '-all');
      await press({ combo: 9, lr: 9, fired: long.slice(0, 2), alt: true, sharp: true, dealt: 1234 }); await look(n + '-skills-2');
      await press({ combo: 9, lr: 9, fired: long, full: true, alt: true, states: true, guard: 9, dealt: 12345 }); await look(n + '-full-charge');
      await press({ combo: 9, lr: 9, fired: long.slice(0, 3), fire: true, states: true, dealt: 1234 }); await look(n + '-charge-skills');
      for (const [ph, hp] of [[2, .6], [3, .3]]) { await press({ hp, combo: 9, lr: 9, sharp: true }); await look(`${n}-phase-${ph}`); }
      await js(() => { __UI.travel = 400; __UI.paintPace(); }); await look(n + '-warn');
      await js(() => { const t = __UI.t; t.rush = null; __UI.beginRush(t, false); __UI.rush(10); }); await look(n + '-rush'); await js(() => { for (let i = 0; i < 28; i++) __UI.rushPress(__UI.t); __UI.t.rush.taps = 128; __UI.rush(110); __UI.rushPress(__UI.t); }); await look(n + '-rush-taps');
      await js(() => { __UI.t.rush = null; document.getElementById('captureRing').classList.remove('rushing'); });
      for (const lives of [2, 1]) { await js(v => { const b = __UI.t.battle; b.lives = v; b.guard = 3; __UI.paintScore(); }, lives); await look(n + '-lives-' + lives); }
      await js(i => { const b = __UI.t.battle; b.spent = 99900; b.maxCombo = 99; if (i === 1) b.hp = b.max * .02; __UI.t.finish(i !== 1, 'fast', 12); }, i); await wait(50); await look(n + '-end');
      await js(() => { const t = document.querySelector('.adv-card .adv-text'); t.innerHTML = t.innerHTML.repeat(8); }); await look(n + '-end-long');
      await js(() => { const k = document.getElementById('advKey1') || document.getElementById('advKey0'); k.disabled = false; k.click(); }); await js(() => { const k = document.getElementById('advKey0'); if (k?.offsetParent) { k.disabled = false; k.click(); } });
    }
  }
};
(async () => {
  const browser = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const queue = sizes.split(',').flatMap(size => Object.keys(PARTS).filter(p => !only || only.split(',').includes(p)).map(p => [size, p]));
  await Promise.all([1, 2, 3, 4].map(async () => { while (queue.length) { const [size, p] = queue.shift(); await part(browser, size, p, PARTS[p]); } }));
  const rows = [...found].map(([k, s]) => `${k}  [${s.length === sizes.split(',').length ? 'all sizes' : [...new Set(s)].join(' ')}]`).sort();
  fs.writeFileSync(`${out}/${lang}-report.txt`, rows.join('\n') + '\n');
  console.log(rows.join('\n')); errors.forEach(e => console.log('ERROR ' + e));
  console.log(`${seenScreens.size} screens, ${rows.length} findings, ${errors.length} errors (${lang})`);
  await browser.close(); process.exitCode = errors.length ? 1 : 0;
})();
