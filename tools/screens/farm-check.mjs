// Run against serve.mjs with mock-cloud.js in an isolated iPhone profile.
import assert from 'node:assert/strict';
import { open } from './cdp.mjs';
const p = await open({out:process.argv[2],lang:process.argv[3] || 'zh',ios:true,args:['--use-fake-device-for-media-stream']});
try {
  await p.enter();
  const state = '__RIFT_TEST__.getState()';
  const tap = async id => {
    const pt=await p.js('(() => {const b=document.getElementById('+JSON.stringify(id)+'); const r=b.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}})()');
    await p.s('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pt]});
    await p.s('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await new Promise(r=>setTimeout(r,350));
  };
  await tap('btnFarm'); await p.shot('greenhouse');
  await tap('plot0');
  assert.equal(await p.js(state+'.vault.blue_corn'),2);
  await tap('plot1'); await p.shot('feed');
  await tap('grow-neon_eel'); assert.equal(await p.js(state+'.vault.blue_corn'),1);
  await tap('plot0'); await tap('grow-blue_corn');
  await p.js(state+'.vault.scrap_wire=10');
  for (const [i,crop] of [[2,'deer_mushroom'],[3,'blue_corn'],[4,'neon_eel'],[5,'deer_mushroom']]) {
    await tap('plot'+i); await tap('grow-'+crop);
  }
  assert.equal(await p.js(state+'.farm.length'),6);
  assert.equal(await p.js(state+'.vault.scrap_wire'),0);
  await p.shot('growing');
  await p.js(state+'.farm.forEach((p,i)=>p.end=Date.now()+(i<3 ? -1 : 100000))');
  await new Promise(r=>setTimeout(r,1300)); await p.shot('grown');
  const before = await p.js(state+'.vault.deer_mushroom');
  await tap('plot2'); assert.equal(await p.js(state+'.vault.deer_mushroom'),before+3);
  await tap('btnModeMap'); await p.shot('routes');
  assert.equal(p.logs.length,0);
  console.log('Touch harvest, feed, planting, 4 repairs and stage change passed');
} finally { console.log(p.logs); await p.close(); }
