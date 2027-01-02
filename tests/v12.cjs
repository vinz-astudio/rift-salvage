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
    window: { addEventListener(k,f){this[k]=f} }, navigator: { userAgent: '' },
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop },
    localStorage: { getItem: k => k === 'rift_radar' ? '{"way":"ar"}' : db[k], setItem: (k,v) => db[k] = v },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, requestAnimationFrame: fn => { c.frame=fn; return 1; },
    cancelAnimationFrame: ()=>{c.frame=null}, performance, confirm: () => { throw Error('native dialog freezes the camera'); }, console
  });
  for (const file of ['data','items-extra','recipes-ur','feedback','adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let src = fs.readFileSync(file + '.js','utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
      grabSampleRgba = () => new Uint8ClampedArray(4096);
      globalThis.setPointer=a=>{capAngle=a;capTargetDeg=350;paintRing()}; globalThis.game = {toAR(){mainMode="ar"}, encounter,enterRiftHole,get holes(){return riftHoles},get mode(){return mode},center(){capTravel=300;judgeCaptureTap((capTargetDeg+captureSpan()/2)%360);globalThis.frame(performance.now()+150)}, state, D, silhouetteHtml, stableSignal, sceneCategory, scanOdds, previewTest(feat){mainMode="ar";readSignal=()=>({live:true,feat});refreshPreview();readSignal=()=>{throw Error("resampled")}}, pickTierFromExplore, generateMerchantOffer, renderExploreLicense,
        startCapture, runScan, restoreExploration, supplies, ambushProfile, addLoot, renderBag, redraw:id=>id==='bagFilter'?renderBag():renderLab(), step:pot=>{lab.view='pick';wip().pot=pot;renderLab()}, setBox:(...a)=>{state.boxes[0]=a.map(([id,count],i)=>({uid:900+i,id,count,x:i,y:0,shape:[[0,0]]}))}, inBox:id=>state.boxes[0].filter(x=>x.id===id).reduce((n,x)=>n+x.count,0), get target(){return activeTarget},
        pressCapture, get hits(){return capHits}, get stability(){return capStab}, get candidates(){return candidates},
        quick: () => { capTravel = 40; judgeCaptureTap(capTargetDeg); globalThis.frame(performance.now()+150); }, pace: () => capturePace(), spin: d => { capTravel += d; },
        hit: () => { capTravel = 900; judgeCaptureTap(capTargetDeg); globalThis.frame(performance.now()+150); },
        miss: () => { judgeCaptureTap((capTargetDeg+180)%360); globalThis.frame(performance.now()+150); } };
    })();`);
    vm.runInContext(src,c,{filename:file+'.js'});
    if (file === 'data' && !openings) Object.assign(c.window.RIFT_DATA.RING, { ready: 0, rush: 0, end: 0 });   // their own test is in v12.cjs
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
assert.equal(g.D.getSpecialScanCost(4),400);
assert.equal(g.D.getSpecialScanCost(5),1000);
for(let i=1;i<=5;i++){
 const p=g.scanOdds(i,null).probs;
 assert.equal(p.indexOf(Math.max(...p)),[0,0,1,1,2,2][i]);
 assert(Math.abs(p.reduce((a,b)=>a+b)-100)<.001);
 assert.equal(p.findIndex(x=>x>0),[0,0,0,0,1,2][i]);   // from v13.61 Lv.3 finds grey too, a little
 assert.equal(p.findLastIndex(x=>x>0),i===1?4:5);
}
assert.equal(g.encounter(1,.99),'item');assert.equal(g.encounter(1,.46),'ambush');
{ // Chests: a golden rift seen in the scan, settled once a trip, certain after five trips without one; traders in half as many scans as up to v13.96.
 s.guide.done=true;vm.runInContext('globalThis.realRandom=Math.random;{let seed=7;Math.random=()=>(seed=seed*16807%2147483647)/2147483647}',b.c);
 const kinds=()=>g.holes.map(h=>h.portalType),scan=()=>{s.arResonance=0;s.staging=[];s.boxes=[[]];s.ambush=null;g.restoreExploration();g.runScan(1);return kinds()};
 s.chestMisses=0;s.chestAhead=false;for(let i=0;i<40;i++)assert(!scan().includes('chest'),'scanning again brings no chest');
 s.chestAhead=null;s.chestMisses=5;for(let i=0;i<5;i++){const k=scan();assert.equal(k.filter(x=>x==='chest').length,1,'five trips without: one is there, and stays');assert.equal(k[0],'rift')}
 const chest=g.holes.find(h=>h.portalType==='chest');g.enterRiftHole(chest.id);assert(g.target.isChest);
 // Three turns in the bright middle open the rapid taps; one beside it, or one miss, and the chest just opens.
 const lock=plan=>{g.restoreExploration();s.ambush=null;s.staging=[];s.boxes=[[]];g.startCapture({isChest:true,level:3,rewards:g.ambushProfile(3).rewards,tInfo:{...g.D.TIERS[1],...g.D.chestRing(3)}});const t=g.target;for(const k of plan){assert.equal(t.rush,undefined);g[k]()}return t};
 {const t=lock(['center','center','center']);b.c.frame(performance.now()+400);assert(t.rush,'three sharp')}
 { // The show: the word, then the call, then the taps; a press before that does nothing. After them the lid goes up before the card comes.
  Object.assign(g.D.RING,{rush:500,end:2100});const t=lock(['center','center','center']);let at=performance.now()+400;const run=ms=>{for(let i=0;i<ms;i+=50){at+=50;b.c.frame(at)}};b.c.frame(at);
  assert.equal(t.rush.intro,g.D.RING.sharp);run(700);assert(!t.rush.called);g.pressCapture();assert.equal(t.rush.taps,0,'too early');
  run(500);assert(t.rush.called&&t.rush.intro>0);run(500);assert(t.rush.intro<=0);g.pressCapture();assert.equal(t.rush.taps,1);
  run(1900);assert(t.ending&&g.mode==='capture','the lid first');run(800);assert(['loot','ambush'].includes(g.mode));assert.equal(g.mode==='ambush',t.mimic,'what jumped out is what one fights');
  Object.assign(g.D.RING,{rush:0,end:0});
 }
 {const n=s.lessons.n;n.chest_open=n.chest_core=n.chest_sharp=0;lock(['center','quick','center']);assert.equal(n.chest_open,1);assert.equal(n.chest_core,2);assert(!n.chest_sharp,'two of three are no 全精准');lock(['center','center','center']);assert.equal(n.chest_core,3);assert.equal(n.chest_sharp,1)}
 for(const plan of [['center','quick','center'],['center','miss','center','center'],['quick','quick','quick']]){const t=lock(plan);assert(!t.rush,plan.join());assert(['loot','ambush'].includes(g.mode),'the chest opens: '+g.mode)}
 g.restoreExploration();s.ambush=null;
 assert.equal(s.chestMisses,0);assert.equal(s.chestAhead,null);
 let traders=0,ruins=0,chests=0,n=3000,dry=0;
 for(let i=0;i<n;i++){const k=scan();traders+=k.includes('merchant');ruins+=k.includes('ruin');const has=k.includes('chest');chests+=has;dry=has?0:dry+1;assert(dry<=5,'never more than five trips without a chest');g.enterRiftHole(g.holes[0].id)}
 assert(Math.abs(traders/n-.21)<.03,'traders '+traders/n);assert(Math.abs(ruins/n-.47)<.03,'ruins '+ruins/n);assert(Math.abs(chests/n-.30)<.03,'chests '+chests/n);
 vm.runInContext('Math.random=realRandom',b.c);s.ambush=null;g.restoreExploration();s.gold=10000;s.boxes=[[]];s.staging=[];
}
b.roll(.1);
s.guide.done=true;   // the opening has its own first catch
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
assert(g.target.rush,'every caught material ends in rapid taps');
b.roll(0);
for(let i=1;i<=8;i++) b.get('triggerPad').onpointerdown({preventDefault:noop,isPrimary:true,button:0});
b.c.frame(performance.now()+450);
const worth=Number(b.get('capPaceTxt').textContent.match(/奖励 \+(\d+)/)[1]);
assert(worth>=2,'two steps, each a whole base amount');
assert.equal(g.inBox(h.itemTarget.itemId+'__up'),0);
b.c.frame(performance.now()+4000);
assert.equal(g.inBox(h.itemTarget.itemId+'__up'),worth/2*3);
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
 for(let n=0;n<h.itemTarget.tInfo.hits && !x.target.rush;n++)x.center();
 for(let i=0;i<30;i++)x.pressCapture();
 reload.c.frame(performance.now()+5000);
 assert.equal(x.mode,'loot',fault);
}
console.log('Save round trip, shape, edge hits, late hits and missed taps passed');

// base, taps, precise: a precise catch gives the whole base again at 4, 8 and 12 taps, any other catch one portion of the level (two pieces at level 1). No end-less tapping.
for(const [taps,precise,want] of [[0,true,6],[3,true,6],[4,true,12],[8,true,18],[12,true,24],[60,true,24],[8,false,10],[60,false,12]]){
 const t=boot(), x=t.game, itemId='acid_rain', def=x.D.ITEMS[itemId];
 x.state.boxes=[[]]; x.state.staging=[];
 t.roll(.5);
 x.startCapture({itemId,def,tier:0,level:1,tInfo:x.D.TIERS[0]});
 const pad=t.get('triggerPad'), press=pad.onpointerdown;
 if(precise){x.center();x.center();}else{x.quick();x.quick();}
 assert(x.target.rush);
 assert.equal(pad.onpointerdown,press);
 t.roll(.999);
 for(let i=0;i<taps;i++)x.pressCapture();
 t.c.frame(performance.now()+5000);
 x.pressCapture(); // a late tap is ignored
 assert.equal(x.inBox(itemId),want,taps+' taps '+precise);
 assert.equal(x.mode,'loot');
}
console.log('Tap steps on a catch passed: at most four times the base amount');

const css=fs.readFileSync('styles.css','utf8');
assert(css.includes('.stage-box:has(.signal-preview){margin-top:auto;margin-bottom:4px;pointer-events:none}'));
assert(!css.includes('.signal-preview) .ar-reticle{visibility:hidden}'));

// Every ring counts down from 3, every burst of rapid taps has a short opening. No press counts before either is over.
for (const battle of [false, true]) {
  const x = boot(true), t = x.game; x.roll(.5);
  let now = performance.now();
  const run = ms => { for (let n = 0; n < ms; n += 50) x.c.frame(now += 50); };
  if (battle) { x.state.ambush = { level: 2, enemy: 0 }; t.restoreExploration(); x.get('fight').onclick(); }
  else { t.runScan(1); t.startCapture(t.holes.find(h => h.itemTarget).itemTarget); }
  now = performance.now();
  const target = t.target;
  assert.match(x.get('ringIntro').innerHTML, /<b>3</, 'the count shows at once');
  if (!battle) assert(x.get('ringIntro').innerHTML.includes(target.def.name), 'a find is named while the count runs');
  t.pressCapture(); run(1500);
  assert.match(x.get('ringIntro').innerHTML, /<b>2</);
  t.pressCapture(); assert.equal(t.hits, 0); assert.equal(t.stability, 100);
  if (battle) assert(!target.battle.spent, 'the clock of the fight waits for the countdown');
  run(1700);
  assert(target.intro <= 0 && x.get('ringIntro').hidden);
  for (let i = 0; i < 60 && !target.rush; i++) { if (battle) target.battle.hp = Math.min(target.battle.hp, 1); t.center(); now = performance.now() + 200; x.c.frame(now); }
  assert(target.rush.intro > 0 && !x.get('ringIntro').hidden, 'an opening before the taps');
  const { left } = target.rush;
  t.pressCapture(); run(400); t.pressCapture();
  assert.equal(target.rush.taps, 0); assert.equal(target.rush.left, left, 'no time is lost to the opening');
  run(150); t.pressCapture();
  assert.equal(target.rush.taps, 1); assert(x.get('ringIntro').hidden);
  if (!battle) continue;
  // The end of a fight: the letters stay for their time, presses and the pause key do nothing, and the reward comes once, after it.
  for (let i = 0; i < 80 && !target.ending; i++) run(50);
  const xp = x.state.exploreXp;
  assert(target.ending && !x.get('endShow').hidden && x.state.ambush, 'the letters come before the result');
  t.pressCapture(); x.get('btnPause').onclick(); assert(!target.paused); run(1900);
  assert.equal(x.state.exploreXp, xp, 'no reward before the letters are gone'); assert(x.state.ambush);
  run(300);
  assert(!x.state.ambush && x.state.exploreXp > xp); const paid = x.state.exploreXp; run(3000); assert.equal(x.state.exploreXp, paid, 'paid once');
}
console.log('Countdown, tap opening and end of a fight passed');
