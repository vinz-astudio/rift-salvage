// Run from the game root: node tests/scene.cjs
// Real game loop and real renderer against a recording canvas.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const noop = () => {};
const html = fs.readFileSync('index.html', 'utf8'), sw = fs.readFileSync('sw.js', 'utf8');
for (const [, file] of sw.matchAll(/'\.\/((?:art\/)?[^'?]+\.[a-z]+)(?:\?[^']*)?'/g)) assert(fs.existsSync(file), 'missing ' + file);
for (const f of fs.readdirSync('art')) if (f !== 'story') assert(sw.includes('./art/' + f), f + ' is not cached offline');   // art/story: the pictures of the story are fetched when a scene opens (story.js)

function boot(save) {
  const els = {}, calls = [], said = [], timers = [], db = save ? { rift_bistro_v7: JSON.stringify(save) } : {};
  let raf = null, ms = 0, at = null;
  const finite = (k, a) => a.forEach(v => { if (typeof v === 'number') assert(Number.isFinite(v), k + ' got ' + v); });
  const ctx = new Proxy({}, {
    get: (t, k) => k in t ? t[k] : (...a) => {
      finite(String(k), a);
      if (k === 'translate') at = a;
      if (k === 'fillText') said.push(a[0]);
      if (k === 'drawImage') { calls.push([a[0].file, ...a.slice(1)]); if (a[0].file === 'people.png') calls.at(-1).at = at; }
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return { addColorStop: noop };
      if (k === 'measureText') return { width: String(a[0]).length * 25 };
    },
    set: (t, k, v) => (t[k] = v, true)
  });
  const get = id => els[id] ??= {
    classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: {}, dataset: {}, clientWidth: 390,
    querySelectorAll: () => [], querySelector: () => ({}), setAttribute: noop, appendChild: noop, removeEventListener: noop, getContext: () => ctx,
    addEventListener(k, f) { (this.on ??= {})[k] = f; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 585 })
  };
  const c = vm.createContext({
    window: { addEventListener: noop }, navigator: { userAgent: '' }, performance, console,
    document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: noop, activeElement: null, hidden: false },
    localStorage: { getItem: k => db[k], setItem: (k, v) => { db[k] = v; } },
    setTimeout: f => timers.push(f), clearTimeout: n => { delete timers[n - 1]; }, setInterval: noop, requestAnimationFrame: f => { raf = f; return 1; }, cancelAnimationFrame: noop,
    Image: class { set src(v) { assert(fs.existsSync(v), v); this.file = v.split('/').pop(); this.naturalWidth = this.naturalHeight = 1; this.onload(); } }
  });
  vm.runInContext('let seed=107; Math.random=()=> (seed=seed*16807%2147483647)/2147483647',c);
  for (const file of ['data', 'items-extra', 'recipes-ur', 'iso-scene', 'feedback','adventure', 'honors', 'boards', 'fun', 'events', 'duel', 'app']) {
    let src = fs.readFileSync(file + '.js', 'utf8');
    if (file === 'app') src = src.replace(/\}\)\(\);\s*$/, 'globalThis.game = { state, D, tick: stepRestaurantTick, at: () => chefReady && chefStation?.id, plan: methods => kitchenPlan(methods, getLayoutBonuses()), start: startRestaurantView, upgrades: renderRestaurantUpgrades, looks: renderWallLooks, buyWall: buyWallItem, craft: craftFurniture, hold: startDraft, hand: () => draft, tab: id => { buildTab = id; renderBuild(); } };})();');
    vm.runInContext(src, c, { filename: file + '.js' });
  }
  const S = c.window.RIFT_SCENE;
  return { ...c.game, S, get, calls, said, wait() { timers.splice(0).forEach(f => f?.()); }, async open() { c.game.start(); await S.ready; await null; await null; },
    frames(n) { for (let i = 0; i < n; i++) { ms += 40; calls.length = 0; raf(ms); } },
    run(sec, each) { for (let s = 0; s < sec; s++) { c.game.tick(); for (let i = 0; i < 25; i++) { ms += 40; calls.length = 0; raf(ms); each?.(calls); } } } };
}
const items = calls => calls.filter(x => x[0] === 'furn.png').map(x => x[2] / 240 * 5 + x[1] / 240);
const stock = st => {
  st.vault = { cracked_bowl: 6, rotten_beef: 1e6 };
  st.dishes = [{ id: 1, name: 'd', steps: 1, reqLevel: 1, edibleStars: 2, darkStars: 0, materials: { rotten_beef: 1 } }];
  st.menu = { 1: { active: true, price: 40 } };
};

(async()=>{
 const g=boot();stock(g.state);
 const s=g.state;
 s.staff=[{uid:555,role:'waiter',skill:5,spriteId:10,onDuty:true,shiftMorning:true,shiftEvening:true,stamina:100,mood:100,loyalty:100,wage:1}];
 s.upgrades.decor=6;
 s.rep=220;
 await g.open();
 let wiped=false;   // the cloth on a table top
 for(let style=0;style<3;style++){
   s.front={door:style/2,style,sign:true,menu:true,color:'#6658ac'};
   g.run(40,calls=>{wiped||=calls.some(k=>k[0]==='pack.webp');});
 }
 console.log(g.said.filter(x=>typeof x==='string'&&/金币|👋/.test(x)).filter((x,i,a)=>a.indexOf(x)===i));
 assert(g.said.some(x=>String(x).includes('金币')));
 assert(wiped);
 assert(g.said.includes('👋'));
 console.log('Street, 3 doors, waiter, counter passed');
})().catch(e=>{console.error(e);process.exitCode=1});