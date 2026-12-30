// Claiming a reward keeps the list where it is: no jump back to the top (human, 2026-12-25).
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/claim-check.mjs <outDir> [zh|en]
import assert from 'node:assert/strict';
import { open } from './cdp.mjs';
const [out = 'shots/claim', lang = 'zh'] = process.argv.slice(2);
const p = await open({ out, lang, ios: true, height: 700 });
const wait = 'await new Promise(r => setTimeout(r, 300))';
try {
  await p.enter();
  // Daily quests: all done, scrolled to the bottom, the last one claimed.
  await p.js(`__RIFT_TEST__.getState().daily.quests.forEach(q => { q.prog = q.target; q.claimed = false; })`);
  await p.click('btnDaily', 800);
  const daily = await p.js(`(async () => { const box = document.getElementById('tabDaily'); box.scrollTop = 1e6; ${wait}; const before = box.scrollTop;
    [...document.querySelectorAll('[data-dq]:not([disabled])')].at(-1).click(); ${wait}; return { before, after: box.scrollTop, end: box.scrollHeight - box.clientHeight }; })()`);
  assert(daily.before > 0 && daily.after === Math.min(daily.before, daily.end),   // a claimed row may be a line shorter
    'daily: ' + JSON.stringify(daily));
  // Tutorial tasks: every task of the first topic reached, the list scrolled, a row in the middle claimed.
  const lesson = await p.js(`(async () => { const topic = RIFT_LESSONS._test.TOPICS[0]; topic.levels.flat().forEach(t => { t.count = () => 1e9; });
    RIFT_LESSONS.openTopic(topic.id); ${wait}; const box = document.getElementById('guideBody'); box.scrollTop = 250; ${wait};
    const key = [...box.querySelectorAll('[data-lesson]')][3], id = key.dataset.lesson, y0 = key.closest('li').getBoundingClientRect().top; key.click(); ${wait};
    return { scroll: box.scrollTop, y0, y1: box.querySelector("[data-row='" + id + "']").getBoundingClientRect().top }; })()`);
  assert(lesson.scroll > 0 && Math.abs(lesson.y1 - lesson.y0) < 2, 'tutorial tasks: ' + JSON.stringify(lesson));
  await p.shot('claim-lesson');
  // Claimed from the bar while the page is closed: it opens at the top, with the news line in sight.
  const fromBar = await p.js(`(async () => { const L = RIFT_LESSONS, box = document.getElementById('guideBody'), t = L._test.TOPICS[0].levels.flat().filter(t => !__RIFT_TEST__.getState().lessons.got.includes(t.id))[1];
    document.getElementById('guideModal').classList.remove('open'); ${wait}; L.claim(t); ${wait}; return { top: box.scrollTop, got: __RIFT_TEST__.getState().lessons.got.includes(t.id) }; })()`);
  assert.deepEqual(fromBar, { top: 0, got: true }, 'from the bar the page opens at the top');
  // The key of the overview takes everything ready in all topics at once, and the overview stays, with the sum on top.
  const all = await p.js(`(async () => { const L = RIFT_LESSONS, T = L._test, st = __RIFT_TEST__.getState(); T.ALL.forEach((t, i) => { const lv = t.lv; t.count = () => lv < 2 || t.topic.id === 'diner' ? 1e9 : 0; });
    L.openHub(); ${wait}; document.getElementById('guideBody').scrollTop = 0; return document.getElementById('guideGo').textContent; })()`);
  await p.shot('claim-all-before');
  await p.click('guideGo', 600);
  const after = await p.js(`(() => { const box = document.getElementById('guideBody'); return { left: RIFT_LESSONS.ready, hub: !!box.querySelector('.lesson-grid'), sum: box.querySelector('.lesson-news')?.innerText, top: box.scrollTop, wide: box.scrollWidth - box.clientWidth }; })()`);
  await p.shot('claim-all-after');
  assert(/\d/.test(all) && !after.left && after.hub && after.sum && after.top === 0 && after.wide <= 0, 'claim all: ' + JSON.stringify({ all, after }));
  assert.deepEqual(p.logs, []);
  console.log('Claim keeps the place passed', JSON.stringify({ daily, lesson }));
} finally { await p.close(); }
