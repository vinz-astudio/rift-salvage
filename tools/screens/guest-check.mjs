// A guest sees every feature that needs an account, is led to Google, and comes back to that feature.
//   node tools/screens/guest-check.mjs [outDir] [zh|en] [width] [height]      needs Chrome (another place: CHROME=/path/to/chrome)
import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { open, sleep, discard } from './cdp.mjs';
const [out = fs.mkdtempSync(path.join(os.tmpdir(), 'rift-guest-')), lang = 'zh', width = 390, height = 844] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url)), port = 8200 + process.pid % 700, url = `http://127.0.0.1:${port}/`;
const server = spawn(process.execPath, [here + '/serve.mjs', path.join(here, '../..'), here + '/mock-cloud.js', port]); process.on('exit', () => server.kill()); await sleep(700);

const seen = sel => `!!document.querySelector(${JSON.stringify(sel)})?.getClientRects().length`;
// A press where a finger would land: what lies on top gets it (.key-touch only gives an iPhone its buzz).
const tap = async (p, sel, ms = 500) => {
  const hit = await p.js(`(() => { const k = document.querySelector(${JSON.stringify(sel)}); if (!k) return 'missing'; k.scrollIntoView({ block: 'nearest' }); const r = k.getBoundingClientRect(), top = document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2).find(e => !e.closest('.key-touch')); if (!k.contains(top)) return 'covered by ' + (top?.id || top?.className); top.click(); return ''; })()`);
  assert.equal(hit, '', sel + ' ' + hit); await sleep(ms);
};
const until = async (p, expr, what) => { for (let i = 0; i < 200; i++) { if (await p.js(expr)) return; await sleep(150); } await p.shot('failed'); assert.fail(what); };
// kind: see mock-cloud.js. copyGold: gold in the progress that the account already holds.
async function guest(kind, play) {
  const p = await open({ out, lang, ios: true, width: +width, height: +height, url });
  const ready = () => until(p, `!window.__BEFORE_RELOAD && document.readyState === 'complete' && !!window.__RIFT_TEST__`, 'the game did not load');
  try {
    await ready();
    await p.js(`localStorage.setItem('mock_guest', '${kind}')`);
    if (kind === 'old') await p.js(`(() => { const s = JSON.parse(JSON.stringify(__RIFT_TEST__.getState())); Object.assign(s, { gold: 777777, bossPicked: true }); s.guide.off = true; localStorage.setItem('mock_copy', JSON.stringify({ stateJson: JSON.stringify(s), account: { nickname: 'Old' }, updatedAt: 1000, rev: 'x', revAt: 1000, line: 'x', play: 'x', summary: { gold: 777777, rep: 5, exploreLv: 1 } })); })()`);
    await p.js('window.__BEFORE_RELOAD = true'); await p.s('Page.reload'); await sleep(2500); await ready(); await p.enter();
    await p.js(`(() => { const s = __RIFT_TEST__.getState(); s.gold = 4321; s.open.all = true; if (s.social?.mail) s.social.mail = []; s.floor = RIFT_DATA.FLOORS.length - 1; s.rep = 50; document.dispatchEvent(new Event('pointerdown', { bubbles: true })); RIFT_GAME.save(); })()`);
    await p.quiet();   // the last floor has reached every scene of the diner's story: none of them may stand in the way
    await play(p); assert.deepEqual(p.logs, []);
  } finally { await p.close(); }
}
const PLACES = {
  stroll: { go: ['#btnStroll'], key: '#joinGo', there: seen('#visitBar') + ` && !${seen('#socialModal.open')}` },
  friends: { go: ['#btnFriends'], key: '#joinGo', there: seen('#friendIdInput') },
  duel: { go: ['#btnDuel'], key: '#joinGo', there: seen('#duelDrill') },
  board: { go: ['#btnRankDiner'], key: '#rankSign', there: seen('#rankMine') },
  event: { go: ['#btnModeMap', '#raidEvent'], key: '#eventSign', there: `!${seen('#eventSign')} && ` + seen('[data-eall]') },
  mail: { go: ['#btnMail', '[data-mtab2=player]'], key: '#mailSign', there: seen('[data-mtab2=player].active') + ` && !${seen('#mailSign')}` }
};
const into = async (p, x) => { for (const k of x.go) await tap(p, k, 700); };
const jobs = [
  // Every feature with a new account: straight in, with the guest's own progress.
  ...Object.entries(PLACES).map(([name, x]) => () => guest('new', async p => {
    await into(p, x); await p.shot('join-' + name);
    await tap(p, x.key); await until(p, x.there, name + ': not brought back'); await p.shot('back-' + name);
    assert.equal(await p.js('__RIFT_TEST__.getState().gold >= 4321 && __RIFT_TEST__.getState().gold < 700000'), true, name + ': the progress changed');
    assert(!await p.js(seen('#langModal.open')), 'no question about the language on the way'); assert.equal(await p.js(`localStorage.getItem('rift_way_back')`), null);
  })),
  // Giving up at Google: still on the page, and nobody is pulled anywhere later.
  () => guest('no', async p => { await into(p, PLACES.duel); await tap(p, '#joinGo', 1200); assert(await p.js(seen('#joinGo:not(:disabled)'))); assert.equal(await p.js(`localStorage.getItem('rift_way_back')`), null); await tap(p, '#closeSocial'); assert(!await p.js(seen('#socialModal.open'))); }),
  // The account holds other progress: the player chooses first. Taking the account's loads the page again, and the way back survives that.
  () => guest('old', async p => {
    await into(p, PLACES.duel); await tap(p, '#joinGo'); await until(p, seen('#btnUseCloudSave'), 'no question which progress'); await p.shot('choose');
    assert(!await p.js(seen('#duelDrill')), 'the feature opened before the choice');
    await tap(p, '#btnUseCloudSave'); await tap(p, '[data-ask=yes]', 3500);
    await until(p, seen('#btnEnterGame'), 'the page did not load again'); await tap(p, '#btnEnterGame', 1500); await p.quiet(); await until(p, PLACES.duel.there, 'not brought back after the reload');
    assert(await p.js('__RIFT_TEST__.getState().gold >= 777777'), 'the progress of the account');
  }),
  () => guest('old', async p => {
    await into(p, PLACES.duel); await tap(p, '#joinGo'); await until(p, seen('#btnKeepLocalSave'), 'no question which progress');
    await tap(p, '#btnKeepLocalSave'); await tap(p, '[data-ask=yes]'); await until(p, PLACES.duel.there, 'not brought back after keeping this device');
    assert(await p.js('__RIFT_TEST__.getState().gold < 700000'), 'the progress of this device');
  })
];
const n = jobs.length, faults = [];
await Promise.all([1, 2, 3].map(async () => { while (jobs.length) { const i = n - jobs.length, job = jobs.shift(); await job().catch(e => faults.push(`${i}: ${e.message}`)); } }));
if (faults.length) { console.error(faults.join('\n')); process.exit(1); }
if (!process.argv[2]) discard(out);   // a folder of our own making: its pictures are only needed when something failed
console.log(`Guests passed: ${n} ways` + (process.argv[2] ? `, pictures in ${out}` : '')); process.exit(0);
