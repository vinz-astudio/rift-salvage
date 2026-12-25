// Claiming a reward keeps the list where it is: no jump back to the top (human, 2026-12-25).
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/claim-check.mjs <outDir>
import assert from 'node:assert/strict';
import { open } from './cdp.mjs';
const [out = 'shots/claim'] = process.argv.slice(2);
const p = await open({ out, lang: 'zh', ios: true, height: 700 });
const wait = 'await new Promise(r => setTimeout(r, 300))';
try {
  await p.enter();
  // Daily quests: all done, scrolled to the bottom, the last one claimed.
  await p.js(`__RIFT_TEST__.getState().daily.quests.forEach(q => { q.prog = q.target; q.claimed = false; })`);
  await p.click('btnDaily', 800);
  const daily = await p.js(`(async () => { const box = document.getElementById('tabDaily'); box.scrollTop = 1e6; ${wait}; const before = box.scrollTop;
    [...document.querySelectorAll('[data-dq]:not([disabled])')].at(-1).click(); ${wait}; return { before, after: box.scrollTop }; })()`);
  assert(daily.before > 0 && daily.after === daily.before, 'daily: ' + JSON.stringify(daily));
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
  assert.deepEqual(p.logs, []);
  console.log('Claim keeps the place passed', JSON.stringify({ daily, lesson }));
} finally { p.close(); }
