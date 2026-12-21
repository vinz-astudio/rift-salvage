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
    style: {setProperty: noop}, dataset: {}, firstElementChild: {children:[], appendChild(el){this.children.push(el)}}, querySelectorAll: () => [],
    setAttribute(k,v){this[k]=v}, addEventListener: noop, appendChild: noop
  };
  const c = vm.createContext({
    window: { addEventListener: noop }, navigator: { userAgent: '' },
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop },
    localStorage: { getItem: k => db[k], setItem: (k,v) => db[k] = v },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, requestAnimationFrame: fn => { c.frame=fn; return 1; },
    cancelAnimationFrame: noop, performance, confirm: () => { throw Error('native dialog freezes the camera'); }, console
  });
  for (const file of ['data','items-extra','recipes-ur','feedback','app']) {
    let src = fs.readFileSync(file + '.js','utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
      grabSampleRgba = () => new Uint8ClampedArray(4096);
      globalThis.setPointer=a=>{capAngle=a;capTargetDeg=350;paintRing()}; globalThis.game = { state, D, pickTierFromExplore, generateMerchantOffer, renderExploreLicense,
        startCapture, runScan, restoreExploration, supplies, ambushProfile, addLoot, autoSortBox, renderBag, setBox:(...a)=>{state.boxes[state.activeBox]=a.map(([id,count],i)=>({uid:900+i,id,count,x:i,y:0,shape:[[0,0]]}))}, inBox:id=>state.boxes[state.activeBox].filter(x=>x.id===id).reduce((n,x)=>n+x.count,0), get target(){return activeTarget},
        pressCapture, get hits(){return capHits}, get stability(){return capStab}, get candidates(){return candidates},
        hit: () => { judgeCaptureTap(capTargetDeg); globalThis.frame(performance.now()+150); },
        miss: () => { judgeCaptureTap((capTargetDeg+180)%360); globalThis.frame(performance.now()+150); } };
    })();`);
    vm.runInContext(src,c,{filename:file+'.js'});
  }
  return { ...c.game, game:c.game, get, c, roll: n => vm.runInContext('Math.random = () => '+ n,c) };
}
const {game:g,state:s,get,c,roll,D}=boot();
for (const level of D.EXPLORE_LEVELS) {
  const totals = Array(6).fill(0);
  for (let n=0;n<10000;n++) totals[g.pickTierFromExplore(level,(n+.5)/100)]++;
  assert.deepEqual(totals,Array.from(level.probs,p=>Math.round(p*100)));
  console.log('Level',level.lv,'gold, red, purple per 10,000 slots:', totals.slice(3));
}
assert.equal(D.EXPLORE_LEVELS.length,5);
assert.deepEqual(Array.from(D.EXPLORE_LEVELS,x=>x.probs[5]),[0,0,0,.1,.5]);
assert.deepEqual(Array.from(D.EXPLORE_LEVELS,x=>x.probs[4]),[0,0,.01,1.9,5.5]);
for(let n=0;n<50;n++) assert(g.generateMerchantOffer(null,5).offer.every(x=>D.ITEMS[x.id].tier<4));
s.vault={rotten_beef:15,ember_heart:10};
s.gold=4999;s.exploreXp=30;g.renderExploreLicense();get("btnUpExplore").onclick();assert.equal(s.exploreLv,1);
s.gold=35000;
for(const need of [30,90]){
  s.exploreXp=need;
  g.renderExploreLicense();
  get('btnUpExplore').onclick();
}
assert.equal(s.exploreLv,3);
assert.equal(s.gold,0);
g.renderExploreLicense();
assert(!get('restExplorePane').innerHTML.includes('btnUpExplore'));
assert(get('restExplorePane').innerHTML.includes('0.01'));
roll(.99999);
get('mainScanPad').onclick();
assert(g.candidates.every(x=>x.tier===4));
// Fees follow the reputation price cap and never touch materials.
const [fee4,fee5]=[4,5].map(lv=>D.getSpecialScanCost(lv,s.rep));
assert.deepEqual([fee4,fee5],[200,530]);
assert.equal(D.getSpecialScanCost(3,s.rep),0);
assert(D.getSpecialScanCost(4,220)>fee4*5);
get('stageBox').innerHTML='untouched';
s.gold=fee4-1;get('scan4').onclick();
assert.equal(get('stageBox').innerHTML,'untouched');
s.gold=1000;
assert.equal(new Set(g.candidates.map(x=>x.itemId)).size,3);
assert.equal(s.vault.rotten_beef,15);
const offered=g.candidates;
get('scan4').onclick();
assert(get('stageBox').innerHTML.includes('id="scanGo"'));
assert.equal(s.vault.rotten_beef,15);
get('scanCancel').onclick();
assert.equal(s.vault.rotten_beef,15);
assert.equal(g.candidates,offered);
assert(get('stageBox').innerHTML.includes('选择一个目标'));
assert.equal(s.gold,1000);
// A fee that moved while the card was open needs a new confirmation.
get('scan4').onclick();
s.rep+=20;
get('scanGo').onclick();
assert.equal(s.gold,1000);
s.rep-=20;
for(const lv of [4,5]){
  get('scan'+lv).onclick();
  get('scanGo').onclick();
  assert(g.candidates.every(x=>x.tier===5));
  assert.equal(new Set(g.candidates.map(x=>x.itemId)).size,3);
}
assert.equal(s.gold,1000-fee4-fee5);
assert.equal(s.vault.rotten_beef,15);
g.startCapture(g.candidates[0]);
for(let i=0;i<6;i++)g.hit();
assert(s.boxes[0].some(x=>D.ITEMS[x.id].tier===5));
s.vault={rotten_beef:5};s.gold=fee4;g.setBox(['rotten_beef',2],['ember_heart',10]);
roll(0);
get('scan4').onclick();
get('scanGo').onclick();
assert.equal(s.gold,0);
assert.equal(g.candidates.length,0);
assert(get('scanBar').hidden);
assert(boot().get('stageBox').innerHTML.includes('迎战'));
get('mainScanPad').onclick();
get('flee').onclick();
get('flee').onclick();
assert.equal(g.inBox('rotten_beef'),0);
assert.equal(g.inBox('ember_heart'),10);
assert.equal(s.vault.rotten_beef,5);
assert.equal(s.ambush,null);
g.setBox(['rotten_beef',1]);
s.gold=20;s.ambush={enemy:1,level:3};g.restoreExploration();
get('flee').onclick();assert.equal(g.inBox('rotten_beef'),0);assert.equal(s.gold,10);
s.gold=17;s.ambush={enemy:2,level:3};g.restoreExploration();
get('flee').onclick();assert.equal(s.gold,0);
s.ambush={enemy:1,level:4};g.restoreExploration();
get('fight').onclick();
assert(get('stageBox').innerHTML.includes('反击'));
for(let i=0;i<3;i++)g.miss();
assert.equal(s.ambush,null);
const xp=s.exploreXp;
get('mainScanPad').onclick();get('fight').onclick();
for(let i=0;i<4;i++)g.hit();
assert(s.ambush); // Purple difficulty needs six hits.
g.hit();g.hit();
assert.equal(s.exploreXp,xp+16);
assert.equal(s.ambush,null);
assert(!get('scanBar').hidden);
db.rift_bistro_v7=JSON.stringify({...s,exploreLv:10});
const legacy=boot().state;
assert.equal(legacy.exploreLv,3);
assert.equal(legacy.legacyExploreLv,10);
assert.equal(legacy.exploreXp,s.exploreXp);

// All enemy/level pairs. Difficulty is determined before the item roll.
const cats = ['meat','plant','sea'];
for (let level=1;level<=5;level++) {
  const {rewards,difficulty}=g.ambushProfile(level);
  const expected = level===5 ? [10,20,30,30,9,1] : D.getExploreLevelDef(level+1).probs;
  assert.deepEqual(Array.from(rewards.probs),Array.from(expected));
  assert.equal(difficulty,D.TIERS[[0,3,4,5,5,5][level]]);
  for (let enemy=0;enemy<3;enemy++) {
    let lower=0;
    for (let tier=0;tier<expected.length;tier++) {
      const p=expected[tier];
      if (!p) continue;
      s.boxes=[[],[]];s.staging=[];s.discoveredItems=[];
      const before=s.exploreXp;
      s.ambush={enemy,level};g.restoreExploration();
      get('fight').onclick();
      assert.equal(g.target.tInfo,difficulty);
      roll((lower+p/2)/100);
      for(let i=1;i<difficulty.hits;i++)g.hit();
      assert.equal(s.boxes[0].length,0);
      g.hit();g.hit();
      assert.equal(s.ambush,null);
      assert.equal(s.exploreXp,before+10+2*level);
      assert.equal(s.boxes[0].length,1);
      const item=s.boxes[0][0];
      assert.equal(item.count,1);
      assert.equal(D.ITEMS[item.id].cat,cats[enemy]);
      assert.equal(D.ITEMS[item.id].tier,tier);
      assert(s.discoveredItems.includes(item.id));
      assert.equal(JSON.parse(db.rift_bistro_v7).boxes[0][0].id,item.id);
      lower+=p;
    }
    assert.equal(Math.round(lower*100),10000);
  }
}
// Defeat: gold or active-box materials, with fallback, tier protection and no effect elsewhere.
function defeat(enemy,level,random){
  s.ambush={enemy,level};g.restoreExploration();
  assert(get('stageBox').innerHTML.includes('落败损失'));
  get('fight').onclick();roll(random);for(let i=0;i<3;i++)g.miss();
  assert.equal(s.ambush,null);
  return get('stageBox').firstElementChild.textContent;
}
{
  const {gold,items}=D.getDefeatLoss(5,s.rep);
  s.vault={rotten_beef:50};s.boxes=[[],[{uid:1,id:'rotten_beef',count:9,x:0,y:0,shape:[[0,0]]}]];s.activeBox=0;
  g.setBox(['rotten_beef',4],['ember_heart',3],['rotten_beef',30]);
  s.gold=gold+50;
  assert(defeat(2,5,.1).includes('被抢走 '+gold+' 金币'));
  assert.equal(s.gold,50);assert.equal(g.inBox('rotten_beef'),34);
  assert(defeat(0,5,.9).includes('叼走了'));
  assert.equal(s.gold,50);assert.equal(g.inBox('rotten_beef'),34-items);
  s.gold=0;defeat(1,1,.1);
  assert.equal(g.inBox('rotten_beef'),34-items-D.getDefeatLoss(1,s.rep).items);
  g.setBox(['ember_heart',3]);s.gold=7;defeat(1,5,.9);
  assert.equal(s.gold,0);assert.equal(g.inBox('ember_heart'),3);
  assert(defeat(1,5,.9).includes('没有可损失'));
  assert.equal(s.vault.rotten_beef,50);assert.equal(s.boxes[1][0].count,9);
}
console.log('Special fees and defeat losses passed');
{ // Boxes: loot spreads over every box, overflow opens the bag, and one transfer empties all boxes.
  const b=boot(),t=b.state;let opened=0;
  b.get('drawer').classList.add=k=>{if(k==='open')opened++};
  const full=(id='rust_nail')=>Array.from({length:36},(_,i)=>({uid:5000+i,id,x:i%6,y:Math.floor(i/6),shape:[[0,0]],count:b.D.getStackCap(id)}));
  t.staging=[];t.activeBox=0;t.boxes=[full(),[],[]];
  assert.equal(b.game.addLoot('rotten_beef',2).overflowed,0);
  assert.equal(t.boxes[1][0].id,'rotten_beef');assert.equal(t.staging.length,0);
  t.boxes=[[],[{uid:1,id:'rotten_beef',count:3,x:0,y:0,shape:b.D.normalizeShape(b.D.ITEMS.rotten_beef.shape)}]];
  b.game.addLoot('rotten_beef',2);
  assert.equal(t.boxes[1][0].count,5);assert.equal(t.boxes[0].length,0); // tops up a stack in another box
  t.boxes=[full(),full()];
  vm.runInContext('Math.random=()=>.5',b.c);
  b.get('mainScanPad').onclick();
  b.game.startCapture(b.game.candidates.find(x=>!x.isMerchant));
  const hits=b.game.target.tInfo.hits;for(let i=0;i<hits;i++)b.game.hit();
  assert(t.staging.length>0);assert.equal(opened,1);
  b.game.renderBag();
  assert(b.get('stagingArea').innerHTML.includes('收纳箱满了'));
  const energy=t.energy=12,before=b.get('stageBox').innerHTML;
  b.get('mainScanPad').onclick();                          // blocked until the player decides
  assert.equal(opened,2);assert.equal(b.get('stageBox').innerHTML,before);
  t.vault={};b.get('btnTeleBox').onclick();
  assert.equal(t.energy,energy-b.D.BOX_TELEPORT_COST);
  assert(t.boxes.length===2&&t.boxes.every(x=>x.length===0));
  assert.equal(t.vault.rust_nail,72*b.D.getStackCap('rust_nail'));
  assert(t.staging.length>0);
  t.staging=[];b.get('mainScanPad').onclick();assert.equal(opened,2);
  t.boxes=[full(),[]];b.get('btnClearAll').onclick();assert.equal(t.boxes[0].length,36);
  b.get('btnClearAll').onclick();assert.equal(t.boxes[0].length,0);
}
console.log('Storage boxes passed');
s.boxes=[1000,2000].map(n=>Array.from({length:36},(_,i)=>({uid:n+i,id:'rust_nail',x:i%6,y:Math.floor(i/6),shape:[[0,0]],count:1})));
s.ambush={enemy:0,level:5};g.restoreExploration();roll(.9999);
get('fight').onclick();
for(let i=0;i<6;i++)g.hit();
assert.equal(s.staging.length,1);
assert.equal(s.staging[0].id,'rift_steak');
assert(get('stageBox').firstElementChild.children.at(-1).textContent.includes('放不下'));
for(const action of ['fight','flee']){
  // Neither way out grants rewards. A lost fight may take box materials, never staged loot.
  const rest=()=>JSON.stringify([s.staging,s.boxes[1],s.exploreXp,s.discoveredItems]);
  const before=rest(), nails=g.inBox('rust_nail');
  s.ambush={enemy:2,level:3};g.restoreExploration();get(action).onclick();
  if(action==='fight')for(let i=0;i<3;i++)g.miss();
  assert.equal(rest(),before);
  assert.equal(g.inBox('rust_nail'),nails-(action==='fight'?D.getDefeatLoss(3,s.rep).items:1)); // No gold: the robber takes one item on escape.
}
console.log('Ambush rewards: 15 matchups, all eligible tiers, overflow, defeat, escape passed');
const html=fs.readFileSync('index.html','utf8'), cache=fs.readFileSync('sw.js','utf8');
for(const [,url] of html.matchAll(/"([.][/][^"]+[?]v=[^"]+)"/g))assert(cache.includes(url));
console.log('Exploration checks passed');
// Check both edges of a purple arc crossing 0°, before and after touch.
for(const [angle,hit] of [[349.99,false],[350,true],[0,true],[20,true],[20.01,false]]){
  const b=boot();
  vm.runInContext('Math.random=()=>.5',b.c);
  b.game.startCapture({enemy:{name:'test',icon:'!'},tInfo:b.D.TIERS[5]});
  vm.runInContext('setPointer('+angle+')',b.c);
  const arc=b.get('capArc').d, needle=b.get('capNeedle').transform;
  assert(b.get('stageBox').innerHTML.includes('stroke-linecap="butt"'));
  const touch={isPrimary:true,button:0,preventDefault:noop};
  b.get('triggerPad').onpointerdown(touch);
  b.get('triggerPad').onpointerdown(touch);
  assert.equal(b.game.hits,hit?1:0);
  assert.equal(b.game.stability,hit?100:66);
  b.c.frame(performance.now()+30);
  assert.equal(b.get('capNeedle').transform,needle);
  assert.equal(b.get('capArc').d,arc);
  b.c.frame(performance.now()+150);
  assert.equal(b.get('capNeedle').transform,needle);
  if(hit)assert.notEqual(b.get('capArc').d,arc);
}
console.log('Ring boundaries, frozen frame, double press passed');

for(const win of [true,false]){
  const b=boot();
  b.state.ambush={level:2,enemy:0}; b.game.restoreExploration();
  b.get('fight').onclick();
  if(win)for(let i=0;i<4;i++)b.game.hit();
  else for(let i=0;i<2;i++)b.game.miss();
  b.c.setPointer(win?0:180);
  b.game.pressCapture();
  b.c.frame(performance.now()+20);
  assert(b.state.ambush);
  b.c.frame(performance.now()+150);
  assert.equal(b.state.ambush,null);
}
console.log('Last hit and miss hold their frame before settlement');
