// Everything that opens must stay open: opens each page, sheet and fold with a real touch, then watches it for WATCH ms while the diner is
// busy (its pages are drawn again every second). Prints one line for each; exit code 1 when anything shut by itself or never opened.
// node tools/screens/stay-open.mjs [outDir] [zh|en] [url]
// Without a url it starts serve.mjs itself. Only a full run (tools/check.mjs --full) includes it; run it by name when your change touches what it plays.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { open, sleep, discard } from './cdp.mjs';
const [out = fs.mkdtempSync(path.join(os.tmpdir(), 'rift-open-')), lang = 'zh', given] = process.argv.slice(2), WATCH = 3500;
const here = path.dirname(fileURLToPath(import.meta.url)), port = 8200 + process.pid % 800, url = given || `http://127.0.0.1:${port}/`;
if (!given) { const server = spawn(process.execPath, [here + '/serve.mjs', path.join(here, '../..'), here + '/mock-cloud.js', port]); process.on('exit', () => server.kill()); await sleep(700); }
const p = await open({ out, lang, ios: true, url }), { js, s } = p, S = '__RIFT_TEST__.getState()', q = JSON.stringify;
let bad = 0, count = 0;
const seen = sel => `(() => { const e = document.querySelector(${q(sel)}); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; })()`;
async function tap(expr) {   // expr: gives the element
  await js(`document.querySelector('.ask-modal.open .rare [data-ask="yes"]')?.click()`);   // a rare find of a guest came up
  const at = await js(`(async () => { const e = ${expr}; if (!e) return null; e.scrollIntoView({ block: 'center' }); await new Promise(r => setTimeout(r, 150)); const f = ${expr}, b = f.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2, top = document.elementFromPoint(x, y); return { x, y, hit: f === top || f.contains(top) || !!top?.contains(f) || !!top?.closest('.key-touch'), by: top?.id || top?.className }; })()`);
  if (!at) return 'missing'; if (!at.hit) return 'covered by ' + at.by;
  await s('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at.x, y: at.y }] }); await sleep(60);
  await s('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); return '';
}
const el = sel => `document.querySelector(${q(sel)})`;
// name, what to tap, an expression that is true while it is open. Leaves it open.
async function check(name, target, isOpen, ms = WATCH) {
  count++;
  const err = await tap(target); if (err) { bad++; console.log('FAIL', name, '·', err); return false; }
  const r = await js(`(async () => { const t0 = performance.now(); let first = 0, shut = 0; while (performance.now() - t0 < ${ms}) { const on = !!(${isOpen}); if (on && !first) first = performance.now() - t0 || 1; if (!on && first) { shut = performance.now() - t0; break; } if (!on && performance.now() - t0 > 2500) break; await new Promise(r => setTimeout(r, 25)); } return { first: Math.ceil(first), shut: Math.ceil(shut) }; })()`);
  const fine = r?.first && !r.shut; if (!fine) { bad++; await p.shot('shut-' + bad); }
  console.log(fine ? 'ok  ' : 'FAIL', name, fine ? '' : r?.first ? `· shut by itself after ${r.shut} ms` : '· never opened'); return fine;
}
const page = async id => { const win = id.split(':')[0], key = { rest: 'btnRest', menu: 'btnMenu', kitchen: 'btnKitchen', trip: 'btnTrip', skills: 'btnCamp' }[win];
  if (!await js(`document.getElementById(${q(key)}).classList.contains('open')`)) await check('window ' + win, el('#' + key), seen('#drawer.open'));
  await check('page ' + id, el(`[data-page="${id}"]`), `document.querySelector('[data-page="${id}"]').classList.contains('active') && ${seen('#drawer.open')}`); };
const shut = async () => { if (await js(seen('#drawer.open'))) { await js(`document.getElementById('closeDrawer').click()`); await sleep(400); } };
// Every fold and every drop-down in a box.
async function folds(name, box) {
  const n = await js(`[...document.querySelectorAll(${q(box + ' details')})].filter(d => d.getClientRects().length).length`) || 0;
  const nth = i => `[...document.querySelectorAll(${q(box + ' details')})].filter(d => d.getClientRects().length)[${i}]`;
  for (let i = 0; i < n; i++) { const label = await js(`${nth(i)}.querySelector('summary').textContent.trim().slice(0, 24)`); if (await js(`${nth(i)}.open`)) continue; await check(`${name} fold ${label}`, nth(i) + `?.querySelector('summary')`, nth(i) + '?.open'); }
  // All at once: one more drawing must leave all of them open.
  if (n) { await sleep(1500); const left = await js(`[...document.querySelectorAll(${q(box + ' details')})].filter(d => d.getClientRects().length && !d.open).length`); count++; if (left) { bad++; console.log('FAIL', name, '·', left, 'of', n, 'folds shut after all were opened'); } else console.log('ok  ', name, 'all', n, 'folds open together'); }
  const k = await js(`[...document.querySelectorAll(${q(box + ' .drop-key')})].filter(d => d.getClientRects().length && !d.disabled).length`) || 0;
  for (let i = 0; i < k; i++) { await check(`${name} list ${i + 1}`, `[...document.querySelectorAll(${q(box + ' .drop-key')})].filter(d => d.getClientRects().length && !d.disabled)[${i}]`, seen('.drop-veil .drop-list')); await js(`document.querySelector('.drop-veil')?.click()`); await sleep(200); }
}
try {
  await p.enter();
  await js(`(() => { const s = ${S}, D = RIFT_DATA; s.gold = 5e6; s.open.all = true; s.guide.done = true; s.rep = 900; for (const id in D.ITEMS) if (!id.endsWith('__up')) s.vault[id] = 200; s.discoveredItems = Object.keys(D.ITEMS);
    const m = (uid, role, i, look) => ({ uid, id: uid, role, name: D.STAFF_NAMES[i][0], ico: 'x', spriteId: look, trait: _t('细心周到'), desc: '', skill: 4, staminaMax: 90, stamina: 60, mood: 90, loyalty: 90, wage: 30, hireFee: 1, hired: true, onDuty: true, shiftMorning: true, shiftEvening: true, greetBonus: .4 });
    s.staff.push(m('c1', 'chef', 0, 0), m('c2', 'chef', 1, 1), m('w1', 'waiter', 2, 2)); s.farmLv = 5; s.farmHalls = 2; s.exploreLv = 3;
    s.dishes.length = 0;   // the page opens at the first dish: here one of the player's own
    [['荧光玉米沙拉', { blue_corn: 1 }], ['炭烤牛肉', { rotten_beef: 1 }]].forEach(([name, materials], i) => { s.dishes.push({ id: 901 + i, name: _t.any(name), isUR: false, reqLevel: 1, steps: 1, edibleStars: 3, darkStars: 0, methods: ['flame'], utensils: [], materials }); s.menu[901 + i] = { active: true, price: 60 }; });
    for (const id of Object.keys(D.EQUIP_ITEMS).slice(0, 9)) s.adv.gearInv[id] = 1; s.adv.sp = 9;
    for (const id of ['crystal_crab', 'neon_eel', 'rotten_beef']) __RIFT_TEST__.addLoot(id, 1);
    window.busy = setInterval(() => { s.autoGatherSec = 1; }, 200); })()`);   // something changes every second, as in a diner full of guests
  await p.quiet();   // no card of the diner's story (story.js) may come in between
  await sleep(3000);
  await js(`void window.RIFT_ASK.text({ title: 'name', value: 'abc' }); setTimeout(() => window.RIFT_ASK.sure({ only: true, title: 'news' }), 600)`); await sleep(1500); count++;
  { const kept = await js(`document.querySelector('.ask-field')?.value`) === 'abc'; await js(`document.querySelector('.ask-modal [data-ask="no"]')?.click()`); await sleep(300); const then = await js(`document.querySelector('.ask-modal.open h3')?.textContent`) === 'news'; await js(`document.querySelector('.ask-modal [data-ask="yes"]')?.click()`); if (!kept || !then) bad++; console.log(kept && then ? 'ok  ' : 'FAIL', 'news waits for an open question'); }
  await check('gold in full', el('#goldTop'), seen('#goldFull'));
  for (const id of ['rest:upg', 'rest:hire', 'rest:crew']) { await page(id); await folds(id, '#drawer'); }
  await check('staff card', el('#restCrewPane .staff-card'), seen('#restCrewPane .staff-card')); await shut();
  await page('menu:price'); await folds('menu:price', '#tabMenu');
  await check('forget a dish', el('[data-drop-dish]'), seen('.drop-ask')); await check('dish picture', el('[data-zoom-dish]'), `document.querySelector('.dish-view, .dish-pic-view, .plate-view, [class*=zoom]')`); await js(`document.querySelector('.dish-view, .dish-pic-view, .plate-view')?.click()`);
  await page('menu:lab'); await folds('menu:lab', '#tabMenu'); await shut();
  for (const id of ['kitchen:tools', 'kitchen:stock', 'kitchen:market']) { await page(id); await folds(id, '#drawer'); if (id === 'kitchen:stock') await check('one material of the stock', el('[data-stock]'), seen('#restStockPane .vault-detail')); }
  await check('ordering page', el('[data-order-tab="1"]'), seen('.order-help')); await folds('ordering', '#drawer');
  await js(`${S}.staff = ${S}.staff.filter(m => m.role !== 'chef')`); await js(`document.querySelector('[data-order-tab=""]').click()`); await sleep(1500); await folds('market without a chef', '#drawer'); await shut();
  await check('daily', el('#btnDaily'), seen('#tabDaily')); await folds('daily', '#drawer'); await shut();
  for (const [name, key, box, x] of [['mail', '#btnMail', '#socialModal', 'closeSocial'], ['friends', '#btnFriends', '#socialModal', 'closeSocial'], ['me', '#btnMe', '#socialModal', 'closeSocial'], ['settings', '#btnAccount', '#accountModal', 'closeAccount'], ['help', '#restaurantView .help-btn', '#helpModal', 'helpClose']]) {
    if (!await js(`!!${el(key)}?.getClientRects().length`)) { console.log('skip', name); continue; }
    await check(name, el(key), seen(box + '.open'));
    if (name === 'mail') { await js(`document.querySelector('[data-mtab2="official"]')?.click()`); await sleep(300); if (await js(`!!document.querySelector('[data-mopen]')`)) await check('one mail', el('[data-mopen]'), seen('.mail-text')); }
    if (name === 'settings') for (const t of ['account', 'feedback', 'guide']) { await check('settings ' + t, el(`[data-atab=${t}]`), `document.querySelector('[data-atab=${t}]').classList.contains('active') && ${seen('#accountModal.open')}`); await folds('settings ' + t, '#accountModal'); }
    // The page 「餐厅故事」 and one of its cards: both stay open, the card gives the page back, the page shuts with its key.
    if (name === 'settings') {
      if (await check('story page', el('#accountModal #storyRow'), `${seen('#guideModal.open')} && document.querySelectorAll('#guideBody .story-row').length >= 19`)) {
        await check('story card', el('#guideBody [data-story="open"]'), seen('#storyModal.open'));
        count++; await tap(el('#storySkip')); await sleep(500);
        const back = await js(`${seen('#guideModal.open')} && !document.getElementById('storyModal').classList.contains('open')`); if (!back) bad++; console.log(back ? 'ok  ' : 'FAIL', 'story card gives the page back');
        await js(`document.getElementById('guideGo').click()`); await sleep(400);
      }
    }
    await js(`document.getElementById(${q(x)})?.click()`); await sleep(400);
  }
  await check('decorate', el('#btnEditLayout'), seen('#buildPanel')); await check('furniture list', el('#buildLift'), `document.getElementById('buildPanel').classList.contains('up')`); await js(`document.getElementById('btnBuildDone').click()`); await sleep(900);
  await js(`(() => { __RIFT_TEST__.traderNow(); const r = Math.random; Math.random = () => 0; try { __RIFT_TEST__.stepRestaurantTick(); } finally { Math.random = r; } })()`); await sleep(2500);
  if (await js(seen('#traderYes'))) { await check('trader', el('#traderYes'), seen('#merchantModal.open')); await js(`document.getElementById('closeMerchant').click()`); await sleep(400); } else console.log('skip trader');
  await js(`document.getElementById('btnCodex').click()`); await sleep(900);
  for (const key of ['btnCodexMat', 'btnCodexTool', 'btnCodexWar', 'btnCodexMore']) { await check('codex ' + key, el('#' + key), `document.getElementById('${key}').classList.contains('open')`); if (await js(`!!document.querySelector('[data-entry]')?.getClientRects().length`)) await check('codex entry of ' + key, el('[data-entry]'), seen('.vault-detail')); await folds(key, '#codexView'); }
  await js(`document.getElementById('btnFarm').click()`); await sleep(1000);
  for (const k of ['farmOrders', 'farmHalls', 'farmHelpers']) { await check('farm ' + k, el('#' + k), seen('#farmSheet')); await folds(k, '#farmSheet'); await js(`document.getElementById('closeFarm')?.click()`); await sleep(300); }
  await check('farm plot', el('#plot1'), seen('#farmSheet')); await folds('farm plot', '#farmSheet'); await js(`document.getElementById('closeFarm')?.click()`); await sleep(300);
  await js(`document.getElementById('btnModeMap').click()`); await sleep(1200);
  await js(`(() => { const s = ${S}, A = RIFT_ADVENTURE, k = A.bossKey(A.BOSSES[0].key, 0); s.bestTimes[k] = 50; s.bestGrades[k] = 'SS'; s.handWeek[k] = RIFT_EVENTS.weekOf(Date.now()); s.energy = 12; s.adv.raid = 0; s.adv.raidGrade = 0; document.getElementById('btnModeMap').click(); })()`); await sleep(900);
  await check('how many quick wins', el('#raidSweep'), seen('.sweep-pick')); await js(`document.getElementById('advKey1')?.click()`); await sleep(400);
  await check('weekly event', `document.querySelector('#raidEvent button') || document.getElementById('raidEvent')`, `document.querySelector('#socialModal.open, #advCard:not([hidden])')`); await js(`document.getElementById('closeSocial').click()`); await sleep(400);
  await check('boss ranks', el('#btnRankBoss'), seen('#socialModal.open')); await js(`document.getElementById('closeSocial').click()`); await sleep(400);
  for (const id of ['trip:stats', 'trip:gear', 'trip:store', 'trip:make']) { await page(id); await folds(id, '#drawer'); }
  // Both pages keep their card in the document: each must open its own and shut it with its own key.
  for (const [id, pane] of [['trip:store', '#tripStorePane'], ['trip:make', '#tripMakePane']]) { await page(id); await check('gear on ' + id, el(pane + ' .store-tile'), seen(pane + ' .store-detail'));
    if (id === 'trip:make') { count++; await tap(el(pane + ' .store-shut')); await sleep(300); if (await js(seen(pane + ' .store-detail'))) { bad++; console.log('FAIL the card on ' + id + ' does not shut'); } } }
  await shut();
  await page('skills:tree'); await check('skill', el('.tree-node'), seen('.tree-detail')); await page('skills:slots');
  if (await js(`!!document.querySelector('[data-trigger]:not([disabled])')`)) await check('trigger list', el('[data-trigger]'), seen('.trig-list')); await shut();
  await check('permit', el('#btnProbTable'), seen('#tabExplore')); await folds('permit', '#drawer');
  await tap(el('[data-permit="2"]')); await sleep(500); { const [all, on] = await js(`[document.querySelectorAll('#restExplorePane details').length, document.querySelectorAll('#restExplorePane details[open]').length]`); count++; const fine = all === on; if (!fine) bad++; console.log(fine ? 'ok  ' : 'FAIL', 'permit: another level keeps the folds', on + '/' + all); } await shut();
  await js(`document.getElementById('expedition').click()`); await sleep(1500);
  await check('storage box', el('#btnBag'), seen('#tabBag')); await check('field making', el('#btnField'), `document.getElementById('btnField').classList.contains('on')`); await tap(el('#btnField')); await sleep(300);
  if (await js(`!!document.querySelector('#tabBag [data-uid]')`)) await check('menu of a thing in the box', el('#tabBag [data-uid]'), seen('#itemMenu'));
} catch (e) { bad++; console.log('ERR', e.stack); }
finally { console.log(`${count} checked, ${bad} failed`); if (p.logs.length) console.log(p.logs.join('\n')); await p.close(); if (!bad && !process.argv[2]) discard(out); process.exit(bad ? 1 : 0); }
