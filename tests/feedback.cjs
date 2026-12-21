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
  const nodes = ['button','.cand','.g-cell'].map(name=>({...element(),name}));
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
  const id='music='+music+' effects='+effects;
  check(events.join() === 'button,.cand,.g-cell,scan,capture', id+' missing or duplicated action: '+events);
  console.log(id,events.join(),{streams,tones});
  rows[3].input.checked=false;
  rows[3].input.onchange();
  for(const wrapper of [...switches,...pads])wrapper.lastElementChild.onchange?.();
  assert.equal(events.length,switches.length+pads.length);
  assert(pads.every(w=>w.lastElementChild.hidden && !w.firstElementChild.inert));
  pads[1].lastElementChild.onpointerdown({isPrimary:true,button:0});
  assert.equal(events.length,5);
  rows[3].input.checked=true;
  rows[3].input.onchange();
  assert(pads.every(w=>!w.lastElementChild.hidden && w.firstElementChild.inert));
  pads[1].lastElementChild.onpointerdown({isPrimary:true,button:0});
  assert.equal(events.length,6);
}
for(const music of [false,true]) for(const effects of [false,true]) run(music,effects);
check(!/\.gm-switch input\s*\{[^}]*appearance:\s*none/.test(css),'native setting switch appearance removed');
check(!/^\.key-wrap\s*\{[^}]*pointer-events:\s*auto/m.test(css) && css.includes('.drawer:not(.open) .key-wrap { pointer-events: none; }'),'hidden drawer can intercept taps');
assert.deepEqual(failures,[]);
console.log('Feedback routing passed');