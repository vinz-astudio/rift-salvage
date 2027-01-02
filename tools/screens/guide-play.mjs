// Plays the main quest as a new player would, in the Chrome of cdp.mjs: presses what the light is on, reads every talk, claims every reward.
// node tools/screens/guide-play.mjs <outDir> [zh|en] [390x844] [sets in the order of the levels that open them, e.g. 0321: opening, factory, expedition, staff]
// It starts serve.mjs itself. Only a full run (tools/check.mjs --full) includes it; run it by name when your change touches what it plays.
// Helped along, so it ends in minutes: fights are won at once, gold is given where a step waits for it, crops ripen in seconds.
// It fails when a target is cut off, when the light is not on what a press would hit, or when the quest stops.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { open, sleep, discard } from './cdp.mjs';
const [out = fs.mkdtempSync(path.join(os.tmpdir(), 'rift-guide-')), lang = 'zh', size = '390x844', from = '0321'] = process.argv.slice(2), [w, h] = size.split('x').map(Number);
const here = path.dirname(fileURLToPath(import.meta.url)), port = 9100 + process.pid % 800, url = `http://127.0.0.1:${port}/`, server = spawn(process.execPath, [here + '/serve.mjs', path.join(here, '../..'), here + '/mock-cloud.js', port]);
process.on('exit', () => server.kill()); await sleep(700);
fs.mkdirSync(out, { recursive: true }); for (const f of fs.readdirSync(out)) if (f.startsWith(lang + '-g')) fs.unlinkSync(out + '/' + f);
const p = await open({ out, lang, ios: true, width: w, height: h, url, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), { js } = p, bad = [];
let no = 0; const shot = k => p.shot('g' + String(++no).padStart(3, '0') + '-' + k.replace(/[^\w-]/g, '').slice(0, 30));
const mouse = (type, [x, y]) => p.s('Input.dispatchTouchEvent', { type: { mousePressed: 'touchStart', mouseMoved: 'touchMove', mouseReleased: 'touchEnd' }[type], touchPoints: type === 'mouseReleased' ? [] : [{ x, y }] }), tap = async at => { await mouse('mousePressed', at); await sleep(50); await mouse('mouseReleased', at); };
await p.click('btnEnterGame', 2500); await p.click('confirmBossLook', 700); await sleep(600);
const sets = [...from].map(Number), KEYS = ['btnModeRest', 'btnModeRest', 'btnModeMap', 'btnFarm'], SIZE = [5, 9, 11, 13];
// Begun at a later set: a diner of the level that opens it, loaded again so that the gifts of its levels are handed out.
if (sets[0]) { await js(`(() => { const s = RIFT_GAME.state; s.guide.at[0] = 5; s.floor = ${[0, 3, 2, 1][sets[0]]}; s.gold = 700; RIFT_GAME.save(); setTimeout(() => location.reload(), 50); })()`); await sleep(2500); await p.click('btnEnterGame', 2500); await sleep(600); }
let set = sets.shift(); if (set) await js(`document.getElementById('${KEYS[set]}').click()`);
const look = `(() => { const $ = id => document.getElementById(id), S = RIFT_GAME.state, g = S.guide, T = RIFT_GUIDE._test, ch = T.here(), r = $('guideRing'), q = r.getBoundingClientRect(), bar = $('guideBar');
  for (const f of S.farm || []) if (f.end > Date.now() + 5000 && !f.auto && g.at[3] !== 10) f.end = Date.now() + 3000;
  const el = T.aim && !r.hidden && T.find(T.aim), b = el && el.getBoundingClientRect(), mid = [q.x + q.width / 2, q.y + q.height / 2], hit = el && document.elementsFromPoint(...mid).find(x => !x.closest('#guideVeil, #guideRing, #guideTalk, #guideCatch, #toast'));
  return { story: $('storyModal').classList.contains('open'), at: ch < 0 ? '-' : T.SETS[ch][g.at[ch]].id, sets: g.at, done: g.done, card: $('guideModal').classList.contains('open'), news: !!document.querySelector('.ask-modal.open'), ok: bar.classList.contains('ok') && !bar.hidden, bar: bar.hidden ? '' : bar.innerText.replace(/\\s+/g, ' '), ring: r.hidden ? null : mid,
    dark: !$('guideVeil').hidden, cut: b ? Math.round(Math.max(q.top + 4 - b.top, b.bottom - q.bottom + 4, 0)) : 0, high: b ? Math.round(b.height) : 0, miss: el && hit && !el.contains(hit) && !hit.contains(el) && !hit.closest('.key-wrap, .tap-pad')?.contains(el) ? hit.id || hit.className : '', fight: RIFT_GAME.fighting, aim: T.aim, gold: S.gold, talk: T.talk && { id: T.talk.id, i: T.talk.i, n: T.talk.pages.length, text: $('guideTalk').querySelector('p').textContent } }; })()`;
const WIN = `window.__WIN?.()`;   // serve.mjs puts it into app.js
let last = '', same = 0, fought = 0, told = 0, moved = '', movedAt = 0, told10 = 0; const seen = new Set(), t0 = Date.now();
for (let i = 0; i < 2500 && Date.now() - t0 < 900000; i++) {
  const s = await js(look); if (!s) { bad.push('no answer from the page'); break; }
  // A stall that ends by itself prints nothing otherwise: after 20 s without a new line, say what is on the page, every 10 s.
  if (s.at + s.bar + s.aim !== moved) { moved = s.at + s.bar + s.aim; movedAt = Date.now(); told10 = 0; }
  else if (Date.now() - movedAt > 20000 + told10 * 10000) { told10++; console.log('   stalled ' + JSON.stringify({ at: s.at, ok: s.ok, fight: s.fight, aim: s.aim, ring: !!s.ring }) + ' ' + await js(`JSON.stringify({ open: [...document.querySelectorAll('.merchant-modal.open, .ask-modal.open, .loot-card, .adv-card, .away-card, #stageBox')].filter(x => x.offsetParent && !x.hidden).map(x => (x.id || x.className) + ': ' + x.innerText.replace(/\\s+/g, ' ').slice(0, 80)), cap: document.getElementById('captureRing')?.className, pace: document.getElementById('capPaceTxt')?.textContent, key: document.getElementById('triggerPad')?.textContent, window: RIFT_GAME.window, page: RIFT_GAME.page })`)); }
  // A card of the diner's story (story.js) comes in between: this is the quest, so it is skipped, as a player in a hurry would.
  if (s.story) { await js(`document.getElementById('storySkip').click()`); await sleep(300); told++; same = 0; continue; }
  if (!s.card && !s.talk && s.sets[set] >= SIZE[set]) {
    if (!sets.length) break;
    set = sets.shift(); console.log('--- set ' + set); await js(`(() => { if (RIFT_GAME.editMode) btnBuildDone.click(); if (RIFT_GAME.window) closeDrawer.click(); })()`); await sleep(300); await js(`document.getElementById('${KEYS[set]}').click()`); await sleep(500); continue;
  }
  // A rare find is luck: its card may come at any moment. Take it, as a player would, and look again.
  if (s.news) { await js(`document.querySelector('.ask-modal.open [data-ask="yes"]')?.click()`); await sleep(250); last = ''; continue; }
  // A machine that stops for over a minute brings the card of what the diner did meanwhile (runClock). A player closes it.
  if (await js(`(() => { const c = document.getElementById('awayCard'); if (!c || c.hidden) return false; document.getElementById('awayClose').click(); return true; })()`)) { console.log('   closed the away card'); await sleep(300); same = 0; continue; }
  if (s.talk) { await sleep(120); await shot(`${s.at}-talk-${s.talk.id}-${s.talk.i}`); console.log(`   “${s.talk.id} ${s.talk.i + 1}/${s.talk.n}: ${s.talk.text}”` + (s.ring ? '' : ' (no light)')); await js(`talkNext.click()`); await sleep(250); same = 0; continue; }
  const line = s.at + ' ' + s.bar + ' -> ' + s.aim;
  if (line !== last && s.bar) { console.log(((Date.now() - t0) / 1000).toFixed(0) + 's ' + line + (s.dark ? ' [dark]' : '')); last = line; same = 0; if (!s.card) { await sleep(300); let z = await js(look); if (z.cut > 5) { await sleep(900); z = await js(look); }   /* a slow machine may still be sliding the panel in */ if (z.aim === s.aim && z.ring && !z.news && !seen.has(z.at + z.aim)) { seen.add(z.at + z.aim); await shot(z.at + z.aim); if (z.cut > 5 + z.high * .08 && z.high < h * .5) bad.push(`${z.at} ${z.aim}: ${z.cut}px of ${z.high} cut off`); if (z.miss) bad.push(`${z.at} ${z.aim}: a press hits ${z.miss}`); } continue; } } else same++;
  if (s.card) { await shot(s.at + '-card'); await js('guideGo.click()'); await sleep(400); if (s.done) break; same = 0; continue; }
  if (await js(`(() => { const c = document.querySelector('.loot-card'), k = c?.querySelector('button:not(:disabled)'); if (!c?.offsetParent) return false; k?.click(); return true; })()`)) { await sleep(350); continue; }
  if (s.ok && await js(`(() => { const k = document.querySelector('#advCard:not([hidden]) button:last-child'); k?.click(); return !!k; })()`)) { await sleep(400); continue; }
  if (s.ok) { await js('guideBar.click()'); await sleep(400); continue; }
  if (s.fight) { same = 0; await js(`(() => { const k = document.querySelector('.adv-card:not([hidden]) button:last-child'); if (k) k.click(); })()`); await js(WIN); await sleep(140); if (++fought > 900) { bad.push('stuck in a fight at ' + s.at, await js(`'  on the page: ' + JSON.stringify({ hidden: document.hidden, open: [...document.querySelectorAll('.merchant-modal.open, .ask-modal.open, .loot-card, .adv-card')].filter(x => x.offsetParent).map(x => x.id || x.className), window: RIFT_GAME.window, page: RIFT_GAME.page, ring: document.getElementById('captureRing')?.className, cap: document.getElementById('capPaceTxt')?.textContent, key: document.getElementById('triggerPad')?.textContent })`)); await shot('stuck'); break; } continue; }
  if (['upgrade', 'floor', 'floor2', 'floor3', 'hire', 'crew', 'pot', 'helper', 'stock'].includes(s.at) && !s.ring && s.gold < 2500) { await js(`(() => { RIFT_GAME.state.gold = 2600; RIFT_GAME.hud(); })()`); await sleep(300); continue; }
  if (s.at === 'swap' && !s.ring) await js(`(() => { const s = RIFT_GAME.state; s.vault.p_rotten_leaf = Math.max(s.vault.p_rotten_leaf || 0, ...(s.swaps?.list || []).map(o => o.feed)); document.getElementById('closeFarm')?.click(); })()`);
  if (s.at === 'daily' && !s.ring) await js(`(() => { const q = RIFT_GAME.state.daily.quests[0]; q.prog = q.target; })()`);
  if (s.at === 'earn') await js(`RIFT_GAME.state.guide.n.earn_gold = 10000`);
  if (s.at === 'floor4' && s.gold < 45000) await js(`(() => { RIFT_GAME.state.gold = 46000; RIFT_GAME.hud(); })()`);
  if (['guest', 'floor'].includes(s.at) && !s.ring) await js(`(() => { for (let k = 0; k < 6; k++) __RIFT_TEST__.stepRestaurantTick(); })()`);   // the wait for guests, in fast motion
  if (s.ring) {
    if (s.aim === '#btnLabRun' && !await js(`!!document.querySelector('#btnLabRun.running')`)) { await tap(s.ring); await sleep(s.at === 'soup' ? 3700 : 850); if (!no || !seen.has('run' + s.at)) { seen.add('run' + s.at); } await tap(s.ring); }
    else if (s.aim === '#buildTray .ready') { const f = s.at === 'moss' ? [.08 + .11 * (same * 3 % 8), .29 + .03 * (same % 5)] : [[.42, .33], [.55, .36], [.35, .36], [.5, .4]][same % 4]; await mouse('mousePressed', s.ring); await sleep(350); for (let k = 1; k < 9; k++) { await mouse('mouseMoved', [s.ring[0] + (w * f[0] - s.ring[0]) * k / 8, s.ring[1] + (h * f[1] - s.ring[1]) * k / 8]); await sleep(20); } await sleep(150); await mouse('mouseReleased', [w * f[0], h * f[1]]); }
    else if (s.aim === '.raid-keys') await js('raidGo.click()');
    else await tap(s.ring);
  } else { const k = await js(`(() => { const b = [...document.querySelectorAll('.adv-card:not([hidden]) button, .loot-card button, #stageBox button')].filter(x => x.offsetParent && !x.disabled); if (b.length) { b.at(-1).click(); return b.at(-1).innerText; } })()`); if (k) console.log('   pressed ' + k); }
  await sleep(450);
  if (s.at === '-' && same === 3) await js(`(() => { const ch = ${JSON.stringify(SIZE)}.findIndex((n, c) => RIFT_GAME.state.guide.at[c] < n); if (ch >= 0) document.getElementById(${JSON.stringify(KEYS)}[ch]).click(); })()`);   // a set is over here: on to a place with one that is not
  if (same > (['guest', 'floor', 'daily', 'crew'].includes(s.at) ? 200 : 25)) { bad.push('stuck at ' + line, await js(`'  on the page: ' + JSON.stringify({ hidden: document.hidden, open: [...document.querySelectorAll('.merchant-modal.open, .ask-modal.open, .loot-card, .adv-card')].filter(x => x.offsetParent).map(x => x.id || x.className), window: RIFT_GAME.window, page: RIFT_GAME.page })`)); await shot('stuck'); break; }
}
console.log(await js('JSON.stringify(RIFT_GAME.state.guide)'), told + ' story cards skipped'); bad.push(...p.logs.map(l => l.slice(0, 300))); await p.close();
if (!bad.length && !process.argv[2]) discard(out);   // pictures in a folder of our own making are only needed when something failed
console.log(bad.length ? 'FAULTS\n' + bad.join('\n') : 'guide played through, no faults'); process.exit(bad.length ? 1 : 0);
