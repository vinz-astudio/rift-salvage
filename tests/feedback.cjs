// Run from the game root: node tests/feedback.cjs
// These tests exercise dispatch, not the phone's physical actuator.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const src = fs.readFileSync('feedback.js', 'utf8');
const css = fs.readFileSync('styles.css', 'utf8');
const noop = () => {};
const failures = [];
function check(test, message) { if (!test) failures.push(message); }

function run(music, effects) {
  const prefs = { music, effects, shake:false, vibration:true };
  const listeners = {}, pads = [], switches = [], events = [], rows = [];
  let songs = 0, tones = 0;
  function element() {
    return {
      switch:false, textContent:'pad', style:{}, isConnected:true, dataset:{},
      setAttribute(k,v){this[k]=v}, toggleAttribute(k,v){if(v)this[k]='';else delete this[k]},
      replaceWith(el){this.parentElement=el; el.classList={contains:k=>k===el.className}},
      classList:{contains:()=>false},
      append(button, input){
        this.firstElementChild=button; this.lastElementChild=input;
        this.replaceWith=()=>{button.parentElement=null};
        if(this.className==='tap-pad')pads.push(this);
        else switches.push(this);
      },
      querySelector(){return this.input={...element(),style:{setProperty:noop},previousElementSibling:{}}}, querySelectorAll:()=>[],
      click(){events.push(this.name)}
    };
  }
  const nodes = ['button','.cand'].map(name=>({...element(),name}));
  // A key inside a scrolling list gets no switch, so a swipe that starts on it scrolls.
  const inList = {...element(), name:'button', closest:sel=>sel.includes('.farm-list') && sel.includes('.drawer-scroll') ? {} : null}; nodes.push(inList);
  const document = {
    body:{}, hidden:false, createElement:element,
    addEventListener:(name,cb)=>listeners[name]=cb,
    querySelectorAll:sel=>sel==='.tap-pad'?pads:sel==='.key-wrap'?switches:
      nodes.filter(node=>sel.includes(node.name))
  };
  class AudioContext {
    state='running'; currentTime=0;
    createGain(){return {gain:{setTargetAtTime:noop,setValueAtTime:noop,linearRampToValueAtTime:noop,exponentialRampToValueAtTime:noop},connect:noop}}
    createBuffer(_,len){return {getChannelData:()=>new Float32Array(len)}}
    createBufferSource(){return {connect:noop,start(){}}}
    createOscillator(){return {connect:noop,start(){tones++},stop:noop,frequency:{}}}
    async resume(){this.state='running'}
    async suspend(){this.state='suspended'}
  }
  const window = {AudioContext};
  vm.runInNewContext(src, {performance, setTimeout: noop, fetch: () => { songs++; return new Promise(noop); }, window,document,navigator:{userAgent:'iPhone',maxTouchPoints:5},
    localStorage:{getItem:()=>JSON.stringify(prefs),setItem:noop},
    MutationObserver:class {observe(){}}
  });
  const audio = window.BistroAudio;
  audio.enter();
  audio.settings({firstElementChild:{appendChild:r=>['tune-list', 'volume-row'].includes(r.className) || r.className.includes('fx-note') || rows.push(r),querySelector:()=>null,querySelectorAll:()=>rows.slice(0,5).map(r=>r.input)}});
  assert.equal(rows[4].input.checked,true);
  audio.tapPad(element(),()=>events.push('scan'));
  audio.tapPad(element(),()=>events.push('capture'),true);
  for(const wrapper of [...switches,...pads]){
    const input=wrapper.lastElementChild;
    assert.equal(input.switch,'');
    listeners.pointerdown();
    input.onpointerdown?.({isPrimary:true,button:0});
    if(input.onpointerdown)assert.equal(events.at(-1),'capture');
    input.onchange?.();
    audio.cue('tap');
  }
  assert.equal(songs,Number(music));
  assert.equal(tones,effects?events.length:0);
  audio.strike(1, false); audio.strike(5, true);
  assert.equal(tones,effects ? events.length + 2 : 0, 'combat sound follows effects independently of music');
  assert(!inList.parentElement, 'a key in a scrolling list has a touch switch');
  const id='music='+music+' effects='+effects;
  check(events.join() === 'button,.cand,scan,capture', id+' missing or duplicated action: '+events);
  console.log(id,events.join(),{songs,tones});
  rows[4].input.checked=false;
  rows[4].input.onchange();
  for(const wrapper of [...switches,...pads])wrapper.lastElementChild.onchange?.();
  assert.equal(events.length,switches.length+pads.length);
  assert(pads.every(w=>w.lastElementChild.hidden && !w.firstElementChild.inert));
  pads[1].lastElementChild.onpointerdown({isPrimary:true,button:0});
  assert.equal(events.length,4);
  rows[4].input.checked=true;
  rows[4].input.onchange();
  assert(pads.every(w=>!w.lastElementChild.hidden && w.firstElementChild.inert));
  pads[1].lastElementChild.onpointerdown({isPrimary:true,button:0});
  assert.equal(events.length,5);
  let dual = 0;
  audio.tapPad(element(), () => dual++, true, true);
  const right = pads.at(-1).lastElementChild;
  right.onpointerdown({isPrimary:false,button:0});
  right.onchange?.();
  assert.equal(dual,1,'second thumb reaches the power pad exactly once');
  pads[1].lastElementChild.onpointerdown({isPrimary:false,button:0});
  assert.equal(events.length,5,'single pad still requires the primary touch');
}
for(const music of [false,true]) for(const effects of [false,true]) run(music,effects);
check(!/\.gm-switch input\s*\{[^}]*appearance:\s*none/.test(css),'native setting switch appearance removed');
check(!/^\.key-wrap\s*\{[^}]*pointer-events:\s*auto/m.test(css) && css.includes('.drawer:not(.open) .key-wrap { pointer-events: none; }'),'hidden drawer can intercept taps');
// On iPhone every key sits in a .key-wrap with its touch switch. A rule that places a key
// absolutely, or hides it by class, moves or hides only the key: the wrap stays in the flow
// (v13.13: diner "?" in mid-screen, empty cell for the hidden GM tab). Such a rule needs a
// matching .key-wrap:has(> ...) rule, or the key needs a positioned box around it.
{
  const html = fs.readFileSync('index.html', 'utf8'), plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const keys = [...html.matchAll(/<button\b([^>]*)>/g)].map(m => ({ cls: (m[1].match(/class="([^"]*)"/) || [, ''])[1].split(/\s+/).filter(Boolean), id: (m[1].match(/id="([^"]*)"/) || [, ''])[1] }))
    .filter(b => !['triggerPad', 'mainScanPad'].includes(b.id) && !b.cls.some(c => ['bag-add', 'build-card', 'vault-card', 'help-card'].includes(c)));
  const isKey = t => t[0] === '#' ? keys.some(b => b.id === t.slice(1)) : keys.some(b => b.cls.includes(t.slice(1)));
  const rules = []; plain.replace(/([^{}@]+)\{([^{}]*)\}/g, (m, sel, body) => { rules.push({ sel: sel.trim(), body }); return m; });
  const covered = rules.filter(r => r.sel.includes('.key-wrap:has(')).map(r => r.sel).join(',');
  const loose = [];
  for (const r of rules) {
    const abs = /position:\s*(absolute|fixed)/.test(r.body), none = /display:\s*none/.test(r.body);
    if (!abs && !none) continue;
    for (const sel of r.sel.split(',').map(x => x.trim())) {
      if (sel.includes('key-wrap') || sel.includes('::')) continue;
      const last = sel.split(/[\s>+~]+/).pop();
      if (/\[hidden\]|\.hidden|\[style|:disabled|:empty/.test(last)) continue;
      const hit = (last.match(/[.#][\w-]+/g) || []).find(isKey);
      if (hit && !covered.includes(hit)) loose.push(sel);
    }
  }
  check(!loose.length, 'iPhone key wrap left behind by: ' + loose.join(' | '));
}
// Rapid presses are felt without a gap. trusted: how iOS up to 26.4 (true) and from 26.5 (false) sees the click of the stand-in label.
function rapid({ android = false, trusted = true, vibration = true } = {}) {
  let now = 0, timers = [], ticks = 0; const pulses = [], made = [], on = {};
  const element = () => { const e = { style:{}, classList:{contains:()=>false,add:noop,remove:noop}, setAttribute:noop, toggleAttribute:noop, querySelectorAll:()=>[], closest:()=>null, textContent:'', isConnected:true, kids:[],
    append(...k){ e.kids.push(...k); }, replaceWith:noop, click(){ const i = e.kids[0]; ticks += trusted; i.onclick({ isTrusted: trusted }); } }; made.push(e); return e; };
  const document = { hidden:false, body:element(), createElement:t => Object.assign(element(), t === 'input' && !android ? { switch:false } : {}), addEventListener:(k, f) => { on[k] = f; }, querySelector:() => ({}), querySelectorAll:()=>[], getElementById:element };
  const window = {}; vm.runInNewContext(src, { window, document, performance:{ now:()=>now }, setTimeout:(f, ms)=>timers.push([now + ms, f]), MutationObserver:class { observe(){} },
    navigator:{ userAgent: android ? 'Android' : 'iPhone', maxTouchPoints:5, ...(android ? { vibrate:p=>pulses.push([now, JSON.stringify(p)]) } : {}) }, localStorage:{ getItem:()=>JSON.stringify({ music:false, effects:false, shake:false, vibration }), setItem:noop } });
  const go = ms => { now += ms; const due = timers.filter(t => t[0] <= now); timers = timers.filter(t => t[0] > now); due.forEach(t => t[1]()); };
  return { a: window.BistroAudio, made, pulses, go, ticks: () => ticks, element, on };
}
{ const x = rapid(), pads = [0, 1].map(() => { x.a.tapPad(x.element(), noop, true, true); return x.made.filter(e => e.onpointerup).at(-1); }), press = (pad, click) => { pad.onpointerdown({ isPrimary:false, button:0 }); pad.onpointerup({}); if (click) pad.onclick({}); };
  for (let i = 0; i < 10; i++) { press(pads[i % 2], true); x.go(250); } assert.equal(x.ticks(), 0, 'a clean tap keeps the one tap of the switch');
  for (let i = 0; i < 10; i++) { press(pads[i % 2], false); x.go(250); } assert.equal(x.ticks(), 10, 'overlapping thumbs: one tap for every press');
  press(pads[0], false); x.go(250); press(pads[1], false); x.go(250); assert.equal(x.ticks(), 12);
  pads[0].onpointerdown({ isPrimary:true, button:0 }); pads[0].isConnected = false; x.go(130); assert.equal(x.ticks(), 13, 'the key left with the last hit: still felt, once'); x.go(400); assert.equal(x.ticks(), 13);
  // Twelve taps a second: every one of them asks for a tap, and every one counts.
  const asked = []; let hits = 0; const fast = [0, 1].map(() => { x.a.tapPad(x.element(), () => hits++, true, true); const p = x.made.filter(e => e.onpointerup).at(-1); p.toggleAttribute = (k, on) => asked.push(on); return p; });
  for (let i = 0; i < 12; i++) { press(fast[i % 2], true); x.go(80); } assert.equal(asked.filter(Boolean).length, 12); assert.equal(hits, 12); assert.equal(asked.length, 12); assert.equal(x.ticks(), 13); }
// Within a second of a lifted finger a press is felt on the way down, once; later, or from iOS 26.5, on the lift as before.
for (const trusted of [true, false]) {
  const x = rapid({ trusted }); let hits = 0, sw = null; x.a.tapPad(x.element(), () => hits++, true, true); const pad = x.made.filter(e => e.onpointerup).at(-1); pad.toggleAttribute = (k, v) => { sw = v; };
  const down = () => pad.onpointerdown({ isPrimary:true, button:0 }), up = () => { pad.onpointerup({}); if (sw) pad.onclick({}); x.on.touchend({ isTrusted:true }); };
  down(); assert.equal(sw, true, 'the first press: nothing to go on, the switch taps on the lift'); up(); x.go(300); assert.equal(x.ticks(), 0);
  down(); x.go(10); assert.equal(x.ticks(), Number(trusted), 'felt before the finger lifts'); assert.equal(sw, !trusted, 'one tap only: down or lift'); x.go(80); up(); x.go(300); assert.equal(x.ticks(), Number(trusted));
  x.go(1200); down(); assert.equal(sw, true, 'the right has run out: on the lift'); assert.equal(hits, 3); }
// Quick turns: the switch is never taken away, because iOS may silence the stand-in without saying so.
{ const x = rapid(); let kept = 0; const pads = [0, 1].map(() => { x.a.tapPad(x.element(), noop, true, true); const p = x.made.filter(e => e.onpointerup).at(-1); p.toggleAttribute = (k, v) => { p.sw = v; }; return p; });
  for (let i = 0; i < 20; i++) { const p = pads[i % 2]; p.onpointerdown({ isPrimary:true, button:0 }); x.go(50); kept += p.sw; p.onpointerup({}); p.onclick({}); x.on.touchend({ isTrusted:true }); x.go(60); }
  assert.equal(kept, 20, 'every quick press keeps its own tap'); assert(x.ticks() >= 19, 'and asks for one on the way down'); }
{ const x = rapid({ trusted:false }); x.a.tapPad(x.element(), noop, true, true); const pad = x.made.find(e => e.onpointerup), before = x.made.length; for (let i = 0; i < 5; i++) { pad.onpointerup({}); x.go(130); } assert.equal(x.ticks(), 0); assert.equal(x.made.length, before + 2, 'iOS 26.5: tried once, then left alone'); }
{ const x = rapid({ vibration:false }); x.a.tapPad(x.element(), noop, true, true); x.made.find(e => e.onpointerup).onpointerup({}); x.go(130); assert.equal(x.ticks(), 0, 'switched off is off'); }
{ const x = rapid({ android:true }); for (let i = 0; i < 8; i++) { x.a.impact(45); x.go(100); } assert.equal(x.pulses.length, 8);
  x.a.skillFx('crit'); x.go(50); x.a.touch(); assert.equal(x.pulses.length, 9, 'a press that does not count never cuts a skill short'); x.go(400); x.a.touch(); assert.equal(x.pulses.length, 10); x.a.impact(45); assert.equal(x.pulses.length, 11, 'a hit always pulses'); }
// Music: one tune at a time, the player's choice in the diner, a fight from the top, the diner goes on where it stopped.
async function tunes() {
  const db = {}, live = new Set(), log = []; let now = 0, offline = false, clock = 0;
  const gains = [], param = () => { const g = { value: 0, setTargetAtTime(v) { g.value = v; }, setValueAtTime: noop, linearRampToValueAtTime: noop, exponentialRampToValueAtTime: noop }; gains.push(g); return g; };
  class AudioContext { state = 'running'; get currentTime() { return now; } createGain() { return { gain: param(), connect: noop }; }
    createOscillator() { return { connect: noop, start: noop, stop: noop, frequency: {} }; }
    createBufferSource() { const s = { connect: noop, start(_, at) { live.add(s); log.push([s.buffer, at]); }, stop() { live.delete(s); } }; return s; }
    async decodeAudioData(data) { return data; } async resume() {} async suspend() {} }
  const keys = [], sliders = []; const element = () => ({ dataset: {}, style: {}, setAttribute: noop, classList: { toggle: noop, contains: () => false }, appendChild: noop, querySelector(sel) { const e = { style: { setProperty: noop }, setAttribute: noop, toggleAttribute: noop, previousElementSibling: {} }; if (this.className === 'volume-row' && sel === 'input') sliders.push(e); return e; }, querySelectorAll(sel) { if (sel !== '[data-tune]') return []; return ['swing', 'heal'].map(tune => { const k = { dataset: { tune }, classList: { toggle: noop }, setAttribute: noop }; keys.push(k); return k; }); }, set innerHTML(v) {}, firstElementChild: null });
  const boot = () => { const window = { AudioContext }; vm.runInNewContext(src, { window, performance, setTimeout: noop, Date: { now: () => clock }, MutationObserver: class { observe() {} }, navigator: { userAgent: '' },
    document: { hidden: false, body: element(), createElement: element, addEventListener: noop, querySelectorAll: () => [], getElementById: element }, localStorage: { getItem: k => db[k], setItem: (k, v) => { db[k] = v; } },
    fetch: async url => { if (offline) throw new Error('offline'); return { ok: true, arrayBuffer: async () => url.match(/music\/(\w+)\.mp3/)[1] }; } }); return window.BistroAudio; };
  const settle = () => new Promise(r => setImmediate(r)), last = () => log.at(-1);
  const a = boot(); a.enter(); await settle(); assert.deepEqual(last(), ['swing', .5]);
  now = 200; a.scene('boss'); await settle(); assert.deepEqual(last(), ['boss', .5]); assert.equal(live.size, 1, 'one tune at a time');
  now = 260; a.scene('diner'); await settle(); assert.equal(last()[0], 'swing'); assert(Math.abs(last()[1] - (.5 + 200 - 157.44)) < 1e-6, 'goes on where it stopped');
  now = 300; a.scene('boss'); await settle(); assert.deepEqual(last(), ['boss', .5], 'a fight starts at the top');
  a.scene('explore'); a.scene('fight'); a.scene('explore'); await settle(); await settle(); assert.equal(last()[0], 'explore'); assert.equal(live.size, 1, 'quick changes leave one tune');
  a.settings({ firstElementChild: { ...element(), querySelector: () => null } }); keys[1].onclick(); await settle(); assert.equal(last()[0], 'heal', 'a chosen tune plays at once'); a.endTry(); await settle(); assert.equal(last()[0], 'explore');
  a.scene('diner'); await settle(); assert.equal(last()[0], 'heal'); assert.equal(live.size, 1);
  const n = log.length; offline = true; a.scene('farm'); await settle(); assert.equal(live.size, 0); assert.equal(log.length, n); offline = false; clock = 20000; a.scene('explore'); await settle(); assert.equal(last()[0], 'explore', 'back online');
  const b = boot(); b.enter(); await settle(); assert.equal(last()[0], 'heal', 'the choice is kept');
  // Volumes: 50 is the level the game was mixed at, the change is heard at once and kept; a broken save keeps the usual level.
  const level = () => gains.slice(at, at + 2).map(g => +g.value.toFixed(3)); let at = gains.length;
  const v = boot(); v.enter(); await settle(); assert.deepEqual(level(), [.18, .3]);
  sliders.length = 0; v.settings({ firstElementChild: element() }); const [m, e] = sliders;
  m.value = '100'; m.oninput(); e.value = '0'; e.oninput(); assert.deepEqual(level(), [0, .6]); m.onchange();
  at = gains.length; const kept = boot(); kept.enter(); await settle(); assert.deepEqual(level(), [0, .6], 'the volumes are kept');
  db.rift_feedback_v1 = JSON.stringify({ musicVolume: 'loud', effectsVolume: 900 }); at = gains.length; const odd = boot(); odd.enter(); await settle(); assert.deepEqual(level(), [.36, .3]);
  // On the cover nothing plays yet: moving the slider lets the diner's tune be heard until the settings close.
  live.clear(); const cover = boot(); sliders.length = 0; cover.settings({ firstElementChild: element() }); sliders[0].value = '40'; sliders[0].oninput(); await settle(); assert.equal(live.size, 1); cover.endTry(); await settle(); assert.equal(live.size, 0);
  // Every file is there, and as long as the code says (112 kbit/s, half a second more on both sides).
  const loops = Object.fromEntries([...src.match(/const LOOP = \{([^}]*)\}/)[1].matchAll(/(\w+): ([\d.]+)/g)].map(m => [m[1], +m[2]]));
  assert.deepEqual(fs.readdirSync('music').filter(f => f.endsWith('.mp3')).sort(), Object.keys(loops).map(k => k + '.mp3').sort());
  for (const [id, s] of Object.entries(loops)) assert(Math.abs(fs.statSync(`music/${id}.mp3`).size / 14000 - s - 1) < .2, id + ' has another length');
  const sw = fs.readFileSync('sw.js', 'utf8'); assert(sw.includes('[CACHE_NAME, MUSIC_CACHE, ART_CACHE].includes(k)') && !/'\.\/music\//.test(sw), 'music outlives a new version and is not fetched ahead');
}
tunes().then(() => {
  assert.deepEqual(failures,[]);
  console.log('Feedback routing passed');
}).catch(e => { console.error(e); process.exit(1); });