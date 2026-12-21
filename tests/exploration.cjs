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
    style: {}, dataset: {}, firstElementChild: {}, querySelectorAll: () => [],
    addEventListener: noop, appendChild: noop
  };
  const c = vm.createContext({
    window: { addEventListener: noop }, navigator: { userAgent: '' },
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop },
    localStorage: { getItem: k => db[k], setItem: (k,v) => db[k] = v },
    setTimeout: noop, clearTimeout: noop, setInterval: noop, requestAnimationFrame: noop,
    cancelAnimationFrame: noop, performance, confirm: () => true, console
  });
  for (const file of ['data','items-extra','recipes-ur','feedback','app']) {
    let src = fs.readFileSync(file + '.js','utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, `
      grabSampleRgba = () => new Uint8ClampedArray(4096);
      globalThis.game = { state, D, pickTierFromExplore, generateMerchantOffer, renderExploreLicense,
        startCapture, runScan, restoreExploration, supplies, get candidates(){return candidates},
        hit: () => judgeCaptureTap(capTargetDeg), miss: () => judgeCaptureTap((capTargetDeg+180)%360) };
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
get('scan5').onclick();
assert.equal(s.vault.rotten_beef,15);
s.gold=140;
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
assert.equal(new Set(g.candidates.map(x=>x.itemId)).size,3);
assert.equal(s.vault.rotten_beef,15);
c.confirm=()=>false;
get('scan4').onclick();
assert.equal(s.vault.rotten_beef,15);
c.confirm=()=>true;
for(const lv of [4,5]){
  get('scan'+lv).onclick();
  assert(g.candidates.every(x=>x.tier===5));
  assert.equal(new Set(g.candidates.map(x=>x.itemId)).size,3);
}
assert.equal(s.vault.rotten_beef,6);
g.startCapture(g.candidates[0]);
for(let i=0;i<6;i++)g.hit();
assert(s.boxes[0].some(x=>D.ITEMS[x.id].tier===5));
s.vault={rotten_beef:5,ember_heart:10};
get('scan5').onclick();
assert.equal(s.vault.rotten_beef,5);
roll(0);
get('scan4').onclick();
assert.equal(s.vault.rotten_beef,2);
assert.equal(g.candidates.length,0);
assert(get('scanBar').hidden);
assert(boot().get('stageBox').innerHTML.includes('迎战'));
get('mainScanPad').onclick();
get('flee').onclick();
get('flee').onclick();
assert.equal(s.vault.rotten_beef,0);
assert.equal(s.vault.ember_heart,10);
assert.equal(s.ambush,null);
s.vault.rotten_beef=1;
s.gold=20;s.ambush={enemy:1,level:3};g.restoreExploration();
get('flee').onclick();assert.equal(s.vault.rotten_beef,0);assert.equal(s.gold,10);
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
assert.equal(s.exploreXp,xp+16);
assert.equal(s.ambush,null);
assert(!get('scanBar').hidden);
db.rift_bistro_v7=JSON.stringify({...s,exploreLv:10});
const legacy=boot().state;
assert.equal(legacy.exploreLv,3);
assert.equal(legacy.legacyExploreLv,10);
assert.equal(legacy.exploreXp,s.exploreXp);
const html=fs.readFileSync('index.html','utf8'), cache=fs.readFileSync('sw.js','utf8');
for(const [,url] of html.matchAll(/"([.][/][^"]+[?]v=[^"]+)"/g))assert(cache.includes(url));
console.log('Exploration checks passed');