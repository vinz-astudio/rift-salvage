// Swap orders: every item in every place, both languages. All cards must have one height and no name may be cut. node tools/screens/swap-check.mjs <out>, with serve.mjs running.
import { open, sleep } from './cdp.mjs';
for (const [lang, w, h] of [['en', 390, 844], ['en', 320, 700], ['zh', 390, 844], ['zh', 320, 700]]) {
  const p = await open({ out: process.argv[2], lang, width: w, height: h, ios: true, url: 'http://127.0.0.1:8765/' }), { js } = p;
  await p.enter(); await js(`(()=>{const s=__RIFT_TEST__.getState();s.guide.done=true;s.farmLv=5;s.vault.blue_corn=99;s.swaps={day:9e9,list:[{feed:9,get:{scrap_wire:5,rust_plate:5}}]}})()`);
  await p.click('btnFarm', 1200); await p.click('farmOrders', 700); await p.click('orderTab-swap', 700);
  // every item of the game in every place: does any card change its height, or any name lose its end?
  console.log(lang, w, await js(`(async()=>{const D=RIFT_DATA,s=__RIFT_TEST__.getState(),ids=Object.keys(D.ITEMS).filter(i=>!D.growPlan(i)&&!i.endsWith('__up')),H={},cut=[];const R=()=>new Promise(r=>requestAnimationFrame(r));
   for(let i=0;i<ids.length;i+=6){const g=k=>ids[(i+k)%ids.length];s.swaps.list=[{feed:9,get:{[g(0)]:44,[g(1)]:120}},{feed:1440,get:{[g(2)]:44,[g(3)]:9}},{feed:120,get:{[g(4)]:5,[g(5)]:5},done:true}];document.getElementById('orderTab-swap').click();
    for(const c of document.querySelectorAll('#farmList .farm-card'))H[c.offsetHeight]=(H[c.offsetHeight]||0)+1;for(const b of document.querySelectorAll('.swap-good b, .swap-good em, .swap-use, .swap-keys button, #swapAll'))if(b.scrollHeight>b.clientHeight+1||b.scrollWidth>b.clientWidth+1)cut.push(b.textContent);if(i%80===0)await R();}
   s.vault.blue_corn=600;s.swaps.list=[{feed:140,get:{j_power_cell:10,j_star_steel:10}},{feed:1440,get:{[ids.sort((a,b)=>D.ITEMS[b].name.length-D.ITEMS[a].name.length)[0]]:9,[ids[1]]:5}},{feed:85,get:{rust_plate:50,j_iron_kettle:1},done:true}];document.getElementById('orderTab-swap').click();return JSON.stringify([ids.length,H,[...new Set(cut)]])})()`), p.logs.join('|'));
  await sleep(300); await p.shot('swap' + w); await p.close();
}
