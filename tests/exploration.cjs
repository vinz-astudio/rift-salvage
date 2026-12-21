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
  vm.runInContext('Math.random=()=>.5',c);
  for (const file of ['data','items-extra','recipes-ur','feedback','adventure','app']) {
    let src = fs.readFileSync(file + '.js','utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
      grabSampleRgba = () => new Uint8ClampedArray(4096);
      globalThis.setPointer=a=>{capAngle=a;capTargetDeg=350;paintRing()}; globalThis.game = { state, D, silhouetteHtml, stableSignal, sceneCategory, scanOdds, previewTest(feat){mainMode="ar";readSignal=()=>({live:true,feat});refreshPreview();readSignal=()=>{throw Error("resampled")}}, pickTierFromExplore, generateMerchantOffer, renderExploreLicense,
        startCapture, runScan, restoreExploration, supplies, ambushProfile, addLoot, renderBag, redraw:id=>id==='bagFilter'?renderBag():renderLab(), step:x=>{lab.phase='step';Object.assign(lab.stepDraft,x);renderLab()}, setBox:(...a)=>{state.boxes[0]=a.map(([id,count],i)=>({uid:900+i,id,count,x:i,y:0,shape:[[0,0]]}))}, inBox:id=>state.boxes[0].filter(x=>x.id===id).reduce((n,x)=>n+x.count,0), get target(){return activeTarget},
        pressCapture, get hits(){return capHits}, get stability(){return capStab}, enterRiftHole,get holes(){return riftHoles},get candidates(){return riftHoles.map(h=>h.itemTarget)},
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
assert.deepEqual(Array.from(D.EXPLORE_LEVELS,x=>x.probs[5]),[0,.05,.3,1,4]);
assert.deepEqual(Array.from(D.EXPLORE_LEVELS,x=>x.probs[4]),[.2,.95,2.7,5,15]);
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
assert(get('restExplorePane').innerHTML.includes('2.7'));
roll(.99999);
get('mainScanPad').onclick();
assert(g.candidates.every(x=>x.tier===5));
// Fixed fees never touch materials.
const [fee4,fee5]=[4,5].map(lv=>D.getSpecialScanCost(lv,s.rep));
assert.deepEqual([fee4,fee5],[50,100]);
assert.equal(D.getSpecialScanCost(3,s.rep),0);
for(const rep of [0,20,220,10000]) assert.deepEqual([4,5].map(lv=>D.getSpecialScanCost(lv,rep)),[50,100]);
get('stageBox').innerHTML='untouched';
s.gold=fee4-1;get('scan4').onclick();
assert.equal(get('stageBox').innerHTML,'untouched');
s.gold=2000;
assert.equal(new Set(g.candidates.map(x=>x.itemId)).size,3);
assert.equal(s.vault.rotten_beef,15);
const offered=g.holes;
get('scan4').onclick();
assert(get('stageBox').innerHTML.includes('id="scanGo"'));
assert.equal(s.vault.rotten_beef,15);
get('scanCancel').onclick();
assert.equal(s.vault.rotten_beef,15);
assert.equal(g.holes,offered);
assert.equal(g.holes.length,3);
assert.equal(s.gold,2000);
// Reputation can change between opening the fee card and departure.
get('scan4').onclick();
s.rep+=20;
get('scanGo').onclick();
assert.equal(s.gold,1950);
s.rep-=20;
for(const lv of [4,5]){
  get('scan'+lv).onclick();
  get('scanGo').onclick();
  assert(g.candidates.every(x=>x.tier===5));
  assert.equal(new Set(g.candidates.map(x=>x.itemId)).size,3);
}
assert.equal(s.gold,1800);
assert.equal(s.vault.rotten_beef,15);
g.startCapture(g.candidates[0]);
for(let i=0;i<6;i++)g.hit();
assert(s.boxes[0].some(x=>D.ITEMS[x.id].tier===5));
s.vault={rotten_beef:5};s.gold=fee4;g.setBox(['rotten_beef',2],['ember_heart',10]);
s.arResonance=0;roll(.46);
get('scan4').onclick();
get('scanGo').onclick();
assert.equal(s.gold,0);
roll(.46);g.enterRiftHole(g.holes[0].id);roll(0);assert.equal(g.candidates.length,0);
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
s.boxGold=20;s.gold=500;s.ambush={enemy:1,level:3};g.restoreExploration();
get('flee').onclick();assert.equal(g.inBox('rotten_beef'),0);assert.equal(s.boxGold,10);assert.equal(s.gold,500);
s.boxGold=17;s.gold=500;s.ambush={enemy:2,level:3};g.restoreExploration();
get('flee').onclick();assert.equal(s.boxGold,0);assert.equal(s.gold,500);
s.ambush={enemy:1,level:4};g.restoreExploration();
get('fight').onclick();
assert(get('stageBox').innerHTML.includes('反击'));
for(let i=0;i<3;i++)g.miss();
assert.equal(s.ambush,null);
const xp=s.exploreXp;
s.arResonance=0;get('mainScanPad').onclick();roll(.46);g.enterRiftHole(g.holes[0].id);get('fight').onclick();
for(let i=0;i<4;i++)g.hit();
assert(s.ambush); // Purple difficulty needs six hits.
g.hit();g.hit();
assert.equal(s.exploreXp,xp+16);
assert.equal(s.ambush,null);
assert(get('scanBar').hidden);
get('btnConfirmLoot').onclick();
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
  const expected = level===5 ? [0,0,27,42,23,8] : g.scanOdds(level+1,null).probs;
  assert.deepEqual(Array.from(rewards.probs),Array.from(expected));
  assert.equal(difficulty,D.TIERS[5]);
  for (let enemy=0;enemy<3;enemy++) {
    let lower=0;
    for (let tier=0;tier<expected.length;tier++) {
      const p=expected[tier];
      if (!p) continue;
      s.boxes=[[]];s.staging=[];s.discoveredItems=[];
      const before=s.exploreXp;
      s.ambush={enemy,level};g.restoreExploration();
      get('fight').onclick();
      assert.equal(g.target.tInfo,difficulty);
      roll(.6);
      for(let i=1;i<difficulty.hits;i++)g.hit();
      assert.equal(s.boxes[0].length,0);
      roll((lower+p/2)/100);g.hit();
      assert.equal(s.ambush,null);
      assert.equal(s.exploreXp,before+10+2*level);
      assert.equal(s.boxes[0].length,2);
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
  return get('ambushTitle').textContent || get('stageBox').firstElementChild.textContent;
}
{
  const {gold,items}=D.getDefeatLoss(5,s.rep);
  s.vault={rotten_beef:50};
  g.setBox(['rotten_beef',4],['ember_heart',3],['rotten_beef',30]);
  s.boxGold=gold+50;s.gold=999;
  assert(defeat(2,5,.1).includes('收纳箱里的 '+gold+' 金币'));
  assert.equal(s.boxGold,50);assert.equal(s.gold,999);assert.equal(g.inBox('rotten_beef'),34);
  assert(defeat(0,5,.9).includes('叼走了'));
  assert.equal(s.boxGold,50);assert.equal(s.gold,999);assert.equal(g.inBox('rotten_beef'),34-items);
  s.boxGold=0;defeat(1,1,.1);
  assert.equal(g.inBox('rotten_beef'),34-items-D.getDefeatLoss(1,s.rep).items);
  g.setBox(['ember_heart',3]);s.boxGold=7;s.gold=999;defeat(1,5,.9);
  assert.equal(s.boxGold,0);assert.equal(s.gold,999);assert.equal(g.inBox('ember_heart'),3);
  assert(defeat(1,5,.9).includes('没有可损失'));
  assert.equal(s.vault.rotten_beef,50);
}
console.log('Special fees and defeat losses passed');
{ // One long case: loot fills from the left, overflow opens the window, transfer empties it and lets waiting items in.
  const b=boot(),t=b.state;let opened=0;
  b.get('drawer').classList.add=k=>{if(k==='open')opened++};
  const nail=(x,y,uid)=>({uid,id:'rust_nail',x,y,shape:[[0,0]],count:b.D.getStackCap('rust_nail')});
  const fill=(cols,skip=()=>false)=>{const a=[];for(let x=0;x<cols;x++)for(let y=0;y<6;y++)if(!skip(x,y))a.push(nail(x,y,5000+a.length));return a};
  assert.equal(t.bagCols,12);
  t.staging=[];t.boxes=[fill(12,x=>x===5||x===6)];                    // the gap spans the old border between two boxes
  assert.equal(b.game.addLoot('neon_eel',1).overflowed,0);
  const eel=t.boxes[0].at(-1);assert(eel.shape.every(([x])=>[5,6].includes(eel.x+x)));
  t.boxes=[[{uid:1,id:'rotten_beef',count:3,x:7,y:0,shape:b.D.normalizeShape(b.D.ITEMS.rotten_beef.shape)}]];
  b.game.addLoot('rotten_beef',2);assert.equal(t.boxes[0].length,1);assert.equal(t.boxes[0][0].count,5);
  t.boxes=[fill(12)];
  vm.runInContext('Math.random=()=>.5',b.c);
  b.get('mainScanPad').onclick();
  b.game.startCapture(b.game.candidates.find(x=>!x.isMerchant));
  const hits=b.game.target.tInfo.hits;for(let i=0;i<hits;i++)b.game.hit();
  assert(t.staging.length>0);assert.equal(opened,1);
  b.game.renderBag();assert(b.get('stagingArea').innerHTML.includes('收纳箱满了'));
  for(const it of t.staging) assert(b.get('stagingArea').innerHTML.includes(b.game.silhouetteHtml(it.shape)));
  const energy=t.energy=12,before=b.get('stageBox').innerHTML;
  b.get('mainScanPad').onclick();                                    // blocked until the player decides
  assert.equal(opened,2);assert.equal(b.get('stageBox').innerHTML,before);
  t.vault={};b.get('btnTeleBox').onclick();
  assert.equal(t.energy,energy-b.D.BOX_TELEPORT_COST);assert.equal(t.vault.rust_nail,72*b.D.getStackCap('rust_nail'));
  assert.equal(t.staging.length,0);assert(t.boxes[0].length>0);
  t.boxes=[fill(12)];b.get('btnClearAll').onclick();assert.equal(t.boxes[0].length,72);
  b.get('btnClearAll').onclick();assert.equal(t.boxes[0].length,0);

  // Column by column, dearer each time, up to the limit.
  t.gold=1e6;let last=0;
  while(t.bagCols<36){const g0=t.gold,c0=t.bagCols;b.get('btnAddCol').onclick();assert.equal(t.bagCols,c0+1);assert(g0-t.gold>last);last=g0-t.gold}
  b.get('btnAddCol').onclick();assert.equal(t.bagCols,36);b.game.renderBag();assert(b.get('btnAddCol').hidden);

  // The map under the case always shows every column, how full it is, and the part on screen. Dragging it moves the view.
  const pane=b.get('bagScroll'),map=b.get('bagMap'),thumb=b.get('bagThumb').style;
  Object.assign(pane,{clientWidth:432,scrollLeft:0});b.get('bagGrid').offsetWidth=36*54;map.getBoundingClientRect=()=>({left:0,width:360});
  t.boxes=[fill(3)];b.game.renderBag();
  const bars=[...b.get('bagFill').innerHTML.matchAll(/--full:(\d+)%/g)].map(m=>+m[1]);
  assert.equal(bars.length,36);assert.deepEqual(bars.slice(0,4),[100,100,100,0]);
  assert(b.get('bagNote').textContent.includes('还空 198 格'));
  assert.equal(thumb.left,'0%');assert(Math.abs(parseFloat(thumb.width)-22.2)<.1);
  map.onpointermove({clientX:300});assert.equal(pane.scrollLeft,0,'hovering does nothing');
  map.onpointerdown({clientX:180});assert.equal(pane.scrollLeft,36*54/2-216);assert(Math.abs(parseFloat(thumb.left)-38.9)<.1);map.onpointerup();

  // One item: a tap opens a floating menu beside it, holding lifts it, and letting go drops it on the lit cells.
  const grid=b.get('bagGrid'),box=(left,top,width,height)=>()=>({left,top,width,height,right:left+width,bottom:top+height});
  grid.getBoundingClientRect=box(-100,50,36*54,324);b.get('bagCase').getBoundingClientRect=box(0,40,440,346);pane.getBoundingClientRect=box(10,50,420,324);
  const menu=b.get('itemMenu');Object.assign(menu,{offsetWidth:270,offsetHeight:130});
  const at=(x,y)=>({clientX:-100+(x+.5)*54,clientY:50+(y+.5)*54,pointerId:1}),tap=(x,y)=>{vm.runInContext('Date.now=()=>'+(1e13+(clock+=1000)),b.c);grid.onclick(at(x,y))};let clock=0;
  let timers=[];b.c.setTimeout=f=>timers.push(f);b.c.clearTimeout=n=>{delete timers[n-1]};const wait=()=>{const q=timers;timers=[];q.forEach(f=>f?.())};
  const L=b.D.normalizeShape(b.D.ITEMS.neon_eel.shape),it={uid:77,id:'neon_eel',count:1,x:3,y:4,shape:L},pos=()=>it.x+','+it.y;
  t.boxes=[[it,nail(3,1,78)]];b.game.renderBag();assert(menu.hidden);
  tap(4,4);assert(!menu.hidden);assert(parseFloat(menu.style.top)+130<=(50-40)+4*54,'the menu floats above a low item');assert(parseFloat(menu.style.left)>=4&&parseFloat(menu.style.left)+270<=440);
  assert(b.get('bagCase').getBoundingClientRect&&menu.innerHTML.includes('itemTurn')&&menu.innerHTML.includes('itemDrop'));
  tap(4,4);assert(menu.hidden,'second tap closes');
  const hold=(x,y)=>{grid.onpointerdown(at(x,y));wait()},move=(x,y)=>grid.onpointermove(at(x,y+.7)),land=()=>b.get('bagLand').innerHTML;   // carried .7 cell above the finger
  hold(4,4);assert.equal(b.get('bagLift').hidden,false);assert(b.get('itemLayer').innerHTML.includes(' gone'));
  move(5,2);assert.equal(land().split('class="ok"').length-1,4,'four cells light up');assert.equal(pos(),'3,4','still in the air');
  move(4,1);assert(land().includes('"ok"'),'the nearest free row is offered');move(5,2);grid.onpointerup();assert.equal(pos(),'4,2');assert.equal(b.get('bagLift').hidden,true);assert.equal(land(),'');
  hold(5,2);move(5,12);assert(land()===''||land().includes('"bad"'));grid.onpointerup();assert.equal(pos(),'4,2','outside it returns');
  hold(5,2);move(9,4);grid.onpointercancel();assert.equal(pos(),'4,2','an interrupted touch returns it');
  grid.onpointerdown(at(5,2));grid.onpointermove(at(3,2));wait();assert.equal(b.get('bagLift').hidden,true,'a swipe scrolls, it does not lift');grid.onpointerup();
  pane.scrollLeft=0;b.c.requestAnimationFrame=f=>{b.c.frame=f};hold(5,2);grid.onpointermove({clientX:425,clientY:200});b.c.frame();assert(pane.scrollLeft>0,'the case slides along at the edge');grid.onpointercancel();
  tap(5,2);b.get('itemTurn').onclick();assert.equal(new Set(it.shape.map(p=>p[0])).size,1);
  assert(it.shape.every(([,y])=>it.y+y<6),'turning stays inside');b.get('itemFlip').onclick();
  b.get('itemDrop').onclick();assert.equal(t.boxes[0].length,2);b.get('itemDrop').onclick();assert.equal(t.boxes[0].length,1);assert(menu.hidden);
  t.boxes=[fill(36).slice(0,150)];const n0=t.boxes[0].reduce((n,x)=>n+x.count,0),begun=performance.now();
  b.get('btnAutoSort').onclick();assert.equal(t.boxes[0].reduce((n,x)=>n+x.count,0),n0);assert(performance.now()-begun<1500,'sorting is quick');
  for(const x of t.boxes[0])assert(x.x>=0&&x.x<36);

  // Old saves: boxes line up side by side and nothing overlaps or moves inside its box.
  db.rift_bistro_v7=JSON.stringify({...t,bagCols:undefined,activeBox:2,boxes:[[{...it,x:1,y:2,shape:L}],[],[{...it,uid:79,x:0,y:5,shape:L}]]});
  const o=boot().state;assert.equal(o.bagCols,18);assert.equal(o.boxes.length,1);
  assert.equal(JSON.stringify(o.boxes[0].map(x=>[x.x,x.y])),'[[1,2],[12,5]]');assert.equal(o.activeBox,undefined);
  db.rift_bistro_v7=JSON.stringify(o);assert.equal(boot().state.boxes[0].map(x=>x.x).join(),'1,12'); // loading twice changes nothing
}
{ // Filters: the bag dims and counts, the lab hides, and chosen items stay visible.
  const b=boot(),t=b.state,shape=id=>b.D.normalizeShape(b.D.ITEMS[id].shape);
  t.boxes=[[{uid:2,id:'rad_fish',count:2,x:0,y:0,shape:shape('rad_fish')},{uid:3,id:'rotten_beef',count:7,x:8,y:3,shape:shape('rotten_beef')}]];
  t.vault={rotten_beef:5,rad_fish:5,ash_salt:5};
  const press=(bar,key,val)=>{const btn={dataset:{fkey:key,fval:String(val)}};b.get(bar).querySelectorAll=()=>[btn];b.game.redraw(bar);btn.onclick()};
  press('bagFilter','cat','meat');
  assert(b.get('bagNote').textContent.includes('符合 7 份'));
  assert.equal(b.get('itemLayer').innerHTML.split('filtered-out').length-1,1);
  press('bagFilter','tier',5);assert(b.get('bagNote').textContent.includes('符合 0 份'));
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
  const grab=play=>{t.boxes=[[]];t.staging=[];b.game.startCapture(target());play();return q()};
  const sum=r=>Object.values(r).reduce((x,y)=>x+y,0);
  for(const luck of [0,.5,.9999]){
    vm.runInContext('Math.random=()=>'+luck,b.c);
    const fast=grab(()=>{for(let i=0;i<n;i++){assert.equal(b.game.pace(),'fast');b.game.quick()}});
    assert.equal(fast[id],4);assert.equal(sum(fast),luck<0.45?6:8);
    const slow=grab(()=>{for(let i=0;i<n;i++)b.game.hit()});
    assert.equal(slow[id],1);assert.equal(sum(slow),2);
    const mid=grab(()=>{b.roll(.5);b.game.quick();b.roll(luck);b.game.miss();assert.equal(b.game.pace(),'normal');for(let i=1;i<n;i++)b.game.quick()});
    assert.equal(mid[id],1+Math.floor(luck*3));
  }
  b.game.startCapture(target());b.game.spin(359);assert.equal(b.game.pace(),'fast'); // the arc itself never costs the bonus
  b.game.spin(120);assert.equal(b.game.pace(),n>1?'normal':'slow');b.game.spin(360*n);assert.equal(b.game.pace(),'slow');
  for(const [play,want] of [['quick',6],['hit',2]]){
    t.boxes=[[]];t.staging=[];t.ambush={enemy:0,level:1};b.game.restoreExploration();b.get('fight').onclick();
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
  gold=t.gold=1500;
  for(let i=0;i<10;i++){b.get('scan4').onclick();b.get('scan5').onclick();}
  assert.equal(t.gold,0,'ten paired repeat scans cost 1,500');
  gold=t.gold=fee(4)-1;b.get('scan4').onclick();assert.equal(t.gold,gold);
  t.gold=1e5;vm.runInContext('Date=RealDate',b.c);day('2026-12-22T00:01:00');b.get('scan4').onclick();assert(card(),'a new day asks again');assert.equal(t.gold,1e5);
}
console.log('Storage boxes, filters and pace passed');
s.boxes=[Array.from({length:72},(_,i)=>({uid:1000+i,id:'rust_nail',x:i%12,y:Math.floor(i/12),shape:[[0,0]],count:1}))];
s.ambush={enemy:0,level:5};g.restoreExploration();roll(.9999);
get('fight').onclick();
for(let i=0;i<6;i++)g.hit();
assert.equal(s.staging.length,2);
assert.equal(s.staging[0].id,'rift_steak');
assert(get('stageBox').firstElementChild.children.at(-1).textContent.includes('放不下'));
s.boxGold=0;for(const action of ['fight','flee']){
  // Neither way out grants rewards. A lost fight may take box materials, never staged loot.
  const rest=()=>JSON.stringify([s.staging,s.exploreXp,s.discoveredItems]);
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
{ // The plate: every layer of the arc shares one shape, the pointer stands on it, and stars and hearts follow the score.
  const b=boot();vm.runInContext('Math.random=()=>.5',b.c);
  b.game.startCapture({enemy:{name:'test',icon:'!'},tInfo:b.D.TIERS[1]});
  for(const id of ['capArcEdge','capArcCandy'])assert.equal(b.get(id).d,b.get('capArc').d);
  const turn=s=>+s.match(/rotate\((-?[\d.]+)/)[1];assert.equal(turn(b.get('capNeedle').transform),-turn(b.get('capFace').transform));
  const count=(id,k)=>b.get(id).innerHTML.split('class="'+k+'"').length-1;
  assert.equal(count('capHitsTxt','got'),0);assert.equal(count('capLives','lost'),0);
  b.game.quick();assert.equal(count('capHitsTxt','got'),1);b.game.miss();assert.equal(count('capLives','lost'),1);b.game.miss();assert.equal(count('capLives','lost'),2);
  const css=fs.readFileSync('styles.css','utf8');assert(css.includes('--ring: max(190px, min(88cqw, calc(100cqh - 226px), 420px))')&&css.includes('.stage { container-type: size; }'));
}
console.log('Ring boundaries, frozen frame, double press passed');

for(const win of [true,false]){
  const b=boot(); b.roll(.5);
  b.state.ambush={level:2,enemy:0}; b.game.restoreExploration();
  b.get('fight').onclick();
  if(win)for(let i=0;i<5;i++)b.game.hit();
  else for(let i=0;i<2;i++)b.game.miss();
  b.c.setPointer(win?0:180);
  b.game.pressCapture();
  b.c.frame(performance.now()+20);
  assert(b.state.ambush);
  b.c.frame(performance.now()+150);
  assert.equal(b.state.ambush,null);
}
console.log('Last hit and miss hold their frame before settlement');

{
  const flat = new Uint8ClampedArray(4096);
  const grid = flat.map((_,i) => ((i>>2)+(i>>7))%2*255);
  const low = D.analyzeFrameData(flat,0), high = D.analyzeFrameData(grid,0);
  for (let level=1;level<=5;level++) {
    const base = g.scanOdds(level,null).probs;
    for (const feat of [null,low,high,{T:30,D:50}]) {
      const {probs,top} = g.scanOdds(level,feat);
      assert(Math.abs(probs.reduce((a,b)=>a+b)-100)<1e-9);
      assert(Math.abs(probs[top]-base[top]*(feat===high?2:feat && feat.T===30?1.4:1))<1e-9);
      assert(probs.every((p,i)=>i===base.indexOf(Math.max(...base))||i===top||p===base[i]));
    }
  }
  for(const [feat,tier] of [[low,3],[high,4]]) {
    for (const key of Object.keys(db)) delete db[key];
    const t=boot();
    const hint={classList:{add:noop}};
    t.get('stageBox').querySelector=()=>hint;
    t.c.signalFrame=feat;
    vm.runInContext('game.previewTest(signalFrame)',t.c);
    assert(hint.innerHTML.includes('红 '+(tier===3?'0.2':'0.4')+'%'));
    t.roll(.997);
    t.runScan(1);
    assert(t.game.holes.every(x=>x.tierInfo.id===tier));
  }
  console.log('AR preview and actual 99.7 percentile match, levels 1-5 odds passed');
}

{
  const frame = (r,g,b,T=10,D=20) => ({live:true,feat:{r,g,b,L:120,T,D,V:10}});
  let p = g.stableSignal(null,frame(30,150,40));
  assert.equal(p.cats[0],'plant');
  for(let i=0;i<80;i++) {
    p=g.stableSignal(p,frame(32+i%5,150,42,10+i%4,20+i%3));
    assert.equal(p.cats[0],'plant'); assert.equal(p.bonus,15);
  }
  const blue=frame(20,40,160,60,80);
  for(let i=1;i<=3;i++) {
    p=g.stableSignal(p,blue);
    assert.equal(p.cats[0],i<3?'plant':'sea');
  }
  assert.equal(p.bonus,70);
  const n={};
  for(let i=0;i<300;i++){const cat=g.sceneCategory(p,(i+.5)/300);n[cat]=(n[cat]||0)+1}
  assert.equal(n.sea,165);assert.equal(n[p.cats[1]],75);assert.equal(Object.keys(n).length,5);
  console.log('Scene stability: 80 noisy frames, 3-frame switch and 55/25/20 category mix passed');
}

// Every occupied and empty position must match the inventory, including gaps in U and L shapes.
{
  const defs = Object.values(D.ITEMS);
  for (const def of defs) {
    const html = g.silhouetteHtml(def.shape);
    const {w,h} = D.shapeBounds(def.shape);
    assert(html.includes('grid-template-columns:repeat('+w+',max-content)'), 'columns must follow the enlarged ring cells: '+def.name);
    const cells = [...html.matchAll(/class="sil-cell (e?)"/g)];
    assert.equal(cells.length,w*h);
    for(let i=0;i<cells.length;i++){
      const filled=def.shape.some(([x,y])=>x===i%w && y===Math.floor(i/w));
      assert.equal(cells[i][1]==='',filled,def.name+' cell '+i);
    }
  }
  console.log('Inventory silhouette cells and adaptive columns passed:',defs.length);
}
