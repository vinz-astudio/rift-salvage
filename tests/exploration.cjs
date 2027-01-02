// Run with node tests/exploration.cjs from the project root.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const db = {};
function boot(openings = false) {
  const elements = {};
  const get = id => elements[id] ??= {
    classList: { contains: () => false, toggle: noop, add: noop, remove: noop },
    style: {setProperty: noop}, dataset: {}, getBoundingClientRect: () => ({left:0,top:0,width:440,height:324,right:440,bottom:324}), firstElementChild: {children:[], appendChild(el){this.children.push(el)}}, querySelector:noop,querySelectorAll: () => [],
    setAttribute(k,v){this[k]=v}, addEventListener: noop, appendChild: noop
  };
  const c = vm.createContext({
    window: { addEventListener: noop }, navigator: { userAgent: '' },
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop },
    localStorage: { getItem: k => k === 'rift_radar' ? '{"way":"ar"}' : db[k], setItem: (k,v) => db[k] = v },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, requestAnimationFrame: fn => { c.frame=fn; return 1; },
    cancelAnimationFrame: noop, performance, confirm: () => { throw Error('native dialog freezes the camera'); }, console
  });
  vm.runInContext('Math.random=()=>.5',c);
  for (const file of ['data','items-extra','recipes-ur','feedback','adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let src = fs.readFileSync(file + '.js','utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
      grabSampleRgba = () => new Uint8ClampedArray(4096);
      globalThis.setPointer=a=>{capAngle=a;capTargetDeg=350;paintRing()}; globalThis.game = { state, D, silhouetteHtml, stableSignal, sceneCategory, scanOdds, previewTest(feat){mainMode="ar";readSignal=()=>({live:true,feat});refreshPreview();readSignal=()=>{throw Error("resampled")}}, pickTierFromExplore, generateMerchantOffer, renderExploreLicense,
        startCapture, runScan, restoreExploration, supplies, ambushProfile, addLoot, renderBag, fieldRecipes, useGoods, openMerchant, captureSpan, get merchant(){return activeMerchant}, redraw:id=>id==='bagFilter'?renderBag():renderLab(), step:pot=>{lab.view='pick';wip().pot=pot;renderLab()}, setBox:(...a)=>{state.boxes[0]=a.map(([id,count],i)=>({uid:900+i,id,count,x:i,y:0,shape:[[0,0]]}))}, inBox:id=>state.boxes[0].filter(x=>x.id===id).reduce((n,x)=>n+x.count,0), get target(){return activeTarget},
        pressCapture, get hits(){return capHits}, get stability(){return capStab}, enterRiftHole,get holes(){return riftHoles},get candidates(){return riftHoles.map(h=>h.itemTarget)},
        settle: () => { if (activeTarget?.rush) globalThis.frame(performance.now()+5000); }, win: () => { for (let i = 0; i < 300 && state.ambush; i++) { game.settle(); if (state.ambush) game.quick(); } },
        quick: () => { capTravel = 40; judgeCaptureTap(capTargetDeg); globalThis.frame(performance.now()+150); game.settle(); }, pace: () => capturePace(), spin: d => { capTravel += d; },
        hit: () => { capTravel = 900; judgeCaptureTap(capTargetDeg); globalThis.frame(performance.now()+150); game.settle(); },
        miss: () => { judgeCaptureTap((capTargetDeg+180)%360); globalThis.frame(performance.now()+150); } };
    })();`);
    vm.runInContext(src,c,{filename:file+'.js'});
    if (file === 'data' && !openings) Object.assign(c.window.RIFT_DATA.RING, { ready: 0, rush: 0, end: 0 });   // their own test is in v12.cjs
  }
  delete db.rift_tab_v1;   // these games share one save; the check for a second window is in cloud.cjs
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
assert.deepEqual(Array.from(D.EXPLORE_LEVELS,x=>x.probs[5]),[0,.06,.4,1.3,5]);
assert.deepEqual(Array.from(D.EXPLORE_LEVELS,x=>x.probs[4]),[.26,1.24,3.5,6.5,19.5]);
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
assert(get('restExplorePane').innerHTML.includes("3.5"));
assert.equal(get('restExplorePane').innerHTML.match(/<details class="rule-fold" data-fold="/g)?.length, 5);
assert.equal(get('restExplorePane').innerHTML.match(/data-permit=/g)?.length, 5);
assert(get('restExplorePane').innerHTML.includes(`<b>${g.D.COLLECTION.filter(r => s.urUnlocked.includes(r.id)).length} / ${g.D.COLLECTION.length}</b>`), 'the permit counts the recipes of the collection');
roll(.99999);
// The first catch of a new player is food for the first dish; after the opening anything may turn up.
get('mainScanPad').onclick(); assert(g.candidates.length && g.candidates.every(x=>x.itemId==='deer_mushroom'));
s.guide.done=true;
s.open.all=true;   // the tier-5 draw of three different foods is tested with everything open; a level-1 diner has fewer open foods
get('mainScanPad').onclick();
assert(g.candidates.every(x=>x.tier===5));
// Fixed fees never touch materials.
const [fee4,fee5]=[4,5].map(lv=>D.getSpecialScanCost(lv,s.rep));
assert.deepEqual([fee4,fee5],[400,1000]);
assert.equal(D.getSpecialScanCost(3,s.rep),0);
for(const rep of [0,20,220,10000]) assert.deepEqual([4,5].map(lv=>D.getSpecialScanCost(lv,rep)),[400,1000]);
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
assert.equal(s.gold,1600);
s.rep-=20;
for(const lv of [4,5]){
  get('scan'+lv).onclick();
  get('scanGo').onclick();
  assert(g.candidates.every(x=>x.tier===5));
  assert.equal(new Set(g.candidates.map(x=>x.itemId)).size,3);
}
assert.equal(s.gold,200);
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
s.cruiseActive=true;get('btnModeMap').onclick();get('expedition').onclick();          // an attack belongs to a cruise: a save without one drops it
{const f=JSON.parse(db.rift_bistro_v7);db.rift_bistro_v7=JSON.stringify({...f,cruiseActive:true});}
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
assert(get('stageBox').innerHTML.includes('rightPad'),'the same two keys as in a ruin');
assert.equal(g.target.battle.max,980,'level 4 bees: 1150 x .85, in tens');
for(let i=0;i<3;i++)g.miss();
assert.equal(s.ambush,null);
const xp=s.exploreXp;
s.arResonance=0;get('mainScanPad').onclick();roll(.46);g.enterRiftHole(g.holes[0].id);get('fight').onclick();
g.quick();assert(s.ambush);
g.win();
assert(s.exploreXp >= xp + 9 && s.exploreXp <= xp + 45);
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
  const expected = level===5 ? [0,0,24,36,30,10] : g.scanOdds(level+1,null).probs;
  assert.deepEqual(Array.from(rewards.probs),Array.from(expected));
  assert.equal(difficulty,D.ENCOUNTERS[level-1]);
  for (let enemy=0;enemy<3;enemy++) {
    let lower=0;
    for (let tier=0;tier<expected.length;tier++) {
      const p=expected[tier];
      if (!p) continue;
      s.boxes=[[]];s.staging=[];s.discoveredItems=[];
      const before=s.exploreXp;
      s.ambush={enemy,level};g.restoreExploration();
      get('fight').onclick();
      assert.deepEqual({...g.target.tInfo},{...vm.runInContext('window.RIFT_ADVENTURE',c).ringFor(vm.runInContext('window.RIFT_ADVENTURE',c).FOES[enemy],level)},'the same ring as in a ruin');
      assert.equal(g.target.tInfo.name,difficulty.name);
      roll(.6);
      g.target.battle.hp=1;
      assert.equal(s.boxes[0].length,0);
      roll((lower+p/2)/100);g.hit();
      assert.equal(s.ambush,null);
      assert(s.exploreXp >= before + Math.round((10 + 2 * level) * 0.55));
      assert(s.boxes[0].length >= 1 && s.boxes[0].length <=9);
      const item=s.boxes[0][0];
      assert(item.count % D.found(item.id,level)===0 && item.count <= 9*D.found(item.id,level));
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
  g.setBox(['rotten_beef',4],['ember_heart',3],['rotten_beef',130]);
  s.boxGold=gold+50;s.gold=999;
  assert(defeat(2,5,.1).includes('收纳箱里的 '+gold+' 金币'));
  assert.equal(s.boxGold,50);assert.equal(s.gold,999);assert.equal(g.inBox('rotten_beef'),134);
  assert(defeat(0,5,.9).includes('叼走了'));
  assert.equal(s.boxGold,50);assert.equal(s.gold,999);assert.equal(g.inBox('rotten_beef'),134-items);
  s.boxGold=0;defeat(1,1,.1);
  assert.equal(g.inBox('rotten_beef'),134-items-D.getDefeatLoss(1,s.rep).items);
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
  const fill=(cols,skip=()=>false)=>{const a=[];for(let x=0;x<cols;x++)for(let y=0;y<9;y++)if(!skip(x,y))a.push(nail(x,y,5000+a.length));return a};
  assert.equal(t.bagCols,8);
  t.staging=[];t.boxes=[fill(8,x=>x===5||x===6)];                     // a long item finds the two free columns
  assert.equal(b.game.addLoot('neon_eel',1).overflowed,0);
  const eel=t.boxes[0].at(-1);assert(eel.shape.every(([x])=>[5,6].includes(eel.x+x)));
  t.boxes=[[{uid:1,id:'rotten_beef',count:3,x:7,y:0,shape:b.D.normalizeShape(b.D.ITEMS.rotten_beef.shape)}]];
  b.game.addLoot('rotten_beef',2);assert.equal(t.boxes[0].length,1);assert.equal(t.boxes[0][0].count,5);
  t.boxes=[fill(8)];
  vm.runInContext('Math.random=()=>.5',b.c);
  b.get('mainScanPad').onclick();
  b.game.startCapture(b.game.candidates.find(x=>!x.isMerchant));
  const hits=b.game.target.tInfo.hits;for(let i=0;i<hits;i++)b.game.hit();
  assert(t.staging.length>0);assert.equal(opened,1);
  b.game.renderBag();assert(b.get('stagingArea').innerHTML.includes('收纳箱满了'));
  for(const it of t.staging) assert(b.get('stagingArea').innerHTML.includes('stage-art'));
  const energy=t.energy=12,before=b.get('stageBox').innerHTML;
  b.get('mainScanPad').onclick();                                    // blocked until the player decides
  assert.equal(opened,2);assert.equal(b.get('stageBox').innerHTML,before);
  t.vault={};b.get('btnTeleBox').onclick();
  assert.equal(t.energy,energy-b.D.BOX_TELEPORT_COST);assert.equal(t.vault.rust_nail,72*b.D.getStackCap('rust_nail'));
  assert.equal(t.staging.length,0);assert(t.boxes[0].length>0);
  t.boxes=[fill(8)];b.get('btnClearAll').onclick();assert.equal(t.boxes[0].length,72);
  b.get('btnClearAll').onclick();assert.equal(t.boxes[0].length,0);

  // Column by column, dearer each time, up to the limit.
  t.gold=6e7;let last=0;
  while(t.bagCols<32){const g0=t.gold,c0=t.bagCols;b.get('btnAddCol').onclick();assert.equal(t.bagCols,c0+1);assert(g0-t.gold>last);last=g0-t.gold}
  b.get('btnAddCol').onclick();assert.equal(t.bagCols,32);b.game.renderBag();assert(b.get('btnAddCol').hidden);

  // The map under the case always shows every column, how full it is, and the part on screen. Dragging it moves the view.
  const pane=b.get('bagScroll'),map=b.get('bagMap'),thumb=b.get('bagThumb').style;
  Object.assign(pane,{clientWidth:432,scrollLeft:0});b.get('bagGrid').offsetWidth=24*54;map.getBoundingClientRect=()=>({left:0,width:360});
  t.bagCols=24;t.boxes=[fill(3)];b.game.renderBag();   // the map is checked on a 24-column case
  const bars=[...b.get('bagFill').innerHTML.matchAll(/--full:(\d+)%/g)].map(m=>+m[1]);
  assert.equal(bars.length,24);assert.deepEqual(bars.slice(0,4),[100,100,100,0]);
  assert(b.get('bagNote').textContent.includes('还空 189 格'));
  assert.equal(thumb.left,'0%');assert(Math.abs(parseFloat(thumb.width)-33.3)<.1);
  map.onpointermove({clientX:300});assert.equal(pane.scrollLeft,0,'hovering does nothing');
  map.onpointerdown({clientX:180});assert.equal(pane.scrollLeft,24*54/2-216);assert(Math.abs(parseFloat(thumb.left)-33.3)<.1);map.onpointerup();

  // One item: a tap opens a floating menu beside it, holding lifts it, and letting go drops it on the lit cells.
  const grid=b.get('bagGrid'),box=(left,top,width,height)=>()=>({left,top,width,height,right:left+width,bottom:top+height});
  grid.getBoundingClientRect=box(-100,50,24*54,486);b.get('bagCase').getBoundingClientRect=box(0,40,440,508);pane.getBoundingClientRect=box(10,50,420,486);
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
  move(5,2);assert.equal(land().split('class="ok"').length-1,3,'three cells light up');assert.equal(pos(),'3,4','still in the air');
  move(4,1);assert(land().includes('"ok"'),'the nearest free row is offered');move(5,2);grid.onpointerup();assert.equal(pos(),'4,2');assert.equal(b.get('bagLift').hidden,true);assert.equal(land(),'');
  hold(5,2);move(5,14);assert(land()===''||land().includes('"bad"'));grid.onpointerup();assert.equal(pos(),'4,2','outside it returns');
  hold(5,2);move(9,4);grid.onpointercancel();assert.equal(pos(),'4,2','an interrupted touch returns it');
  grid.onpointerdown(at(5,2));grid.onpointermove(at(3,2));wait();assert.equal(b.get('bagLift').hidden,true,'a swipe scrolls, it does not lift');grid.onpointerup();
  pane.scrollLeft=0;b.c.requestAnimationFrame=f=>{b.c.frame=f};hold(5,2);grid.onpointermove({clientX:425,clientY:200});b.c.frame();assert(pane.scrollLeft>0,'the case slides along at the edge');grid.onpointercancel();
  tap(5,2);b.get('itemTurn').onclick();assert.equal(new Set(it.shape.map(p=>p[0])).size,1);
  assert(it.shape.every(([,y])=>it.y+y<9),'turning stays inside');assert(!menu.innerHTML.includes('itemFlip'));
  b.get('itemDrop').onclick();assert.equal(t.boxes[0].length,2);b.get('itemDrop').onclick();assert.equal(t.boxes[0].length,1);assert(menu.hidden);
  t.boxes=[fill(24).slice(0,150)];const n0=t.boxes[0].reduce((n,x)=>n+x.count,0),begun=performance.now();
  b.get('btnAutoSort').onclick();assert.equal(t.boxes[0].reduce((n,x)=>n+x.count,0),n0);assert(performance.now()-begun<1500,'sorting is quick');
  for(const x of t.boxes[0])assert(x.x>=0&&x.x<24);

  // Old saves (6 rows, several boxes): the case becomes 9 rows with at least as many cells; every item is packed again, nothing is lost or overlaps.
  db.rift_bistro_v7=JSON.stringify({...t,boxV:undefined,bagCols:undefined,activeBox:2,staging:[],boxes:[[{...it,x:1,y:2,shape:L},nail(0,0,90)],[],[{...it,uid:79,x:0,y:5,shape:L},{uid:91,id:'crystal_crab',count:1,x:2,y:2,shape:[[0,0],[2,0],[0,1],[1,1],[2,1]]}]]});
  const o=boot().state;assert.equal(o.bagCols,12);assert.equal(o.boxes.length,1);assert.equal(o.boxV,4);assert.equal(o.activeBox,undefined);
  assert.equal(o.boxes[0].length,3,'the two eels share a stack');assert.equal(o.boxes[0].find(x=>x.id==='neon_eel').count,2);assert.equal(o.staging.length,0);
  const cells=o.boxes[0].flatMap(x=>x.shape.map(([dx,dy])=>[x.x+dx,x.y+dy]));
  assert.equal(new Set(cells.map(String)).size,cells.length,'nothing overlaps');assert(cells.every(([x,y])=>x<12&&y<9));
  assert.equal(o.boxes[0].find(x=>x.id==='crystal_crab').shape.length,b.D.ITEMS.crystal_crab.shape.length,'each item takes the shape it has now');
  const where=JSON.stringify(o.boxes[0].map(x=>[x.uid,x.x,x.y]));
  db.rift_bistro_v7=JSON.stringify(o);assert.equal(JSON.stringify(boot().state.boxes[0].map(x=>[x.uid,x.x,x.y])),where); // loading twice changes nothing
  // Version 3 to 4: the case keeps its width.
  db.rift_bistro_v7=JSON.stringify({...o,boxV:3,bagCols:20});assert.equal(boot().state.bagCols,20);
  // The rarity shows in the colour of the cells, no numeral lies on the picture; nothing is bigger than 8 cells.
  t.boxes=[[nail(0,0,1)]];b.game.renderBag();assert(b.get('itemLayer').innerHTML.includes('--rc:'+b.D.TIERS[b.D.ITEMS.rust_nail.tier].color)&&!b.get('itemLayer').innerHTML.includes('rarity'));
  for(const d of[...Object.values(b.D.ITEMS),...b.D.FURNITURE.map(f=>b.D.goodsDef('furn:'+f.id)).filter(Boolean)])assert(d.shape.length<=8,d.name);
  // Version 2 to now: stacks over the new limit split, what no longer fits goes to the store, furniture waits. Nothing is lost.
  const many=['rotten_boot','guitar_case','pure_salmon','rad_fish','rust_nail'].flatMap((id,i)=>Array.from({length:id==='pure_salmon'?14:id==='rad_fish'?14:3},(_,k)=>({uid:i*20+k+1,id,count:id.includes('fish')||id==='pure_salmon'?640:1,x:0,y:0,shape:[[0,0]]})));
  db.rift_bistro_v7=JSON.stringify({...t,boxV:2,bagCols:8,staging:[],vault:{},boxes:[[...many,{uid:900,id:'furn:f_jukebox',count:1,x:0,y:0,shape:[[0,0],[0,1]]}]]});
  const v=boot().state,sum=(list,id)=>list.filter(x=>x.id===id).reduce((n,x)=>n+x.count,0);assert.equal(v.bagCols,8);
  for(const id of new Set(many.map(x=>x.id)))assert.equal(sum(v.boxes[0],id)+(v.vault[id]||0)+sum(v.staging,id),sum(many,id),id);
  assert(Object.keys(v.vault).length>0);assert(v.staging.every(x=>x.id.startsWith('furn:')));assert.equal(sum(v.boxes[0],'furn:f_jukebox')+sum(v.staging,'furn:f_jukebox'),1);
  for(const x of v.boxes[0])assert(x.count<=b.D.getStackCap(x.id)&&x.shape.length===(b.D.ITEMS[x.id]||b.D.goodsDef(x.id)).shape.length);
  assert.deepEqual([1,2,3,4,6,8].map(n=>b.D.getStackCap(Object.keys(b.D.ITEMS).find(id=>b.D.ITEMS[id].shape.length===n))),[500,400,300,200,100,50]);
}
{ // Goods and field crafting: what is made in the field uses box materials, low tiers first; furniture and blueprints go home differently.
  const b=boot(),t=b.state,G=b.game,mat=(id,count,x)=>({uid:700+x,id,count,x,y:0,shape:[[0,0]]});
  const junk=Object.keys(b.D.ITEMS).filter(id=>b.D.ITEMS[id].cat==='junk'),j0=junk.find(id=>b.D.ITEMS[id].tier===0),j1=junk.find(id=>b.D.ITEMS[id].tier===1),pl=Object.keys(b.D.ITEMS).find(id=>b.D.ITEMS[id].cat==='plant'&&b.D.ITEMS[id].tier===0);
  t.boxes=[[mat(j0,1,0),mat(j0,1,1),mat(j1,1,2),mat(j1,1,3)]];t.gear={weapon:0,armor:0};
  const weapon=()=>G.fieldRecipes().find(r=>r.key==='weapon');assert.equal(weapon().needs[0].n,3);
  b.game.renderBag();b.get('btnField').onclick();const panel=b.get('fieldPanel').innerHTML;assert(panel.includes('拼装铁铲')&&panel.includes('收纳箱加一列')&&!panel.includes('能量罐'));
  const keyOf=k=>G.fieldRecipes().findIndex(r=>r.key===k);let pressed=null;b.get('fieldPanel').querySelectorAll=()=>[{dataset:{field:String(keyOf('weapon'))},set onclick(f){pressed=f}}];b.game.renderBag();pressed();
  assert.equal(t.gear.weapon,1);assert.equal(t.boxes[0].length,1,'three of four junk used');assert.equal(b.D.ITEMS[t.boxes[0][0].id].tier,1,'the lower tier went first');
  // Short in the box: the rest comes from the warehouse, serving vessels last.
  const wares=junk.filter(id=>b.D.ITEMS[id].tier===1),dry=wares.find(id=>!b.D.isVessel(id)),vessel=wares.find(id=>b.D.isVessel(id));
  t.vault={[vessel]:2,[dry]:2};b.get('fieldPanel').querySelectorAll=()=>[{dataset:{field:String(keyOf('weapon'))},set onclick(f){pressed=f}}];b.game.renderBag();pressed();
  assert.equal(t.gear.weapon,2);assert.equal(t.boxes[0].length,0,'the box goes first');assert.equal(JSON.stringify(t.vault),JSON.stringify({[vessel]:1}),'then the warehouse, vessels last');
  pressed();assert.equal(t.gear.weapon,2,'nothing left to use');
  // The weapon widens the arc in a fight; the armour takes a miss.
  t.gear={weapon:4,armor:1};t.ambush={enemy:0,level:5};G.restoreExploration();b.get('fight').onclick();assert.equal(Math.round(G.captureSpan()),Math.round(Math.min(92,G.target.tInfo.arcDeg*1.2)));const f=G.target.battle;assert.equal(f.guard,1);
  G.miss();assert.equal(f.lives,3,'armour took the first miss');G.miss();assert.equal(f.lives,2);t.ambush=null;G.restoreExploration();
  // Blueprint: a rolled sheet of 1 x 2, learned from its menu; finished furniture: a 3 x 2 table, sent to the decor stock; supplies stay in the box.
  t.boxes=[[]];t.plans=[];G.addLoot('plan:f_jukebox',1);G.addLoot('furn:f_crate_table',1);G.addLoot('sup:booster',1);
  const plan=t.boxes[0].find(x=>x.id==='plan:f_jukebox'),table=t.boxes[0].find(x=>x.id==='furn:f_crate_table');assert.equal(plan.shape.length,2);assert.equal(table.shape.length,6);
  G.useGoods(plan,b.D.goodsDef(plan.id));assert.equal(t.plans.join(),'f_jukebox');assert(!t.boxes[0].includes(plan));
  assert(G.fieldRecipes().some(r=>r.key==='furn:f_jukebox'),'a learned blueprint is a field recipe');
  const inv=t.furnitureInv.f_crate_table||0;t.energy=12;b.get('btnTeleBox').onclick();
  assert.equal(t.furnitureInv.f_crate_table,inv+1);assert.equal(t.boxes[0].map(x=>x.id).join(),'sup:booster');
  G.useGoods(t.boxes[0][0],b.D.goodsDef('sup:booster'));assert.equal(t.boost,3);assert.equal(t.boxes[0].length,0);
  // A trader met in a rift puts what is bought into the box; the diner trader still sends it to the warehouse.
  t.gold=1e5;t.boxes=[[]];G.openMerchant({merchantType:b.D.MERCHANT_TYPES[0],merchantLv:1},0,'rift');const m=G.merchant,first=m.offer[0];
  const v0=t.vault[first.id]||0;let buy=null;b.get('merchantBody').querySelectorAll=sel=>sel==='[data-mbuy]'?[{dataset:{mbuy:'0',qty:'1'},set onclick(f){buy=f}}]:[];G.openMerchant({merchantType:b.D.MERCHANT_TYPES[0],merchantLv:1},0,'rift');
  buy();assert.equal(G.inBox(first.id)>0||t.staging.length>0,true);assert.equal(t.vault[first.id]||0,v0,'not the warehouse');
  console.log('Field crafting, gear, blueprints, furniture, supplies and rift trader passed');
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
  b.game.step([{...b.D.labItem('rad_fish'),raw:true}]);
  press('labFilter','cat','meat');
  const html=()=>b.get('labRoot').innerHTML;
  assert(html().includes('data-pick="rotten_beef"')&&html().includes('data-pick="rad_fish"')&&!html().includes('data-pick="ash_salt"'));
  press('labFilter','cat','season');assert(html().includes('data-pick="ash_salt"')&&!html().includes('data-pick="rotten_beef"'));
  b.game.step([]);press('labFilter','tier',5);
  assert(html().includes('没有符合筛选的素材'));
  // Traits, tastes and counts filter and sort. What is chosen stands on top, whatever the filter says.
  press('labFilter','cat','');press('labFilter','tier','');
  t.vault={s_puffer:3,z_tea_oil:12,rad_fish:5,ash_salt:60,jerky_beef:1};
  const set=(key,val,pot=[])=>{const btn={dataset:{labKey:key},value:val};b.get('labRoot').querySelectorAll=s=>s==='[data-lab-key]'?[btn]:[];b.game.step(pot);btn.onchange()};
  const list=()=>[...html().split('id="labList"')[1].matchAll(/data-pick="([^"]+)"/g)].map(m=>m[1]).join(),top=()=>[...(html().split('id="labTop"')[1]||'').split('id="labList"')[0].matchAll(/data-pick="([^"]+)"/g)].map(m=>m[1]).join();
  set('sort','count-down');assert.equal(list(),'ash_salt,z_tea_oil,rad_fish,s_puffer,jerky_beef');
  set('sort','count-up');assert.equal(list(),'jerky_beef,s_puffer,rad_fish,z_tea_oil,ash_salt');
  set('least','5');assert.equal(list(),'rad_fish,z_tea_oil,ash_salt');set('least','');
  set('trait','p');assert.equal(list(),Object.keys(t.vault).filter(i=>b.D.tasteOf(i).traits.includes('p')).sort((x,y)=>t.vault[x]-t.vault[y]).join());
  set('trait','meet',[{...b.D.labItem('s_puffer'),raw:true}]);assert.equal(top(),'s_puffer');assert(list().includes('z_tea_oil')&&!list().includes('jerky_beef')&&!list().includes('s_puffer'));
  // A taste the codex keeps back is not found by its filter.
  for(const [id,x] of Object.entries(b.D.TASTE)){const def=b.D.ITEMS[id];if(!def||def.isSeasoning)continue;const f=[...x.flav].find(f=>!b.D.knownTaste(id).flav.includes(f));if(!f)continue;
    t.vault={[id]:9};set('trait','');set('taste','f'+f);assert.equal(list(),'',id);set('taste','f'+b.D.knownTaste(id).flav[0]);assert.equal(list(),id);break}
}
{ // Pace: first-lap hits earn extra, a missed tap or one extra lap is normal, repeated laps give the minimum.
  const b=boot(),t=b.state;t.exploreLv=1;const q=()=>{const r={};for(const it of [...t.boxes.flat(),...t.staging])r[it.id]=(r[it.id]||0)+it.count;return r};
  const id='rotten_beef',def=b.D.ITEMS[id],target=()=>({itemId:id,def,tier:0,level:1,tInfo:b.D.TIERS[def.tier]}),n=b.D.TIERS[def.tier].hits;
  const grab=play=>{t.boxes=[[]];t.staging=[];b.game.startCapture(target());play();return q()};
  const sum=r=>Object.values(r).reduce((x,y)=>x+y,0);
  for(const luck of [0,.5,.9999]){
    vm.runInContext('Math.random=()=>'+luck,b.c);
    const fast=grab(()=>{for(let i=0;i<n;i++){assert.equal(b.game.pace(),'fast');b.game.quick()}});
    assert.equal(fast[id],8);assert.equal(sum(fast),luck<0.45?10:16,'a vessel that comes along stays one a find');
    const slow=grab(()=>{for(let i=0;i<n;i++)b.game.hit()});
    assert.equal(slow[id],2);assert.equal(sum(slow),luck<0.45?3:4);
    const mid=grab(()=>{b.roll(.5);b.game.quick();b.roll(luck);b.game.miss();assert.equal(b.game.pace(),'normal');for(let i=1;i<n;i++)b.game.quick()});
    assert.equal(mid[id],2*(1+Math.floor(luck*3)));
  }
  b.game.startCapture(target());b.game.spin(359);assert.equal(b.game.pace(),'fast'); // the arc itself never costs the bonus
  b.game.spin(120);assert.equal(b.game.pace(),n>1?'normal':'slow');b.game.spin(360*n);assert.equal(b.game.pace(),'slow');
  {
    t.boxes=[[]];t.staging=[];t.ambush={enemy:0,level:1};b.game.restoreExploration();b.get('fight').onclick();
    b.game.win();
    assert.equal(t.ambush,null);assert(sum(q()) >= 2);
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
  gold=t.gold=14000;
  for(let i=0;i<10;i++){b.get('scan4').onclick();b.get('scan5').onclick();}
  assert.equal(t.gold,0,'ten paired repeat scans cost 14,000');
  gold=t.gold=fee(4)-1;b.get('scan4').onclick();assert.equal(t.gold,gold);
  t.gold=1e5;vm.runInContext('Date=RealDate',b.c);day('2026-12-22T00:01:00');b.get('scan4').onclick();assert(card(),'a new day asks again');assert.equal(t.gold,1e5);
}
console.log('Storage boxes, filters and pace passed');
s.boxes=[Array.from({length:72},(_,i)=>({uid:1000+i,id:'rust_nail',x:i%8,y:Math.floor(i/8),shape:[[0,0]],count:1}))];
s.ambush={enemy:0,level:5};g.restoreExploration();roll(.9999);
get('fight').onclick();
g.win();
assert(s.staging.length >= 2 && s.staging.length <= 9);
assert.equal(s.staging[0].id,'m_comet_egg');
assert(get('stageBox').firstElementChild.children.at(-1).textContent.includes('放不下'));
s.boxGold=0;for(const action of ['fight','flee']){
  // Neither way out grants rewards. A lost fight may take box materials, never staged loot.
  const rest=()=>JSON.stringify([s.staging,s.exploreXp,s.discoveredItems]);
  const before=rest(), nails=g.inBox('rust_nail');
  s.ambush={enemy:2,level:3};g.restoreExploration();get(action).onclick();
  if(action==='fight')for(let i=0;i<3;i++)g.miss();
  assert.equal(rest(),before);
  assert.equal(g.inBox('rust_nail'),nails-(action==='fight'?D.getDefeatLoss(3,s.rep).items:D.FOUND[2])); // No gold: the robber takes one find's worth on escape.
}
console.log('Ambush rewards: 15 matchups, all eligible tiers, overflow, defeat, escape passed');
const html=fs.readFileSync('index.html','utf8'), cache=fs.readFileSync('sw.js','utf8');
for(const [,url] of html.matchAll(/"([.][/][^"]+[?]v=[^"]+)"/g))assert(cache.includes(url));
console.log('Exploration checks passed');
// Check both edges of a purple arc crossing 0°, before and after touch.
for(const [angle,hit] of [[349.99,false],[350,true],[0,true],[20,true],[20.01,false]]){
  const b=boot();
  vm.runInContext('Math.random=()=>.5',b.c);
  b.state.exploreLv=1;b.game.startCapture({def:b.D.ITEMS.rotten_beef,tInfo:{...b.D.TIERS[5],arcDeg:30}});
  vm.runInContext('setPointer('+angle+')',b.c);
  const arc=b.get('capArc').d, needle=b.get('capNeedle').style.transform;
  assert(b.get('stageBox').innerHTML.includes('stroke-linecap="butt"'));
  const touch={isPrimary:true,button:0,preventDefault:noop};
  b.get('triggerPad').onpointerdown(touch);
  b.get('triggerPad').onpointerdown(touch);
  assert.equal(b.game.hits,hit?1:0);
  assert.equal(b.game.stability,hit?100:66);
  b.c.frame(performance.now()+30);
  assert.equal(b.get('capNeedle').style.transform,needle);
  assert.equal(b.get('capArc').d,arc);
  b.c.frame(performance.now()+150);
  assert.equal(b.get('capNeedle').style.transform,needle);
  if(hit)assert.notEqual(b.get('capArc').d,arc);
}
{ // The plate: every layer of the arc shares one shape, the pointer stands on it, and stars and hearts follow the score.
  const b=boot();vm.runInContext('Math.random=()=>.5',b.c);
  b.state.exploreLv=1;b.game.startCapture({def:b.D.ITEMS.rotten_beef,tInfo:b.D.TIERS[1]});
  for(const id of ['capArcEdge','capArcCandy'])assert.equal(b.get(id).d,b.get('capArc').d);
  // The pointer turns on its own layer and the upright face sits on its tip.
  const deg=+b.get('capNeedle').style.transform.match(/rotate\((-?[\d.]+)deg/)[1], [fx,fy]=b.get('capFace').style.transform.match(/-?[\d.]+/g).map(Number), r=deg*Math.PI/180;
  assert(Math.abs(fx-146*Math.sin(r)/3.6)<.01&&Math.abs(fy-146*(1-Math.cos(r))/3.6)<.01);
  const count=(id,k)=>b.get(id).innerHTML.split('class="'+k+'"').length-1;
  assert.equal(count('capHitsTxt','got'),0);assert.equal(count('capLives','lost'),0);
  b.game.quick();assert.equal(count('capHitsTxt','got'),1);b.game.miss();assert.equal(count('capLives','lost'),1);b.game.miss();assert.equal(count('capLives','lost'),2);
  const css=fs.readFileSync('styles.css','utf8');assert(css.includes('--ring: max(150px, min(88cqw, calc(100cqh - 226px), 420px))')&&css.includes('.stage { container-type: size; }'));
}
console.log('Ring boundaries, frozen frame, double press passed');
{ // Fewer presses by level: one less for each level of the permit or the rift, whichever is higher. At none left the rapid taps start at once.
  const b=boot(),t=b.state,D=b.D,def=D.ITEMS.rotten_beef,rows=[1,2,3,4,5].map(lv=>D.TIERS.map(x=>D.ringHits(x.hits,lv)).join(''));
  assert.deepEqual(rows,['234556','123445','012334','001223','000112']);
  for(let i=1;i<rows.length;i++)for(let k=0;k<6;k++)assert(rows[i][k]<=rows[i-1][k]);
  const start=(permit,level,tier,more={})=>{t.exploreLv=permit;b.game.startCapture({itemId:'rotten_beef',def,tier,level,tInfo:D.TIERS[tier],...more});return b.game.target};
  assert.equal(start(1,1,2).tInfo.hits,4);assert.equal(start(3,1,2).tInfo.hits,2,'the permit counts on an easy rift');assert.equal(start(1,4,2).tInfo.hits,1,'and the rift on its own');
  assert.equal(D.TIERS[2].hits,4,'the table itself is not changed');
  const again=start(3,1,2);b.game.startCapture(again);assert.equal(b.game.target.tInfo.hits,2,'starting the same find again takes nothing more off');
  for(const [lv,hits] of [[1,3],[2,3],[3,3],[4,3],[5,3]])assert.equal(start(1,lv,1,{isChest:true,tInfo:{...D.TIERS[1],...D.chestRing(lv)}}).tInfo.hits,hits,'chest Lv.'+lv);
  // Straight to the taps: no countdown, a quick and perfect catch, taps pay whole base amounts.
  vm.runInContext('Math.random=()=>.9999',b.c);t.boxes=[[]];t.staging=[];
  const x=start(3,3,0);assert(x.rush&&x.rush.finish&&!x.intro&&b.game.pace()==='fast');b.game.quick();assert.equal(b.game.hits,0,'a press before the taps open does nothing');
  assert(!start(3,3,1).rush&&b.game.target.tInfo.hits===1,'one press left: a ring to aim at');
}
{ // Smoothness that cannot wear off: a turning pointer sets no arc and repaints nothing; only its own layers move.
  const b=boot();vm.runInContext('Math.random=()=>.5',b.c);
  b.state.exploreLv=1;b.game.startCapture({def:b.D.ITEMS.rotten_beef,tInfo:b.D.TIERS[1]});
  let sets=0;for(const id of ['capArc','capArcEdge','capArcCandy','capCore']){const el=b.get(id),o=el.setAttribute;el.setAttribute=function(k,v){sets++;return o.call(this,k,v)};}
  const n0=b.get('capNeedle').style.transform,t0=performance.now();
  for(let i=1;i<=60;i++)b.c.frame(t0+i*16);
  const angle=()=>parseFloat(b.get('capNeedle').style.transform.slice(7)),beforePause=angle();
  b.c.frame(t0+1560);
  const advanced=(angle()-beforePause+360)%360;
  assert(advanced>0 && advanced<=b.D.TIERS[1].speed*115/30+.02, 'stalled frame skipped the target');
  assert.equal(sets,0,'arcs repainted while only the pointer turned');assert.notEqual(b.get('capNeedle').style.transform,n0);
  const css=fs.readFileSync('styles.css','utf8');
  assert(!/backdrop-filter/.test(css),'a backdrop blur over the live camera or diner is recomputed every frame');
  assert(/\.ring-stage > \.cap-hand \{[^}]*will-change: transform/.test(css),'pointer layers must be composited');
  assert(!/\.ring-stage svg \{[^}]*filter/.test(css),'a filter on the turning ring repaints it every frame');
  console.log('Ring smoothness: 60 frames, 0 arc repaints, composited pointer, no live blur passed');
}

for(const win of [true,false]){
  const b=boot(); b.roll(.5);
  b.state.ambush={level:2,enemy:0}; b.game.restoreExploration();
  b.get('fight').onclick();
  if(win)b.game.target.battle.hp=1;
  else for(let i=0;i<2;i++)b.game.miss();
  b.c.setPointer(win?0:180);
  b.game.pressCapture();
  b.c.frame(performance.now()+20);
  assert(b.state.ambush);
  b.c.frame(performance.now()+150);
  if(win){assert(b.game.target.rush,'a won fight ends in rapid taps');b.game.settle();}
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
    assert(hint.innerHTML.includes(t.game.D.rarity(4)+' '+(tier===3?'0.26':'0.52')+'%'));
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

// The ring round the crosshair says what this view mostly brings, follows the camera, and the scan keeps its word.
{
  for (const key of Object.keys(db)) delete db[key];
  const t=boot(), sense=t.get('scanSense'), lit=[];
  sense.classList={add:noop,remove:noop,contains:()=>false,toggle:(name,on)=>{if(name==='lit')lit.push(on)}};
  const look=(r,g,b)=>{t.c.signalFrame={r,g,b,L:120,T:10,D:20,V:10};vm.runInContext('game.previewTest(signalFrame)',t.c)};
  t.state.guide.done=true;t.state.arHotCat='meat';t.state.arHotLeft=5;t.state.arResonance=0;t.state.arLastCat=null;
  for(let i=0;i<4;i++)look(20,40,160);
  assert(!sense.hidden&&/data-cat="sea".*55%.*25%.*20%/.test(sense.innerHTML)&&sense.innerHTML.includes('对准肉类')&&lit.at(-1)===false);
  for(let i=0;i<3;i++)look(170,50,40);
  assert(/^[^]*?data-cat="meat"/.test(sense.innerHTML)&&sense.innerHTML.includes('命中热点')&&lit.at(-1)===true);
  t.roll(.5);t.runScan(1);
  assert.equal(t.state.arResonance,2,'the hotspot gives two');
  assert(t.game.holes.every(h=>h.cat==='meat'));
  look(20,40,160);
  assert(/^[^]*?data-cat="sea"/.test(sense.innerHTML)&&sense.innerHTML.includes('换了新环境'),'the ring stays live while rifts are open');
  t.state.arResonance=5;look(20,40,160);
  assert(sense.innerHTML.includes('共鸣已满')&&lit.at(-1)===false);
  t.state.guide.done=false;t.state.guide.off=false;t.state.guide.at=[0,0,0,0];t.state.guide.n={};look(20,40,160);
  assert(sense.hidden,'the first catch of a new player is fixed, so the ring makes no claim');
  console.log('Live ring round the crosshair passed');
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
