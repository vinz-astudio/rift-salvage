// Run from the game root: node tests/camera.cjs
// One permission request per launch, and no picture before its size has settled.
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const noop = () => {}, els = {}, log = [];
let asked = 0, now = 0, timers = [];
const track = { enabled: true, readyState: 'live', stop() { this.readyState = 'ended'; } };
const video = { videoWidth: 0, videoHeight: 0, style: {}, dataset: {}, play: async () => {}, pause: noop, classList: { add: () => log.push('show ' + video.videoWidth), remove: () => log.push('hide') } };
const get = id => id === 'camVideo' ? video : els[id] ??= { classList: { contains: () => false, toggle: noop, add: noop, remove: noop }, style: {}, dataset: {}, querySelectorAll: () => [], setAttribute: noop, addEventListener: noop, appendChild: noop };
const listeners = {};
function listen(name, fn) { (listeners[name] ||= []).push(fn); }
async function emit(name) { for (const fn of listeners[name] || []) fn(); await flush(); }
async function visible(show) {
  c.document.hidden = !show;
  await emit('visibilitychange');
  await emit(show ? 'pageshow' : 'pagehide');
}
let deny = false, playing = false, stalled = false;
video.currentTime = 0; video.readyState = 4;
video.pause = () => { playing = false; };
video.play = async () => { playing = true; };

const c = vm.createContext({
  window: { addEventListener: listen }, console, performance: { now: () => now },
  navigator: { userAgent: '', mediaDevices: { getUserMedia: async () => { asked++; stalled = false; if (deny) throw Error('denied'); track.readyState = 'live'; return { getVideoTracks: () => [track], getTracks: () => [track] }; } } },
  document: { getElementById: get, createElement: get, querySelectorAll: () => [], addEventListener: listen, activeElement: null },
  localStorage: { getItem: noop, setItem: noop }, setTimeout: f => timers.push(f), clearTimeout: noop, setInterval: noop, requestAnimationFrame: noop, cancelAnimationFrame: noop
});
for (const f of ['data', 'items-extra', 'recipes-ur', 'feedback', 'app']) vm.runInContext(fs.readFileSync(f + '.js', 'utf8'), c, { filename: f + '.js' });
const flush = async () => { for (let i = 0; i < 8; i++) await null; };
const pass = async ms => { for (let t = 0; t < ms; t += 40) { now += 40; if (playing && !stalled) video.currentTime += .04; const q = timers; timers = []; q.forEach(f => f()); await flush(); } };
const go = async id => { get(id).onclick(); await flush(); };
(async () => {
  await go('btnModeAR'); video.videoWidth = 640; video.videoHeight = 480; await pass(120);
  assert(!log.some(x => x.startsWith('show')), 'the small first picture must stay hidden');
  video.videoWidth = 1920; video.videoHeight = 1080; await pass(400);
  assert.deepEqual(log.filter(x => x.startsWith('show')), ['show 1920']);
  for (let i = 0; i < 5; i++) { await go('btnModeRest'); assert.equal(track.enabled, false); await go('btnModeAR'); await pass(400); assert.equal(track.enabled, true); }
  assert.equal(asked, 1, 'permission asked ' + asked + ' times');
  assert.equal(log.filter(x => x.startsWith('show')).length, 6);
  await go('btnModeRest'); await go('btnModeAR'); await go('btnModeRest'); await pass(600);   // leaving while it opens
  assert.equal(track.enabled, false); assert.equal(log.at(-1), 'hide');
  track.readyState = 'ended'; await go('btnModeAR'); await pass(400); assert.equal(asked, 2);   // only a dead stream asks again
  // Both page lifecycle events can fire for a single app switch.
  await visible(false); video.pause(); await visible(true); await pass(500);
  assert(playing && track.enabled && log.at(-1)==='show 1920', 'resume a paused stream');
  assert.equal(asked,2,'healthy stream must not prompt again');
  await visible(false); track.readyState='ended'; await visible(true); await pass(500);
  assert.equal(asked,3,'replace ended stream once');
  await visible(false); stalled=true; await visible(true); await pass(2500);
  assert.equal(asked,4,'a live track with stale dimensions and frozen playback needs replacement');
  assert(playing && log.at(-1)==='show 1920');
  await visible(false); await visible(true); await pass(40); await visible(false);
  await pass(2000);assert(!track.enabled && log.at(-1)==='hide');
  await visible(true); await pass(500); assert(playing);
  await go('btnModeRest'); await visible(false); await visible(true); await pass(600);
  assert(!track.enabled);assert.equal(asked,4);
  await go('btnModeRest'); track.readyState = 'ended'; deny = true; await go('btnModeAR'); await pass(400);
  assert.equal(els.btnRetryCam.style.display, 'inline-flex');
  deny=false;
  let frame=null;
  video.requestVideoFrameCallback = cb => { frame=cb; return 1; };
  video.cancelVideoFrameCallback = () => { frame=null; };
  await go('btnRetryCam');await pass(320);
  assert.equal(log.at(-1),'hide','advancing time alone is insufficient when frame callbacks exist');
  frame();frame();await pass(100);assert.equal(log.at(-1),'show 1920');
  const before=asked;
  await visible(false);await visible(true);await pass(4200);
  assert.equal(asked,before+1,'one automatic replacement only');
  assert.equal(els.btnRetryCam.style.display,'inline-flex');
  assert.equal(log.at(-1),'hide');
  delete video.requestVideoFrameCallback;
  await go('btnRetryCam');await pass(400);assert.equal(log.at(-1),'show 1920');
  assert.equal(els.btnRetryCam.style.display,'none');
  console.log('Camera passed: pause, interruption, frozen frames, rapid switch, retry');
})().catch(e => { console.error(e); process.exitCode = 1; });
