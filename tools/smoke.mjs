// Plays the real game in a headless Chrome and fails on any script error, missing file or key that is not there.
//   node tools/smoke.mjs            needs Chrome (another place: CHROME=/path/to/chrome)
//   node tools/smoke-saves.mjs      the old saves only (part 2), for changes to numbers and to save conversions
// 1. A new player: every page opened, one fight.
// 2. Old saves (tests/saves, written by the versions they are named after): each loads, and nobody loses gold, fame, goods, dishes, staff or furniture.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';
import { open, sleep, discard } from './screens/cdp.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), faults = [], absent = new Set();
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json' };
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; if (p === '/sw.js') { r.writeHead(404); return r.end(); }
  fs.readFile(p === '/cloud-sync.js' ? path.join(root, 'tools/screens/mock-cloud.js') : path.join(root, p), (e, b) => { if (e && p !== '/favicon.ico') absent.add(p); r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' }); r.end(b); });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`, out = fs.mkdtempSync(path.join(os.tmpdir(), 'rift-smoke-'));
const game = async (name, play) => {
  const p = await open({ out, lang: 'zh', ios: true, url, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const press = async (sel, ms = 350) => { const there = await p.js(`(() => { const k = document.getElementById(${JSON.stringify(sel)}) || document.querySelector(${JSON.stringify(sel)}); k?.click(); return !!k; })()`); if (!there) faults.push(`${name}: no key ${sel}`); await sleep(ms); };
  try { await play(p, press); } catch (e) { faults.push(`${name}: ${e.message}`); }
  faults.push(...new Set(p.logs.map(l => `${name}: ${l.slice(0, 500)}`))); await p.close(); console.log(name, 'done');
  if (fs.readdirSync(out).length) faults.push(`${name}: the browser left files in ${out}`);
};
if (process.env.SMOKE !== 'saves') await game('new player', async (p, press) => {
  await p.enter(false);
  // Features open one at a time: a new diner shows none of the keys of a closed one. Then everything is opened, for the rest of this tour.
  const early = ['btnDuel', 'btnFriends', 'btnRankDiner', 'btnFarm', 'btnModeMap', 'btnMenu', 'btnKitchen'], shown = () => p.js(`${JSON.stringify(early)}.filter(id => document.getElementById(id)?.offsetParent).join()`);
  { const wrong = await shown(); if (wrong) faults.push('new player: keys of closed features are on show: ' + wrong); }
  await p.js(`RIFT_GAME.state.open.all = true; RIFT_GAME.hud()`);
  if (await shown() !== early.join()) faults.push('new player: keys missing once everything is open: ' + await shown());
  await p.js(`(() => { const s = __RIFT_TEST__.getState(); s.gold = 50000; s.rep = 400; document.getElementById('btnDemoSupply').click(); })()`); await sleep(1500);
  await press('btnAccount'); for (const t of ['feedback', 'screen', 'guide']) await press(`[data-atab=${t}]`);
  // The page 「餐厅故事」: every scene listed, one card opens and gives the page back, the page shuts.
  await press('storyRow', 600); if (!await p.js(`document.getElementById('guideModal').classList.contains('open') && document.querySelectorAll('#guideBody .story-row').length >= 19`)) faults.push('new player: no page of the diner story');
  await press('#guideBody [data-story="open"]', 600); if (!await p.js(`document.getElementById('storyModal').classList.contains('open')`)) faults.push('new player: a story card did not open');
  await press('storySkip', 600); if (!await p.js(`document.getElementById('guideModal').classList.contains('open') && !document.getElementById('storyModal').classList.contains('open')`)) faults.push('new player: the story card did not give the page back');
  await press('guideGo', 500); await press('closeAccount');
  for (const [key, pages] of [['btnRest', ['rest:upg', 'rest:hire', 'rest:crew']], ['btnMenu', ['menu:price', 'menu:lab']], ['btnKitchen', ['kitchen:tools', 'kitchen:market', 'kitchen:stock']]]) { await press(key); for (const t of pages) await press(`[data-page="${t}"]`); await press(key); }
  await press('btnCodex'); await press('.vault-card'); for (const key of ['btnCodexTool', 'btnCodexWar', 'btnCodexMore']) await press(key); await press('btnModeRest', 600);
  await press('btnDaily'); await press('btnDaily');
  // A name for the diner: one that cannot be used is asked for again, a good one stands on the sign and in the save.
  const write = async t => { await p.js(`document.querySelector('.ask-field').value = ${JSON.stringify(t)}`); await press('.ask-yes'); };
  await press('dinerSign'); await write('傻逼餐厅'); await write('星尘小馆'); if (await p.js(`document.getElementById('dinerSign').textContent.includes('星尘小馆') && JSON.parse(localStorage.getItem('rift_bistro_v7')).dinerName`) !== '星尘小馆') faults.push('new player: the diner got no name');
  await press('btnEditLayout', 900); await press('btnBuildDone', 700);
  // A finger across the board: a cut on a cut's page, a harmless drag on a tofu's page.
  const sees = sel => p.js(`!!document.querySelector(${JSON.stringify(sel)})?.getClientRects().length`), want = async (sel, yes, what) => { if (await sees(sel) !== yes) faults.push('GM: ' + what); };
  const swipe = async () => { await p.js(`(() => { const k = document.getElementById('duelPad'), r = document.getElementById('duelBoard').getBoundingClientRect(); for (const [type, x] of [['pointerdown', .02], ['pointermove', .3], ['pointermove', .7], ['pointermove', .98], ['pointerup', .98]]) k.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, clientX: r.left + r.width * x, clientY: r.top + r.height * .4 })); })()`); await sleep(200); };
  // A set for the own door, every piece placed or drawn, then a diner to challenge.
  await press('btnDuel', 500); await press('duelSet');
  // Nothing on the page of a door lies over anything else: the raised knife is the highest part of the board.
  await press('[data-dslot="3"]'); if (!await p.js(`(() => { const t = s => document.querySelector(s).getBoundingClientRect(); return t('.duel-say').bottom <= t('.duel-rival .ds-knife').top + 1 && t('#duelBoard').bottom <= t('#socialFoot').top; })()`)) faults.push('new player: the board of a door lies over the words or the keys'); await press('[data-dslot="0"]');
  await swipe(); await press('duelOk'); await press('duelFill'); await press('duelOk', 700); if (!await p.js('__RIFT_TEST__.getState().duel.set?.t.length === 9')) faults.push('new player: the duel set was not kept'); await press('[data-dfoe]', 700); await press('[data-dstake="50"]'); await press('duelLeave'); await press('closeSocial');
  // A slow machine may lose a swipe or open the show late: a cut is drawn again until its key is awake, and the key to skip is waited for.
  const awake = async (sel, sec, again) => { for (let i = 0; i < sec * 4; i++) { if (await p.js(`(k => !!k && !k.disabled && !!k.getClientRects().length)(document.querySelector(${JSON.stringify(sel)}))`)) return; await sleep(250); if (again && i % 4 === 3) await again(); } };
  const cutOk = async () => { await swipe(); await awake('#duelOk', 6, swipe); await press('duelOk', 700); }, throwOk = async () => { await awake('#duelOk', 6); await press('duelOk', 700); };
  // The practice that teaches it, for a player who is no GM: the words of each step, the show, a card without fame.
  await press('btnDuel', 500); await press('duelDrill'); for (let i = 0; i < 3; i++) { if (!await sees('.duel-coach')) faults.push('practice: no words in round ' + (i + 1)); await cutOk(); await throwOk(); }
  await awake('#duelSkip', 15); await sleep(5000); await press('duelSkip', 700); await press('duelStage', 900); if (!await p.js(`document.querySelector('.duel-end')?.textContent.includes('这是练习') && __RIFT_TEST__.getState().lessons.n.duel_try === 1`)) faults.push('practice: no end, or not counted'); await press('duelLeave', 700); await press('closeSocial');
  // GM: an ordinary account sees no trace. A GM account gets the page, and with its switch on a test diner to challenge.
  await press('btnAccount'); await want('[data-atab=gm]', false, 'an ordinary account sees the page');
  await p.js(`RIFT_DATA.GMS.push(RIFT_SOCIAL.code()); dispatchEvent(new CustomEvent('rift-cloud-change'))`); await want('[data-atab=gm]', true, 'the GM account does not see the page');
  await press('[data-atab=gm]'); await want('#gmGold', false, 'the switch is not off at first'); await press('gmToggle'); await want('#gmGold', true, 'the switch opens no tools'); await press('gmDuel', 700);
  // Where a tofu is thrown is where it comes down and is cut, turned the same way and in the same round, for both sides; the score follows the picture. Nothing is mirrored.
  const DUEL_PLACES = `(async () => {
    const T = RIFT_SOCIAL._test.duel._test, U = RIFT_DUEL, near = (a, b, by) => Math.abs(a - b) <= by, wrong = [], wait = ms => new Promise(r => setTimeout(r, ms));
    const mine = { c: [[300, 1900], [500, 2300], [1000, 2600]], t: [[430, -210, 170], [-380, 260, 640], [150, 420, 310]] }, theirs = { c: [[200, 1700], [800, 2500], [100, 2000]], t: [[-450, -160, 250], [330, 300, 520], [-120, -430, 80]] };
    if ([...mine.t, ...theirs.t].some(t => String(U.fit(t)) !== String(t)) || [...mine.c, ...theirs.c].some(c => !U.readCut(c))) return 'the test moves are not legal';
    // On the board of the player: the middle and the turn of what was put down.
    const middle = q => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width]; };
    T.edit('fight'); const seen = [];
    for (let i = 0; i < 3; i++) { T.kit = mine; T.pick(2 * i + 1); document.querySelectorAll('[data-dslot]')[2 * i + 1].click(); const b = middle('#duelBoard'), m = document.querySelector('#duelBoard>svg>.duel-tofu').getScreenCTM(); seen.push([(m.e - b[0]) / b[2] * 2460, (m.f - b[1]) / b[2] * 2460, Math.atan2(m.b, m.a) * 1800 / Math.PI]); }
    mine.t.forEach((t, i) => { if (!t.every((v, k) => near(v, seen[i][k], 12))) wrong.push('board ' + i + ': ' + t + ' shown at ' + seen[i].map(Math.round)); });
    const three = l => l.flatMap(x => [x, x, x]); T.testDoor().set = { v: 1, c: three(theirs.c), t: three(theirs.t) }; T.kit = mine;
    const shown = [], shares = [], real = Element.prototype.animate; Element.prototype.animate = function (f, o) { const a = real.call(this, f, o); if (this.matches('.ds-share')) shares.push(parseInt(this.textContent)); if (this.matches('.ds-tofu:not(.ghost,.bit,.half)') && f.at(-1).transform?.match(/^translate\\(.*rotate/) && !/scale\\((?!1\\))/.test(f.at(-1).transform)) { const m = new DOMMatrix(f.at(-1).transform), k = document.querySelector('.ds-sight svg').clientWidth / 2460; shown.push([m.e / k, m.f / k, (Math.atan2(m.b, m.a) * 1800 / Math.PI + 3600) % 3600]);
      // It turns one way only, from the hand to the place.
      const long = a.effect.getTiming().duration, turns = Array.from({ length: 25 }, (_, i) => { a.currentTime = long * i / 24.01; const n = new DOMMatrix(getComputedStyle(this).transform); return Math.atan2(n.b, n.a); }), steps = turns.slice(1).map((v, i) => Math.atan2(Math.sin(v - turns[i]), Math.cos(v - turns[i]))); a.currentTime = 0;
      if (steps.some(v => v > .01) === steps.some(v => v < -.01)) wrong.push('the tofu of throw ' + shown.length + ' turns back on its way'); } return a; };
    T.fight(); const film = T.film; for (let i = 0; i < 300 && shown.length < 6; i++) await wait(100); await wait(1600); Element.prototype.animate = real;
    [0, 1, 2].forEach(i => { for (const [who, cut, tofu, at, got] of [['player', mine.c[i], theirs.t[i], shown[2 * i], film.end.steps[i][0]], ['keeper', theirs.c[i], mine.t[i], shown[2 * i + 1], film.end.steps[i][1]]]) {
      if (!at || !tofu.every((v, k) => near(v, at[k], 12))) wrong.push(who + ' cuts in round ' + (i + 1) + ': ' + tofu + ' shown at ' + at?.map(Math.round));
      else { const pic = U.points(cut, U.fit(at.map(Math.round))); if (!near(pic, got, 4) || U.points(cut, tofu) !== got) wrong.push(who + ' round ' + (i + 1) + ' scored ' + got + ', the picture says ' + pic); } } });
    // The shares beside the halves say the same as the score.
    const hits = film.end.steps.flat().filter(Boolean); if (shares.length !== 2 * hits.length || hits.some((n, i) => shares[2 * i] + shares[2 * i + 1] !== 100 || Math.abs(2 * Math.min(shares[2 * i], shares[2 * i + 1]) - n) > 1)) wrong.push('shares ' + shares + ' for ' + hits);
    return wrong.join('; ') || 'ok ' + film.end.steps.join(' / ');
  })()`;
  await press('duelTestSet'); await press('duelFill'); await press('duelOk', 700); await press('duelTest'); await press('duelGo'); for (let i = 0; i < 6; i++) { await swipe(); await press('duelOk', 700); }
  await sleep(5500); await press('duelSkip', 700); if (!await sees('#duelStage .end-show')) faults.push('GM: no win or lose scene after the skip'); await press('duelStage', 900);
  if (!await p.js(`document.querySelector('.duel-end')?.textContent.includes('测试赛')`)) faults.push('GM: the test duel had no end'); await press('duelLeave', 700); if (await sees('#duelStage')) faults.push('GM: the show does not close'); await press('duelTest'); const places = await p.js(DUEL_PLACES); console.log('duel places', places); if (!/^ok/.test(places)) faults.push('duel: ' + places); await press('duelSkip', 700); await press('duelStage', 900); await press('duelLeave', 700); await press('closeSocial');
  await press('btnAccount'); await press('[data-atab=gm]'); await press('gmToggle'); await press('closeAccount'); await press('btnDuel', 500); await want('#duelTestSet', false, 'the switch is off, the test diner is still there'); await press('closeSocial');
  for (const key of ['btnMail', 'btnFriends']) { await press(key, 700); await press('closeSocial'); }
  await press('btnModeMap'); await press('expedition', 1500); await press('btnBag'); await press('btnBag'); await press('btnFarm', 600); await press('plot1'); await press('closeFarm');
  await press('btnModeMap', 600); await press('btnTrip', 600); for (const t of ['gear', 'store', 'make']) await press(`[data-page="trip:${t}"]`); await press('btnTrip');
  // Explore page: event, cruise, bosses; every event boss stands at least 26 px out of its card; and every boss is big enough for its feet (97% down the picture) to go below its card.
  const odd = await p.js(`(async () => { const top = id => document.getElementById(id).getBoundingClientRect().top, bad = top('raidEvent') < top('expedition') && top('expedition') < top('raid') ? [] : ['order of the cards'];
    for (let i = 0; i < 5; i++) { document.querySelector('[data-raid="' + i + '"]').click(); await new Promise(r => setTimeout(r, 300)); const c = document.querySelector('.route-card.raid').getBoundingClientRect(), s = document.querySelector('.route-card.raid .game-sprite').getBoundingClientRect(); if (s.top + s.height * .97 < c.bottom) bad.push('boss ' + i + ' shows its feet'); } const ev = document.getElementById('raidEvent'), pic = ev.querySelector('.game-sprite'), was = ev.dataset.boss, high = () => ev.getBoundingClientRect().top - pic.getBoundingClientRect().top - .03 * parseFloat(getComputedStyle(pic, '::before').height);
    for (const b of ['boss', 'boss2', 'boss3', 'boss4', 'boss5']) { ev.dataset.boss = b; if (high() < 26) bad.push('event ' + b + ' stands only ' + Math.round(high()) + ' px out of its card'); } ev.dataset.boss = was; return bad.join(', '); })()`);
  if (odd !== '') faults.push('explore page: ' + odd);
  await press('[data-raid="0"]'); await press('raidGo', 1500);
  if (!await p.js(`!!document.getElementById('rightPad') && !!__RIFT_TEST__.fight()`)) faults.push('new player: the fight did not open'); await sleep(3000);
  await p.js(`(async () => { for (let i = 0; i < 60; i++) { const k = document.getElementById(i % 2 ? 'rightPad' : 'triggerPad'); if (!k) break; k.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, isPrimary: true, button: 0 })); await new Promise(r => setTimeout(r, 130)); } })()`);
  await sleep(2500);
});
const worth = `(() => { const s = __RIFT_TEST__.getState(), sum = o => Object.values(o || {}).reduce((n, v) => n + (+v || 0), 0); return JSON.stringify({ gold: s.gold, fame: s.rep, goods: sum(s.vault), dishes: s.dishes.length, staff: s.staff.length, furniture: s.layout.length + sum(s.furnitureInv), gear: [s.adv.equipBag, s.adv.gearWait || []].flat().length + sum(s.adv.gearInv) + Object.values(s.adv.equip).filter(id => RIFT_DATA.EQUIP_ITEMS[id]).length }); })()`;
for (const file of fs.readdirSync(path.join(root, 'tests/saves')).filter(f => f.endsWith('.json')).sort()) {
  const save = JSON.parse(fs.readFileSync(path.join(root, 'tests/saves', file), 'utf8')), sum = o => Object.values(o || {}).reduce((n, v) => n + (+v || 0), 0);
  await game('save ' + file, async p => {
    save.seenAt = await p.js('Date.now()');
    // Written before any script of the game runs, or the game now open would put its own save back.
    const { identifier } = await p.s('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('rift_bistro_v7', ${JSON.stringify(JSON.stringify(save))})` });
    await p.s('Page.navigate', { url }); await sleep(2500); await p.s('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    const now = JSON.parse(await p.js(worth)), was = { gold: save.gold, fame: save.rep, goods: sum(save.vault), dishes: save.dishes.length, staff: save.staff?.length || 0, furniture: save.layout.length + sum(save.furnitureInv), gear: (save.adv?.equipBag?.length || 0) + sum(save.adv?.gearInv) };
    for (const k in was) if (!(now[k] >= was[k] * (k === 'goods' ? .95 : k === 'gold' ? .97 : k === 'fame' ? .99 : 1))) faults.push(`save ${file}: ${k} ${was[k]} -> ${now[k]}`);   // the diner is open: wages, a delivery and a meal may come first
    await p.enter(); await sleep(1500);
  });
}
server.close(); discard(out);
for (const f of absent) faults.push('missing file ' + f);
if (faults.length) { console.error('\n' + faults.join('\n')); process.exit(1); }
console.log('smoke ok'); process.exit(0);
