// The ✕ on the tutorial bar above the dock stops it at once, and the bar goes away (human, 2026-12-25). Only in the opening it asks first.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/guide-stop-check.mjs <outDir> [zh|en]
import assert from 'node:assert/strict';
import { open, sleep } from './cdp.mjs';
const [out = 'shots/guide-stop', lang = 'zh'] = process.argv.slice(2);
const p = await open({ out, lang, ios: true });
const bar = `(() => { const b = document.getElementById('guideBar'), st = __RIFT_TEST__.getState(); return { shown: !b.hidden && !!b.offsetParent, ring: !document.getElementById('guideRing').hidden, off: !!st.guide.off, lesson: st.lessons.on || '', toast: document.getElementById('toast').textContent }; })()`;
try {
  await p.js(`localStorage.removeItem('rift_boss_look_picked')`);
  await p.click('btnEnterGame', 2500); await p.click('closeBossLook', 500); await sleep(800);
  await p.click('guideGo', 900); await p.click('guideGo', 900);   // the opening card, then the card of the first step
  let s = await p.js(bar);
  assert(s.shown && !s.off, 'the main quest bar is up: ' + JSON.stringify(s));
  await p.shot('guide-1-bar');
  // In the opening the ✕ asks first, and "go on" changes nothing.
  await p.click('.guide-x', 600); await p.shot('guide-1-ask'); await p.click('[data-ask="no"]', 600);
  s = await p.js(bar); assert(s.shown && !s.off, 'a slip on ✕ does no harm: ' + JSON.stringify(s));
  await p.js(`(() => { const g = __RIFT_TEST__.getState().guide; g.at[0] = 5; g.seen[1] = 0; })()`); await sleep(500);
  // A tutorial task on top of the main quest: one ✕ stops both, so the bar does not just change its words.
  await p.js(`(() => { const t = RIFT_LESSONS._test.ALL.find(t => t.count() < t.goal); __RIFT_TEST__.getState().lessons.on = t.id; })()`); await sleep(500);
  s = await p.js(bar); assert(s.shown && s.lesson, 'a tutorial task fills the bar');
  await p.click('.guide-x', 600);
  s = await p.js(bar);
  assert(!s.shown && !s.ring && s.off && !s.lesson && s.toast, 'one tap on ✕: bar and ring gone, both stopped: ' + JSON.stringify(s));
  await p.shot('guide-2-stopped');
  await sleep(1200); assert(!(await p.js(bar)).shown, 'it stays away');
  // Back on from the task page: the main quest row, then "go on".
  await p.click('btnLessons', 800); await p.click('[data-qtab="main"]', 500); await p.click('questRow', 800); await p.click('guideGo', 800);
  s = await p.js(bar); assert(s.shown && !s.off, 'the main quest can be taken up again: ' + JSON.stringify(s));
  assert.deepEqual(p.logs, []);
  console.log('Tutorial bar stop passed');
} finally { await p.close(); }
