// Run with node tests/exploration.cjs from the project root.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const db = {};
function boot() {
  const elements = {};
  const get = id => elements[id] ??= {
    classList: { contains: () => false, toggle: noop, add: noop, remove: noop },
    style: {setProperty: noop}, dataset: {}, getBoundingClientRect: () => ({left:0,top:0,width:440,height:324,right:440,bottom:324}), firstElementChild: {children:[], appendChild(el){this.children.push(el)}}, querySelector:noop,querySelectorAll: () => [],
    setAttribute(k,v){this[k]=v}, addEventListener: noop, appendChild: noop
  };
  const c = vm.createContext({
    window: { addEventListener: noop }, navigator: { userAgent: '' },
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop },
    localStorage: { getItem: k => db[k], setItem: (k,v) => db[k] = v },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, requestAnimationFrame: fn => { c.frame=fn; return 1; },
    cancelAnimationFrame: noop, performance, confirm: () => { throw Error('native dialog freezes the camera'); }, console
  });
  for (const file of ['data','items-extra','recipes-ur','feedback','adventure','app']) {
    let src = fs.readFileSync(file + '.js','utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
      grabSampleRgba = () => new Uint8ClampedArray(4096);
      globalThis.setPointer=a=>{capAngle=a;capTargetDeg=350;paintRing()}; globalThis.game = { encounter,enterRiftHole,get holes(){return riftHoles},get mode(){return mode},center(){capTravel=300;judgeCaptureTap((capTargetDeg+captureSpan()/2)%360);globalThis.frame(performance.now()+150)}, state, D, silhouetteHtml, stableSignal, sceneCategory, scanOdds, previewTest(feat){mainMode="ar";readSignal=()=>({live:true,feat});refreshPreview();readSignal=()=>{throw Error("resampled")}}, pickTierFromExplore, generateMerchantOffer, renderExploreLicense,
        startCapture, runScan, restoreExploration, supplies, ambushProfile, addLoot, renderBag, redraw:id=>id==='bagFilter'?renderBag():renderLab(), step:x=>{lab.phase='step';Object.assign(lab.stepDraft,x);renderLab()}, setBox:(...a)=>{state.boxes[0]=a.map(([id,count],i)=>({uid:900+i,id,count,x:i,y:0,shape:[[0,0]]}))}, inBox:id=>state.boxes[0].filter(x=>x.id===id).reduce((n,x)=>n+x.count,0), get target(){return activeTarget},
        pressCapture, get hits(){return capHits}, get stability(){return capStab}, get candidates(){return candidates},
        quick: () => { capTravel = 40; judgeCaptureTap(capTargetDeg); globalThis.frame(performance.now()+150); }, pace: () => capturePace(), spin: d => { capTravel += d; },
        hit: () => { capTravel = 900; judgeCaptureTap(capTargetDeg); globalThis.frame(performance.now()+150); },
        miss: () => { judgeCaptureTap((capTargetDeg+180)%360); globalThis.frame(performance.now()+150); } };
    })();`);
    vm.runInContext(src,c,{filename:file+'.js'});
  }
  return { ...c.game, game:c.game, get, c, roll: n => vm.runInContext('Math.random = () => '+ n,c) };
}
const b=boot(), g=b.game, s=g.state;
s.gold=10000;
assert.equal(g.D.getSpecialScanCost(4),50);
assert.equal(g.D.getSpecialScanCost(5),100);
for(let i=1;i<=5;i++){
 const p=g.scanOdds(i,null).probs;
 assert.equal(p.indexOf(Math.max(...p)),[0,0,1,1,2,2][i]);
 assert(Math.abs(p.reduce((a,b)=>a+b)-100)<.001);
 assert.equal(p.findIndex(x=>x>0),[0,0,0,1,1,2][i]);
 assert.equal(p.findLastIndex(x=>x>0),i===1?4:5);
}
for(let i=0;i<5;i++)assert.equal(g.encounter(1,.99),'item');
assert.equal(g.encounter(1,.99),'chest');
assert.equal(g.encounter(1,.25),'story');
b.roll(.1);
s.arResonance=5;
g.runScan(1);
assert(g.holes.length>=2);
assert(g.holes.every(h=>h.itemTarget.def.tier>=3 && h.color===g.holes[0].color));
const h=g.holes[0];
g.enterRiftHole(h.id);
assert.equal(g.holes.length,0);
for(let i=0;i<h.itemTarget.tInfo.hits;i++)g.center();
assert.equal(g.mode,'burst');
b.roll(0);
for(let i=0;i<9;i++) b.get('burstPad').onpointerdown({preventDefault:noop});
b.c.performance={now:()=>performance.now()+4000};
b.c.frame();
assert(g.inBox(h.itemTarget.itemId+'__up')>=9);
assert(boot().D.ITEMS[h.itemTarget.itemId+'__up'].tier===h.itemTarget.def.tier+1);
console.log('Fees, odds, chest guarantee, story, resonance, perfect burst, evolution passed');
const id=h.itemTarget.itemId+'__up';
assert.equal(boot().game.inBox(id),g.inBox(id));
s.front={style:2,door:1,color:'#6658ac',sign:true,menu:true};
db.rift_bistro_v7=JSON.stringify(s);
const reload=boot();
assert.deepEqual(JSON.parse(JSON.stringify(reload.state.front)),s.front);
assert.equal(reload.game.inBox(id),g.inBox(id));
reload.roll(.5);
for(const fault of ['edge','late','miss']){
 const x=reload.game;
 x.startCapture(h.itemTarget);
 if(fault==='edge')x.quick();
 else if(fault==='late')x.hit();
 else x.miss();
 for(let n=0;n<h.itemTarget.tInfo.hits && x.mode==='capture';n++)x.center();
 assert.equal(x.mode,'loot',fault);
}
console.log('Save round trip, shape, edge hits, late hits and missed taps passed');
