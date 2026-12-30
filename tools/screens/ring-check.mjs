// Run with serve.mjs and mock-cloud.js. Uses the visible arc, not game internals, to aim.
import assert from 'node:assert/strict';
import { open } from './cdp.mjs';
const p = await open({ out: process.argv[2], lang: 'zh', ios: true, args: ['--use-fake-device-for-media-stream', ...process.argv.slice(3)] });
try {
  await p.enter();
  await p.click('btnModeMap', 300);
  await p.shot('hub');
  // Grab this first, before the three minute timing run.
  await p.click('expedition', 300); await p.shot('random');
  await p.click('advKey1', 250);
  await p.click('raid', 550); await p.shot('titan');
  p.on(event => {
    if (event.method !== 'Runtime.consoleAPICalled') return;
    const tag = event.params.args[0]?.value;
    if (['break-window','overheat','frenzy'].includes(tag)) void p.shot(tag);
  });
  const report = await p.js('(' + play.toString() + ')()');
  console.log(JSON.stringify(report),p.logs);
  assert.equal(p.logs.length,0);
  assert.equal(report.victory,true);
  assert.equal(report.missed,0);
  assert.equal(report.lostTaps,0);
  assert(report.seconds <= 135);
  assert.equal(report.phases.length,3);
  assert.equal(report.live,0);
  assert.equal(report.camera,false);
  assert(report.rushes>2 && report.strikes>100 && report.taps>60);
  await p.shot('victory');
  await p.click('advKey0',250);
  await p.js("__RIFT_TEST__.getState().adv.route={events:['search','duel','fish','pickLock','gather'],index:0,foe:0}");
  await p.click('expedition',250);
  for (const kind of ['search','duel','fish','pickLock','gather']) {
    await p.shot('event-'+kind);
    await p.click('advKey0',250);
    await p.shot(kind);
    const r=await p.js('(' + play.toString() + ')()');
    assert.equal(r.missed,0);
    assert.equal(r.lostTaps,0);
    assert(r.taps>=6);
    await p.shot('loot-'+kind);
    await p.click('advKey0',200);
  }
  assert(await p.js('!__RIFT_TEST__.getState().adv.route && !__RIFT_TEST__.adventure().busy()'));
  assert.equal(p.logs.length,0);
  console.log('All five events passed');
} finally { await p.close(); }

async function play() {
  const el = id => document.getElementById(id);
  const frames = [[],[],[]], times = [], start = performance.now(), phases = new Set();
  let strikes=0,taps=0,rushes=0,missed=0,lostTaps=0,arc,aim,last,lastTap=0,burst=false,phase=1;
  const hp=()=>el('enemyLife')?.textContent;
  function press(right,primary=true) {
    const pad=el(right?'rightPad':'triggerPad').parentElement.querySelector('input');
    const t=performance.now();
    pad.dispatchEvent(new PointerEvent('pointerdown',{isPrimary:primary,button:0,pointerType:'touch'}));
    times.push(performance.now()-t);
  }
  while (el('capNeedle')) {
    if (performance.now()-start>310000) throw Error('battle timeout');
    const now=await new Promise(requestAnimationFrame);
    if (!el('capNeedle')) break;
    phase=Number(el('arenaScene')?.dataset.phase || 1);
    if(!phases.has(phase) && phase>1) console.log(phase===2?'overheat':'frenzy');
    phases.add(phase);
    if (last) frames[phase-1].push(now-last);
    last=now;
    if(el('captureRing').classList.contains('waiting')) continue;   // a countdown or an opening
    if(el('captureRing').classList.contains('rushing')){
      if(!burst){burst=true;rushes++;}
      if(now-lastTap>=135) {
        const right=!!el('rightPad') && taps%2===1;
        const count = el('arenaCombo') || el('capHitsTxt');
        const before = count.textContent;
        press(right,!right); lastTap=now; taps++;
        if (count.textContent===before) lostTaps++;
        if (taps===4 && el('arenaCombo')) console.log('break-window');
      }
      continue;
    }
    burst=false;
    const path=el('capArc');
    if(arc!==path.getAttribute('d')){
      arc=path.getAttribute('d');
      const mid=path.getPointAtLength(path.getTotalLength()/2);
      aim=Math.atan2(mid.x-180,180-mid.y)*180/Math.PI;
    }
    const a=parseFloat(el('capNeedle').style.transform.slice(7));
    if (aim!==null && Math.abs((a-aim+540)%360-180)<=6) {
      const before=hp();
      press(!!el('rightPad') && strikes%2===1);
      strikes++;
      if(before && before===hp()){ missed++;arc=null; }
      aim=null;
    }
  }
  const stats=a=>{
    a.sort((a,b)=>a-b);
    return {n:a.length,median:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],max:a.at(-1),over50:a.filter(v=>v>50).length};
  };
  return {seconds:(performance.now()-start)/1000,victory:el('advCard').textContent.includes('打赢'),strikes,taps,missed,lostTaps,rushes,phases:[...phases],frameMs:frames.map(stats),handlerMs:stats(times),live:document.querySelectorAll('.hit-pop,#captureRing').length,camera:!!document.querySelector('video')?.srcObject};
}
