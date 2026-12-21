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
        startCapture, runScan, restoreExploration, supplies, ambushProfile, addLoot, renderBag, redraw:id=>id==='bagFilter'?renderBag():renderLab(), step:x=>{lab.phase='step';Object.assign(lab.stepDraft,x);renderLab()}, setBox:(...a)=>{state.boxes[state.activeBox]=a.map(([id,count],i)=>({uid:900+i,id,count,x:i,y:0,shape:[[0,0]]}))}, inBox:id=>state.boxes[state.activeBox].filter(x=>x.id===id).reduce((n,x)=>n+x.count,0), get target(){return activeTarget},
        pressCapture, get hits(){return capHits}, get stability(){return capStab}, get candidates(){return candidates},
        quick: () => { capTravel = 40; judgeCaptureTap(capTargetDeg); globalThis.frame(performance.now()+150); }, pace: () => capturePace(), spin: d => { capTravel += d; },
        hit: () => { capTravel = 900; judgeCaptureTap(capTargetDeg); globalThis.frame(performance.now()+150); },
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
{ // Filters: the bag dims and counts, the lab hides, and chosen items stay visible.
  const b=boot(),t=b.state,seen=[];
  const shape=id=>b.D.normalizeShape(b.D.ITEMS[id].shape);
  t.boxes=[[{uid:1,id:'rotten_beef',count:3,x:0,y:0,shape:shape('rotten_beef')}],[{uid:2,id:'rad_fish',count:2,x:0,y:0,shape:shape('rad_fish')},{uid:3,id:'rotten_beef',count:4,x:3,y:3,shape:shape('rotten_beef')}]];
  t.activeBox=1;t.vault={rotten_beef:5,rad_fish:5,ash_salt:5};
  const press=(bar,key,val)=>{const btn={dataset:{fkey:key,fval:String(val)}};b.get(bar).querySelectorAll=()=>[btn];b.game.redraw(bar);btn.onclick()};
  b.c.document.createElement=()=>{const el={style:{setProperty:noop},classList:{add:noop}};seen.push(el);return el};
  press('bagFilter','cat','meat');
  seen.length=0;b.game.renderBag();
  assert(b.get('boxBar').innerHTML.includes('箱 #1 (符合 3)')&&b.get('boxBar').innerHTML.includes('箱 #2 (符合 4)'));
  assert(b.get('bagFilter').innerHTML.includes('共 7 份符合'));
  const icons=seen.filter(x=>x.className?.startsWith('item-icon-center'));
  assert.equal(icons.length,2);assert.equal(icons.filter(x=>x.className.includes('filtered-out')).length,1);
  press('bagFilter','tier',5);assert(b.get('bagFilter').innerHTML.includes('共 0 份符合'));
  b.game.step({main:{source:'vault',id:'rad_fish'}});
  press('labFilter','cat','meat');
  const html=b.get('labRoot').innerHTML,part=(a,z)=>html.slice(html.indexOf('id="'+a),html.indexOf('id="'+z));
  assert(part('poolMain','poolAux').includes('rotten_beef')&&part('poolMain','poolAux').includes('rad_fish'));
  assert(part('poolAux','poolSeas').includes('rotten_beef')&&!part('poolAux','poolSeas').includes('rad_fish'));
  assert(part('poolSeas','poolMethods').includes('ash_salt')); // seasonings ignore the food type
  press('labFilter','tier',5);
  assert(b.get('labRoot').innerHTML.includes('没有符合筛选的素材'));
}
{ // Pace: first-lap hits earn extra, a missed tap or one extra lap is normal, repeated laps give the minimum.
  const b=boot(),t=b.state,q=()=>{const r={};for(const it of [...t.boxes.flat(),...t.staging])r[it.id]=(r[it.id]||0)+it.count;return r};
  const id='rotten_beef',def=b.D.ITEMS[id],target=()=>({itemId:id,def,tier:0,level:1,tInfo:b.D.TIERS[def.tier]}),n=b.D.TIERS[def.tier].hits;
  const grab=play=>{t.boxes=[[],[]];t.staging=[];b.game.startCapture(target());play();return q()};
  const sum=r=>Object.values(r).reduce((x,y)=>x+y,0);
  for(const luck of [0,.5,.9999]){
    vm.runInContext('Math.random=()=>'+luck,b.c);
    const fast=grab(()=>{for(let i=0;i<n;i++){assert.equal(b.game.pace(),'fast');b.game.quick()}});
    assert.equal(fast[id],4);assert.equal(sum(fast),8);
    const slow=grab(()=>{for(let i=0;i<n;i++)b.game.hit()});
    assert.equal(slow[id],1);assert.equal(sum(slow),2);
    const mid=grab(()=>{b.game.quick();b.game.miss();assert.equal(b.game.pace(),'normal');for(let i=1;i<n;i++)b.game.quick()});
    assert.equal(mid[id],1+Math.floor(luck*3));
  }
  b.game.startCapture(target());b.game.spin(359);assert.equal(b.game.pace(),'fast'); // the arc itself never costs the bonus
  b.game.spin(120);assert.equal(b.game.pace(),n>1?'normal':'slow');b.game.spin(360*n);assert.equal(b.game.pace(),'slow');
  for(const [play,want] of [['quick',2],['hit',1]]){
    t.boxes=[[],[]];t.staging=[];t.ambush={enemy:0,level:1};b.game.restoreExploration();b.get('fight').onclick();
    const hits=b.game.target.tInfo.hits;for(let i=0;i<hits;i++)b.game[play]();
    assert.equal(t.ambush,null);assert.equal(sum(q()),want);
  }
}
{ // Fee card: ticking the box skips it for both levels until the next day, but never skips the gold check.
  const b=boot(),t=b.state,day=x=>vm.runInContext('Date=class extends Date{constructor(...a){a.length?super(...a):super('+JSON.stringify(x)+')}}',b.c);
  vm.runInContext('globalThis.RealDate=Date;Math.random=()=>.5',b.c);day('2026-12-21T10:00:00');
  t.exploreLv=3;t.gold=1e5;const fee=l=>b.D.getSpecialScanCost(l,t.rep),card=()=>b.get('stageBox').innerHTML.includes('id="scanGo"');
  b.get('feeAgree').checked=false;b.get('scan4').onclick();assert(card()&&b.get('stageBox').innerHTML.includes('今日别再问'));b.get('scanGo').onclick();
  b.get('scan4').onclick();assert(card());b.get('feeAgree').checked=true;b.get('scanCancel').onclick();
  b.get('scan4').onclick();assert(card(),'cancel must not agree');b.get('scanGo').onclick();
  let gold=t.gold;b.get('scan5').onclick();assert(!card());assert.equal(t.gold,gold-fee(5));
  gold=t.gold=fee(4)-1;b.get('scan4').onclick();assert.equal(t.gold,gold);
  t.gold=1e5;vm.runInContext('Date=RealDate',b.c);day('2026-12-22T00:01:00');b.get('scan4').onclick();assert(card(),'a new day asks again');assert.equal(t.gold,1e5);
}
console.log('Storage boxes, filters and pace passed');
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
