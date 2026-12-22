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
  vm.runInNewContext(src, {window,document,navigator:{userAgent:'iPhone',maxTouchPoints:5},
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
assert.deepEqual(failures,[]);
console.log('Feedback routing passed');