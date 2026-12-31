import {open,sleep} from './cdp.mjs';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
const server=spawn(process.execPath,['tools/screens/serve.mjs','.','tools/screens/mock-cloud.js','8873']);
await sleep(900);
try {
 for(const lang of ['en','zh']){
  const p=await open({out:process.argv[2],lang,width:320,height:568,ios:true,url:'http://127.0.0.1:8873/'});
  try{
   await p.enter();
   await p.js("RIFT_LESSONS.openHub('', 'lessons')");
   await sleep(600);
   await p.shot('tutorial');
   const title=await p.js(`(()=>{const el=document.querySelector('#guideTitle'), n=el.querySelector('small'), r=n.getBoundingClientRect(), t=el.getBoundingClientRect(); return [el.innerText,r.top>=t.top-1 && r.bottom<=t.bottom+1 && r.right<=t.right+1 && el.scrollWidth<=el.clientWidth+1]})()`);
   console.log(lang,title,p.logs.slice(0,2));assert(title?.[1] && title[0].includes('/110'));
   await p.js("RIFT_TALK._test.memory.told.letters=99;RIFT_GAME.state.rares.push('x_carrot');RIFT_GAME.state.urUnlocked.push('ur_01')");
   await p.click('[data-qtab=main]',500);await p.shot('story');
   assert.equal(await p.js("document.querySelectorAll('#guideBody [data-library]').length"),4);
   await p.js("document.querySelector('#guideBody [data-library=recipe]').scrollIntoView({block:'nearest'})");
   for(const name of ['main','side','rare','recipe']){
    await p.click('#guideBody [data-library='+name+']',350);
    if(name!=='main') {
     assert(await p.js("!!document.querySelector('#guideBody details')"));
     await p.click('#guideBody summary',300);
    }
    if(name==='side') assert(await p.js("document.querySelector('#guideBody details p').textContent===RIFT_TALK._test.STORIES.find(s=>s.id==='letters').parts[0]"));
    await p.shot(name);
    await p.click('guideGo',350);
   }
   await p.js(`(()=>{const q=RIFT_GAME.state.quests,ids=Object.keys(RIFT_QUESTS.byId);q.done=[ids[0]];q.on[ids[1]]={step:0,n:0,at:Date.now()};RIFT_LESSONS.openHub('','quest')})()`);
   await sleep(450);await p.shot('quests');
   assert.equal(await p.js("document.querySelectorAll('#guideBody .quest-divider').length"),1);
   console.log(lang,p.logs);assert.deepEqual(p.logs,[]);
  } finally {await p.close()}
 }
} finally {server.kill()}
