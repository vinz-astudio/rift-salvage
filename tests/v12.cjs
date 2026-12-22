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
    window: { addEventListener(k,f){this[k]=f} }, navigator: { userAgent: '' },
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop },
    localStorage: { getItem: k => db[k], setItem: (k,v) => db[k] = v },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, requestAnimationFrame: fn => { c.frame=fn; return 1; },
    cancelAnimationFrame: ()=>{c.frame=null}, performance, confirm: () => { throw Error('native dialog freezes the camera'); }, console
  });
  for (const file of ['data','items-extra','recipes-ur','feedback','adventure','app']) {
    let src = fs.readFileSync(file + '.js','utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
      grabSampleRgba = () => new Uint8ClampedArray(4096);
      globalThis.setPointer=a=>{capAngle=a;capTargetDeg=350;paintRing()}; globalThis.game = {toAR(){mainMode="ar"}, encounter,enterRiftHole,get holes(){return riftHoles},get mode(){return mode},center(){capTravel=300;judgeCaptureTap((capTargetDeg+captureSpan()/2)%360);globalThis.frame(performance.now()+150)}, state, D, silhouetteHtml, stableSignal, sceneCategory, scanOdds, previewTest(feat){mainMode="ar";readSignal=()=>({live:true,feat});refreshPreview();readSignal=()=>{throw Error("resampled")}}, pickTierFromExplore, generateMerchantOffer, renderExploreLicense,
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
{
 const t=boot(), {game:g,c,get}=t;
 const layer=get('arHoleLayer');
 layer.querySelector=sel=>get(sel);
 t.roll(.5);
 vm.runInContext('game.toAR()',c);
 g.state.arResonance=0;
 g.runScan(1);
 const hole=g.holes[0], el=get('[data-hid="'+hole.id+'"]');
 const initial=parseFloat(el.style.left);
 assert(Number.isFinite(initial));
 c.window.deviceorientation({alpha:0,beta:90,gamma:0});
 c.window.devicemotion({acceleration:{x:0,y:0,z:0}});
 assert(c.frame,'motion must not cancel the rendering loop');
 c.frame();
 assert(Math.abs(parseFloat(el.style.left)-initial)<1,'late permission must preserve first projection');
 c.window.deviceorientation({alpha:18,beta:90,gamma:0});
 c.frame();
 assert(Math.abs(parseFloat(el.style.left)-initial)>60,'turning should move the rift across the view');
 c.window.deviceorientation({alpha:0,beta:90,gamma:0});
 c.frame();
 assert(!get('btnExploreHole').disabled);
 get('btnExploreHole').onclick();
 assert.equal(g.holes.length,0);
 console.log('Motion loop, first orientation, turning, reticle and entry passed');
}
for(const k of Object.keys(db))delete db[k];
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
assert.equal(g.encounter(1,.25),'merchant');
b.roll(.1);
s.arResonance=5;
g.runScan(1);
assert(g.holes.length>=2);
// Resonance: gold and up in every rift, no trader, at most one ruin, and the others share the gold colour.
assert(g.holes.every(h=>h.itemTarget.def.tier>=3 && h.kind!=='merchant'));
assert(g.holes.filter(h=>h.kind==='ruin').length<=1);
assert(g.holes.filter(h=>h.kind==='item').every(h=>h.color==='#ffc555'));
const h=g.holes[0];
g.enterRiftHole(h.id);
assert.equal(g.holes.length,0);
for(let i=0;i<h.itemTarget.tInfo.hits;i++)g.center();
assert.equal(g.mode,'burst');
b.roll(0);
const base=Number(b.get('burstTotal').textContent.match(/\d+/)[0]);
for(let i=1;i<=8;i++){
 b.get('triggerPad').onpointerdown({preventDefault:noop,isPrimary:true,button:0});
 assert.equal(b.get('burstTotal').textContent,i+' × '+base+' = '+i*base);
}
assert.equal(g.inBox(h.itemTarget.itemId+'__up'),0);
b.c.performance={now:()=>performance.now()+4000};
b.c.frame();
assert.equal(g.inBox(h.itemTarget.itemId+'__up'),8*base);
assert(boot().D.ITEMS[h.itemTarget.itemId+'__up'].tier===h.itemTarget.def.tier+1);
console.log('Fees, odds, chest guarantee, story, resonance, perfect burst, evolution passed');
const id=h.itemTarget.itemId+'__up';
assert.equal(boot().game.inBox(id),g.inBox(id));
s.front={style:2,door:1,color:'#6658ac',sign:true,menu:true};
db.rift_bistro_v7=JSON.stringify(s);
const reload=boot();
// A front from before v13.3: its style, door and colour stay, the sign and menu board move into storage.
assert.deepEqual(JSON.parse(JSON.stringify(reload.state.front)),{door:1,doorSide:'R',style:2,styleId:'wide',color:'#6658ac',ownedStyles:['wood','wide'],inv:{o_sign:1,o_menu:1},items:[]});
for(const [front,id] of [[{style:0},'wood'],[{style:1},'arch'],[{style:0,styleId:'neon'},'neon'],[{},'wood'],[{style:9},'wood']]){
 db.rift_bistro_v7=JSON.stringify({...s,front});
 const f=boot().state.front;
 assert.equal(f.styleId,id); assert.equal(f.style,boot().D.FRONT_STYLES.find(x=>x.id===id).style); assert(f.ownedStyles.includes(id));
}
db.rift_bistro_v7=JSON.stringify(s);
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

for(const taps of [0,8]){
 const t=boot(), x=t.game, itemId='acid_rain', def=x.D.ITEMS[itemId];
 x.state.boxes=[[]]; x.state.staging=[];
 t.roll(.5);
 let time=100;
 t.c.performance={now:()=>time};
 x.startCapture({itemId,def,tier:0,level:1,tInfo:x.D.TIERS[0]});
 const pad=t.get('triggerPad'), press=pad.onpointerdown;
 x.center();x.center();
 assert.equal(x.mode,'burst');
 assert.equal(pad.onpointerdown,press);
 t.roll(taps?0:.5);
 for(let i=0;i<taps;i++)x.pressCapture();
 if(taps) assert.equal(t.get('burstTotal').textContent,'8 × 3 = 24');
 time+=3000;
 x.pressCapture(); // late tap is ignored, even before the next repaint
 t.c.frame();
 assert.equal(x.inBox(taps?'acid_rain__up':itemId),taps?24:3);
 assert.equal(x.mode,'loot');
}
console.log('Original pad, 8 × 3 = 24 after evolution, timeout and zero-tap minimum passed');

const css=fs.readFileSync('styles.css','utf8');
assert(css.includes('.stage-box:has(.signal-preview){margin-top:auto;margin-bottom:4px;pointer-events:none}'));
assert(!css.includes('.signal-preview) .ar-reticle{visibility:hidden}'));
assert(css.includes('.tap-pad:has(.burst-active)'));
