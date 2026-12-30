// Run against tools/screens/serve.mjs . tools/screens/mock-cloud.js only.
import {open,sleep} from './cdp.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const out=process.argv[2], p=await open({out,lang:'zh',ios:true});
try {
  await p.enter();
  await p.click('btnEditLayout');
  await p.click('[data-build=decor]');
  for (let rot=0;rot<4;rot++) for (let group=0;group<3;group++) {
    const result=await p.js(`(()=>{
      const s=__RIFT_TEST__.getState(), D=RIFT_DATA, rot=${rot}, group=${group};
      s.floor=4; s.layout=[]; s.front.items=[]; s.front.doorSide='R'; s.front.door=.5;
      s.seats=[];s.queue=[];s.posts={};s.dirtyTables=[];
      const place=(id,x,y)=>s.layout.push({id,x,y,rot,uid:s.layout.length+100});
      if (!group) {
        const a=rot%2;
        for(let i=0;i<3;i++) {
          place('f_aquarium',a?0:i,a?i:0);
          place('f_trophy_shelf',a?2:i,a?i:2);
        }
        place('f_carpet_rug',4,0); place('f_coffee',4,2);
        place('f_cactus',4,3); place('f_neon_sign',5,3);
      } else {
        const defs=D.FURNITURE.filter(d=>D.floorCells(d).length===1);
        defs.slice(group===1?0:9,group===1?9:18).forEach((d,i)=>d.id==='f_counter'?place(d.id,4,1):place(d.id,i%3,1+Math.floor(i/3)));
      }
      const street=[...D.OUTDOOR_ITEMS,...D.FURNITURE.filter(d=>d.outdoor)];
      street.slice(group===2?7:0,group===2?14:7).forEach((d,i)=>s.front.items.push({uid:200+i,id:d.id,x:i<5?i:6,y:i<5?5:i-5,rot}));
      const cells=s.layout.flatMap(n=>D.floorCells(n).map(c=>c.join()));
      return new Set(cells).size===cells.length;
    })()`);
    assert.equal(result,true);
    await sleep(450);
    await p.shot('adjacent-'+group+'-'+rot);
    const canvas=await p.js("document.getElementById('restCanvas').toDataURL()");
    fs.writeFileSync(out+'/floor-'+group+'-'+rot+'.png',Buffer.from(canvas.split(',')[1],'base64'));
  }
  assert.deepEqual(p.logs,[]);
}finally{await p.close()}
