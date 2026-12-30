// A dish of one's own gets another name: the key, the question card, the list.
// 1. node tools/screens/serve.mjs . tools/screens/mock-cloud.js
// 2. node tools/screens/rename-check.mjs <outDir> [zh|en]
import assert from 'node:assert/strict';
import { open } from './cdp.mjs';
const [out = 'shots/rename', lang = 'zh'] = process.argv.slice(2);
const p = await open({ out, lang, ios: true, height: 700 });
const wait = 'await new Promise(r => setTimeout(r, 300))';
try {
  await p.enter();
  await p.js(`(() => { const s = RIFT_GAME.state; [['烘烤·腐化牛肉', {}], ['别家学来的菜', { learnedFrom: 'x' }], ['第三道菜', {}]].forEach(([name, more], i) => { s.dishes.push({ id: i + 1, name, isUR: false, reqLevel: 1, steps: 1, edibleStars: 3, darkStars: 0, methods: ['flame'], utensils: [], materials: { rotten_beef: 1 }, ...more }); s.menu[i + 1] = { active: true, price: 9 }; }); })()`);
  await p.click('btnMenu', 600);
  await p.js(`(async () => { document.querySelector('[data-page="menu:price"]').click(); ${wait}; const own = RIFT_GAME.state.dishes.find(d => !d.isUR && !d.learnedFrom);
    const q = document.querySelector('#menuBoard input'); q.value = own.name; q.oninput(); ${wait}; })()`);
  await p.shot('rename-key');
  const key = await p.js(`(() => { const k = document.querySelector('[data-rename-dish]'), r = k.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { h: r.height, right: r.right, wide: innerWidth, hit: hit === k || k.contains(hit) }; })()`);
  assert(key.h >= 44 && key.right <= key.wide && key.hit, JSON.stringify(key));
  await p.js(`(async () => { document.querySelector('[data-rename-dish]').click(); ${wait}; })()`);
  await p.shot('rename-ask');
  const done = await p.js(`(async () => { const id = document.querySelector('[data-rename-dish]').dataset.renameDish, f = document.querySelector('.ask-field'), was = f.value; f.value = '霓虹暖胃大锅 Neon Pot'; document.querySelector('.ask-yes').click(); ${wait};
    const d = RIFT_GAME.state.dishes.find(x => String(x.id) === id), saved = JSON.parse(localStorage.getItem('rift_bistro_v7')).dishes.find(x => String(x.id) === id).name;
    return { was, name: d.name, saved, shown: document.querySelector('#restMenuPane .rec-title').innerText.includes(d.name), n: RIFT_GAME.state.lessons.n.rename_dish, closed: !document.querySelector('.ask-modal.open'), over: document.getElementById('restMenuPane').scrollWidth - document.getElementById('restMenuPane').clientWidth }; })()`);
  await p.shot('rename-done');
  assert(done.was && done.name === '霓虹暖胃大锅 Neon Pot' && done.saved === done.name && done.shown && done.n === 1 && done.closed && done.over <= 0, JSON.stringify(done));
  assert.deepEqual(p.logs, []);
  console.log('Renaming passed', JSON.stringify(done));
} finally { await p.close(); }
