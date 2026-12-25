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
  let streams = 0, tones = 0;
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
      querySelector(){return this.input={...element(),previousElementSibling:{}}},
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
    createBufferSource(){return {connect:noop,start(){streams++}}}
    createOscillator(){return {connect:noop,start(){tones++},stop:noop,frequency:{}}}
    async resume(){this.state='running'}
    async suspend(){this.state='suspended'}
  }
  const window = {AudioContext};
  vm.runInNewContext(src, {performance, setTimeout: noop, window,document,navigator:{userAgent:'iPhone',maxTouchPoints:5},
    localStorage:{getItem:()=>JSON.stringify(prefs),setItem:noop},
    MutationObserver:class {observe(){}}
  });
  const audio = window.BistroAudio;
  audio.enter();
  audio.settings({firstElementChild:{appendChild:r=>rows.push(r),querySelectorAll:()=>rows.slice(0,4).map(r=>r.input)}});
  assert.equal(rows[3].input.checked,true);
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
  assert.equal(streams,Number(music));
  assert.equal(tones,effects?events.length:0);
  audio.strike(1, false); audio.strike(5, true);
  assert.equal(tones,effects ? events.length + 2 : 0, 'combat sound follows effects independently of music');
  assert(!inList.parentElement, 'a key in a scrolling list has a touch switch');
  const id='music='+music+' effects='+effects;
  check(events.join() === 'button,.cand,scan,capture', id+' missing or duplicated action: '+events);
  console.log(id,events.join(),{streams,tones});
  rows[3].input.checked=false;
  rows[3].input.onchange();
  for(const wrapper of [...switches,...pads])wrapper.lastElementChild.onchange?.();
  assert.equal(events.length,switches.length+pads.length);
  assert(pads.every(w=>w.lastElementChild.hidden && !w.firstElementChild.inert));
  pads[1].lastElementChild.onpointerdown({isPrimary:true,button:0});
  assert.equal(events.length,4);
  rows[3].input.checked=true;
  rows[3].input.onchange();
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
  let now = 0, timers = [], ticks = 0; const pulses = [], made = [];
  const element = () => { const e = { style:{}, classList:{contains:()=>false,add:noop,remove:noop}, setAttribute:noop, toggleAttribute:noop, querySelectorAll:()=>[], closest:()=>null, textContent:'', isConnected:true, kids:[],
    append(...k){ e.kids.push(...k); }, replaceWith:noop, click(){ const i = e.kids[0]; ticks += trusted; i.onclick({ isTrusted: trusted }); } }; made.push(e); return e; };
  const document = { hidden:false, body:element(), createElement:t => Object.assign(element(), t === 'input' && !android ? { switch:false } : {}), addEventListener:noop, querySelectorAll:()=>[], getElementById:element };
  const window = {}; vm.runInNewContext(src, { window, document, performance:{ now:()=>now }, setTimeout:(f, ms)=>timers.push([now + ms, f]), MutationObserver:class { observe(){} },
    navigator:{ userAgent: android ? 'Android' : 'iPhone', maxTouchPoints:5, ...(android ? { vibrate:p=>pulses.push([now, JSON.stringify(p)]) } : {}) }, localStorage:{ getItem:()=>JSON.stringify({ music:false, effects:false, shake:false, vibration }), setItem:noop } });
  const go = ms => { now += ms; const due = timers.filter(t => t[0] <= now); timers = timers.filter(t => t[0] > now); due.forEach(t => t[1]()); };
  return { a: window.BistroAudio, made, pulses, go, ticks: () => ticks, element };
}
{ const x = rapid(), pads = [0, 1].map(() => { x.a.tapPad(x.element(), noop, true, true); return x.made.filter(e => e.onpointerup).at(-1); }), press = (pad, click) => { pad.onpointerdown({ isPrimary:false, button:0 }); pad.onpointerup({}); if (click) pad.onclick({}); };
  for (let i = 0; i < 10; i++) { press(pads[i % 2], true); x.go(250); } assert.equal(x.ticks(), 0, 'a clean tap keeps the one tap of the switch');
  for (let i = 0; i < 10; i++) { press(pads[i % 2], false); x.go(250); } assert.equal(x.ticks(), 10, 'overlapping thumbs: one tap for every press');
  press(pads[0], false); x.go(250); press(pads[1], false); x.go(250); assert.equal(x.ticks(), 12);
  pads[0].onpointerdown({ isPrimary:true, button:0 }); pads[0].isConnected = false; x.go(130); assert.equal(x.ticks(), 13, 'the key left with the last hit: still felt, once'); x.go(400); assert.equal(x.ticks(), 13);
  // Twelve taps a second: the iPhone would play none, so every third asks for one, whichever key it is on. Every tap still counts.
  const asked = []; let hits = 0; const fast = [0, 1].map(() => { x.a.tapPad(x.element(), () => hits++, true, true); const p = x.made.filter(e => e.onpointerup).at(-1); p.toggleAttribute = (k, on) => asked.push(on); return p; });
  for (let i = 0; i < 12; i++) { press(fast[i % 2], true); x.go(80); } assert.equal(asked.filter(Boolean).length, 4); assert.equal(asked.length, 12); assert.equal(x.ticks(), 13); }
{ const x = rapid({ trusted:false }); x.a.tapPad(x.element(), noop, true, true); const pad = x.made.find(e => e.onpointerup), before = x.made.length; for (let i = 0; i < 5; i++) { pad.onpointerup({}); x.go(130); } assert.equal(x.ticks(), 0); assert.equal(x.made.length, before + 2, 'iOS 26.5: tried once, then left alone'); }
{ const x = rapid({ vibration:false }); x.a.tapPad(x.element(), noop, true, true); x.made.find(e => e.onpointerup).onpointerup({}); x.go(130); assert.equal(x.ticks(), 0, 'switched off is off'); }
{ const x = rapid({ android:true }); for (let i = 0; i < 8; i++) { x.a.impact(45); x.go(100); } assert.equal(x.pulses.length, 8);
  x.a.skillFx('crit'); x.go(50); x.a.touch(); assert.equal(x.pulses.length, 9, 'a press that does not count never cuts a skill short'); x.go(400); x.a.touch(); assert.equal(x.pulses.length, 10); x.a.impact(45); assert.equal(x.pulses.length, 11, 'a hit always pulses'); }
assert.deepEqual(failures,[]);
console.log('Feedback routing passed');