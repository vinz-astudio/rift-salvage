// Swap orders: every item in every place, both languages. All cards must have one height and no name may be cut. node tools/screens/swap-check.mjs <out>, with serve.mjs running.
import { open, sleep } from './cdp.mjs';
for (const [lang, w, h] of [['en', 390, 844], ['en', 320, 700], ['zh', 390, 844], ['zh', 320, 700]]) {
  const p = await open({ out: process.argv[2], lang, width: w, height: h, ios: true, url: 'http://127.0.0.1:8765/' }), { js } = p;
  await p.enter(); await js(`(()=>{const s=__RIFT_TEST__.getState();s.guide.done=true;s.farmLv=5;s.vault.blue_corn=99;s.swaps={day:9e9,list:[{ask:{blue_corn:9,deer_mushroom:12},get:{scrap_wire:5}},{ask:{neon_eel:99,blue_corn:5},get:{rust_plate:5,scrap_wire:5}},{ask:{blue_corn:9},get:{rust_plate:5},done:true}]}})()`);
  await p.click('btnFarm', 1200); await p.click('farmOrders', 700); await p.click('orderTab-swap', 700);
  // every item of the game in every place: does any card change its height, or any name lose its end?
  console.log(lang, w, await js(`(async()=>{const D=RIFT_DATA,s=__RIFT_TEST__.getState(),ids=Object.keys(D.ITEMS).filter(i=>!i.endsWith('__up')),H={},cut=[];const R=()=>new Promise(r=>requestAnimationFrame(r));
   for(let i=0;i<ids.length;i+=8){const g=k=>ids[(i+k)%ids.length];s.swaps.list=[{ask:{[g(0)]:88,[g(1)]:144},get:{[g(2)]:44}},{ask:{[g(3)]:88,[g(4)]:120},get:{[g(5)]:44,[g(6)]:120}},{ask:{[g(7)]:9,[g(0)]:9},get:{[g(1)]:5},done:true}];document.getElementById('orderTab-swap').click();
    for(const c of document.querySelectorAll('#farmList .farm-card'))H[c.offsetHeight]=(H[c.offsetHeight]||0)+1;for(const b of document.querySelectorAll('.swap-side b, .swap-side em'))if(b.scrollHeight>b.clientHeight+1||b.scrollWidth>b.clientWidth+1)cut.push(b.textContent);if(i%80===0)await R();}
   s.swaps.list=[{ask:{blue_corn:9,'${'neon_eel'}':12},get:{scrap_wire:5}},{ask:{[ids.find(i=>D.ITEMS[i].name.length>20)||ids[5]]:9,blue_corn:9},get:{rust_plate:5,[ids.filter(i=>D.ITEMS[i].name.length>20)[1]||ids[8]]:5}},{ask:{blue_corn:9},get:{rust_plate:5},done:true}];document.getElementById('orderTab-swap').click();return JSON.stringify([ids.length,H,[...new Set(cut)]])})()`), p.logs.join('|'));
  await sleep(300); await p.shot('swap' + w); p.close();
}
